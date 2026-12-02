import { apiClient } from './client';
import type { ApiEnvelope } from './contentApi';
import type { ActivityStatus } from './activitiesApi';

export interface CricketSkills {
  batting_style: string;
  bowling_style: string;
  is_wicketkeeper: string;
  tshirt_size: string;
  trouser_size: string;
  tshirt_number: number;
}

export interface PersonalDetails {
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  vibhaag: string | null;
  date_of_birth: string | null;
  mobile: string | null;
  email: string;
}

export type PaymentMethod = 'ONLINE' | 'UPI' | 'BANK_TRANSFER' | 'CARD' | 'NETBANKING' | 'WALLET';

export interface TournamentRegistration {
  registration_id: number;
  status: string;
  workflow_status?: string | null;
  status_reason?: string | null;
  registration_number?: string | null;
  registered_at: string;
  payment_required?: boolean;
  payment_amount?: number | null;
  payment_status?: string;
  payment_method?: string | null;
  payment_reference?: string | null;
  payment_submitted_at?: string | null;
  payment_confirmed_at?: string | null;
}

export interface RegistrationForm {
  tournament: {
    event_id: number;
    title: string;
    slug: string;
    status: ActivityStatus;
    event_date: string | null;
    end_date: string | null;
    venue: string | null;
    category_name: string | null;
    image_url: string | null;
    requires_payment: boolean;
    registration_fee: number | null;
    payment_upi_id: string | null;
    payment_account_name: string | null;
    payment_account_details: string | null;
    online_checkout_available: boolean;
  };
  is_open: boolean;
  personal: PersonalDetails;
  skills: Partial<CricketSkills> | null;
  registration: TournamentRegistration | null;
  payment_methods: PaymentMethod[];
}

export type PaymentOrder = {
  key_id: string;
  order_id: string;
  amount: number;
  currency: string;
  registration_id: number;
  tournament_title: string;
};

export const registrationApi = {
  getForm: (slug: string) =>
    apiClient.get<ApiEnvelope<RegistrationForm>>(`/events/slug/${encodeURIComponent(slug)}/registration`),
  register: (slug: string, skills: CricketSkills) =>
    apiClient.put<
      ApiEnvelope<{
        created: boolean;
        needs_payment?: boolean;
        registration: TournamentRegistration;
        skills: CricketSkills;
      }>
    >(`/events/slug/${encodeURIComponent(slug)}/registration`, skills),
  createPaymentOrder: (slug: string) =>
    apiClient.post<ApiEnvelope<PaymentOrder>>(
      `/events/slug/${encodeURIComponent(slug)}/registration/payment/order`,
      {},
    ),
  submitPayment: (
    slug: string,
    body: {
      payment_method: PaymentMethod;
      payment_reference?: string;
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    },
  ) =>
    apiClient.post<ApiEnvelope<{ registration: TournamentRegistration }>>(
      `/events/slug/${encodeURIComponent(slug)}/registration/payment`,
      body,
    ),
};
