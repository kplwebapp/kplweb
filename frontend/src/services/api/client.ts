import { adminSession, isAdminArea } from '@/utils/adminSession';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

/** Fired on any 401 so the admin panel can send the user back to its login page. */
export const UNAUTHORIZED_EVENT = 'kpl:unauthorized';

/** Admin pages use the admin session; the public website uses the member session. */
const currentToken = () => (isAdminArea() ? adminSession.getToken() : localStorage.getItem('accessToken'));

export class ApiClient {
  private baseUrl: string;
  private getToken: () => string | null;

  constructor(baseUrl = API_BASE_URL, getToken = currentToken) {
    this.baseUrl = baseUrl;
    this.getToken = getToken;
  }

  async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(options.headers as Record<string, string>),
    };

    const isFormData = options.body instanceof FormData;
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    const token = this.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${this.baseUrl}${endpoint}`, { ...options, headers });
    const raw = await response.text();
    let data: { message?: string } = {};
    if (raw) {
      try {
        data = JSON.parse(raw) as { message?: string };
      } catch {
        if (response.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
        throw new Error(
          response.ok
            ? 'Unexpected response from server.'
            : response.status === 401
              ? 'Please sign in again.'
              : `Request failed (${response.status}).`,
        );
      }
    }

    if (!response.ok) {
      if (response.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      throw new Error(data.message || 'Request failed');
    }

    return data as T;
  }

  get<T>(endpoint: string) {
    return this.request<T>(endpoint);
  }

  post<T>(endpoint: string, body: unknown) {
    return this.request<T>(endpoint, { method: 'POST', body: JSON.stringify(body) });
  }

  put<T>(endpoint: string, body: unknown) {
    return this.request<T>(endpoint, { method: 'PUT', body: JSON.stringify(body) });
  }

  patch<T>(endpoint: string, body: unknown) {
    return this.request<T>(endpoint, { method: 'PATCH', body: JSON.stringify(body) });
  }

  delete<T>(endpoint: string) {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }

  upload<T>(endpoint: string, file: File, fieldName = 'file') {
    const formData = new FormData();
    formData.append(fieldName, file);
    return this.request<T>(endpoint, { method: 'POST', body: formData });
  }

  /** Fetches a file (e.g. a CSV report) with the session token and saves it. */
  async download(endpoint: string, fallbackName: string) {
    const token = this.getToken();
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      if (response.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || 'Download failed');
    }
    const name = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ?? fallbackName;
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }
}

export const apiClient = new ApiClient();
