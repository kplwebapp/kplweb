const TOKEN_KEY = 'kpl.admin.token'

export const session = {
  token: () => sessionStorage.getItem(TOKEN_KEY),
  setToken: (token: string) => sessionStorage.setItem(TOKEN_KEY, token),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Envelope<T> = { success: boolean; message: string; data: T; pagination?: { total: number; limit: number; offset: number } }

const base = import.meta.env.VITE_API_BASE_URL ?? ''

export async function api<T>(path: string, options: RequestInit = {}): Promise<Envelope<T>> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const token = session.token()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`${base}${path}`, { ...options, headers })
  const text = await response.text()
  const json = text ? JSON.parse(text) as Envelope<T> & { message?: string } : { success: response.ok, message: '', data: null as T }
  if (response.status === 401 && !path.includes('/auth/admin/login')) {
    session.clear()
    if (!window.location.pathname.startsWith('/login')) window.location.assign('/login')
  }
  if (!response.ok) throw new ApiError(response.status, json.message || 'Request failed')
  return json
}

export async function downloadCsv(path: string) {
  const headers = new Headers()
  const token = session.token()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`${base}${path}`, { headers })
  if (!response.ok) {
    const json = await response.json().catch(() => ({ message: 'Export failed' }))
    throw new ApiError(response.status, json.message || 'Export failed')
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'kpl-registrations.csv'
  link.click()
  URL.revokeObjectURL(url)
}

export type AuthUser = {
  user_id: number
  full_name: string
  email: string
  roles: string[]
  permissions: string[]
}

export type Organization = {
  organization_id: number
  name: string
  slug: string
  status: string
  is_official_kpl: boolean
  contact_person?: string | null
  contact_email?: string | null
  contact_phone?: string | null
  city?: string | null
  state?: string | null
  country?: string | null
  administrators?: { userId: number; name: string; email: string; memberRole: string }[]
}

export type Season = {
  competition_season_id: number
  organization_id: number
  organization_name?: string
  name: string
  year: number
  status: string
  registration_start: string | null
  registration_end: string | null
  age_cutoff_date: string | null
  categories: { name: string; minAge?: number | null; maxAge?: number | null }[]
  is_official_kpl?: boolean
}

export type TournamentOption = {
  event_id: number
  title: string
  organization_id: number | null
  competition_season_id: number | null
  is_archived: boolean
}

export type AdminContext = {
  organizations: Organization[]
  seasons: Season[]
  tournaments: TournamentOption[]
  pendingApprovals: number
  unreadNotifications: number
  notifications: { notification_id: number; title: string; message: string; is_read: boolean; created_at: string }[]
}

export type DashboardData = {
  totals: Record<string, number>
  registrationTrend: { month: string; count: number }[]
  categoryRegistrations: { category: string; count: number }[]
  genderParticipation: { gender: string; count: number }[]
  tournamentParticipation: { tournament: string; count: number }[]
  teamDistribution: { team: string; players: number }[]
  matchCompletion: { status: string; count: number }[]
  auctionSpending: { team: string; spent: number }[]
  tournamentPerformance: { tournament: string; completed: number; decided: number }[]
}

export type RegistrationRow = {
  registration_id: number
  registration_number: string
  full_name: string
  tournament_title: string
  workflow_status: string
  age_at_cutoff: number | null
  gender: string | null
  mobile: string | null
  city: string | null
  profile_photo: string | null
  dob: string | null
  batting_style: string | null
  bowling_style: string | null
  is_wicketkeeper: string | null
  player_role: string | null
  assigned_category: string | null
  preferred_category: string | null
  eligibility_status: string
  auction_eligibility: string
  identity_status: string
  payment_status: string
  payment_required: boolean
  registered_at: string
  rejection_reason: string | null
  internal_notes: string | null
  reviewer_name: string | null
  season_name: string | null
  organization_name: string | null
  category_hint?: string | null
  category_hint_note?: string
  categories?: { name: string }[]
  decisions?: Decision[]
  previous_registrations?: { registration_id: number; registration_number: string; workflow_status: string; tournament_title: string; assigned_category: string | null }[]
}

export type Decision = {
  decision_id: number
  previous_status: string | null
  new_status: string
  reason: string | null
  internal_notes: string | null
  eligibility_decision: string | null
  created_at: string
  actor_name: string | null
}

export const WORKFLOW_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  PENDING_REVIEW: 'Pending Review',
  UNDER_REVIEW: 'Under Review',
  INFO_REQUIRED: 'Additional Information Required',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  WAITLISTED: 'Waitlisted',
  WITHDRAWN: 'Withdrawn',
  CANCELLED: 'Cancelled',
}

export function can(user: AuthUser | undefined, permission: string) {
  if (!user) return false
  if (user.roles?.includes('SUPER_ADMIN')) return true
  return user.permissions?.includes(permission)
}
