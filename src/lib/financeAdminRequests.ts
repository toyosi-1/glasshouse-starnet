import { supabase } from './supabase';

export const ADMIN_REQUEST_CATEGORIES = {
  glasshouse_expenses: 'Glasshouse Expenses',
  administrative_cost: 'Administrative Cost',
} as const;
export type AdminRequestCategory = keyof typeof ADMIN_REQUEST_CATEGORIES;
export type AdminRequestStatus = 'pending' | 'approved' | 'rejected';
export interface FinanceAdminRequest {
  id: string;
  request_number: number;
  submitted_by: string;
  submitted_by_name: string;
  description: string;
  additional_information: string;
  category: AdminRequestCategory;
  amount: number;
  vendor_id: string | null;
  vendor_name: string | null;
  budget_category_id: string | null;
  budget_category_name: string | null;
  attachment_path: string | null;
  status: AdminRequestStatus;
  created_at: string;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_note: string;
}
export const financeRequestReference = (number: number) => `FAR-${String(number).padStart(6, '0')}`;
export const requestError = (error: unknown) => error && typeof error === 'object' && 'message' in error ? String(error.message) : 'Unable to save. Please try again.';
export const INVOICE_BUCKET = 'finance-admin-invoices';
export const INVOICE_TYPES: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const DEMO = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';
const demoDays = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
const DEMO_REQUESTS: FinanceAdminRequest[] = [
  { id: 'far1', request_number: 12, submitted_by: 'u1', submitted_by_name: 'Amara Osei', description: 'Christmas decorations and year-end tenant reception for the ground-floor lobby.', additional_information: 'Covers decorations, catering and security overtime for the event.', category: 'administrative_cost', amount: 350000, vendor_id: null, vendor_name: null, budget_category_id: 'fbc3', budget_category_name: 'Security & cleaning', attachment_path: null, status: 'pending', created_at: demoDays(2), reviewed_by_name: null, reviewed_at: null, review_note: '' },
  { id: 'far2', request_number: 11, submitted_by: 'u6', submitted_by_name: 'Ngozi Okonkwo', description: 'Annual CAC filing and corporate affairs compliance fees.', additional_information: '', category: 'administrative_cost', amount: 185000, vendor_id: null, vendor_name: null, budget_category_id: null, budget_category_name: null, attachment_path: null, status: 'approved', created_at: demoDays(15), reviewed_by_name: 'Tunde Fashola', reviewed_at: demoDays(13), review_note: 'Statutory — pay directly.' },
  { id: 'far3', request_number: 10, submitted_by: 'u2', submitted_by_name: 'Kwame Mensah', description: 'Replacement visitor management tablets for Abuja reception.', additional_information: 'Two units, ruggedised cases included.', category: 'glasshouse_expenses', amount: 640000, vendor_id: 'v1', vendor_name: 'TechFix Solutions Ltd', budget_category_id: 'fbc5', budget_category_name: 'General maintenance', attachment_path: null, status: 'rejected', created_at: demoDays(22), reviewed_by_name: 'Tunde Fashola', reviewed_at: demoDays(19), review_note: 'Defer to Q1 capex review — not an opex item.' },
];

export async function loadFinanceAdminRequests() {
  if (DEMO) return DEMO_REQUESTS;
  const { data, error } = await supabase.from('finance_admin_requests').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as FinanceAdminRequest[];
}

export async function reviewFinanceAdminRequest(id: string, decision: 'approved' | 'rejected', note: string) {
  if (DEMO) {
    const row = DEMO_REQUESTS.find(r => r.id === id);
    if (!row) throw new Error('No request was updated. Refresh and try again.');
    row.status = decision; row.review_note = note; row.reviewed_at = new Date().toISOString(); row.reviewed_by_name = 'Demo reviewer';
    return row;
  }
  const { data, error } = await supabase.rpc('review_finance_admin_request', { p_id: id, p_decision: decision, p_note: note });
  if (error) throw error;
  if (!data?.id) throw new Error('No request was updated. Refresh and try again.');
  return data as FinanceAdminRequest;
}
