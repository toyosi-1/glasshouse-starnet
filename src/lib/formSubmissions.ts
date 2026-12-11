import { supabase } from './supabase';
import type { FormValues } from './formDocument';

export interface FormSubmission {
  id: string; template_key: string; site_id: string;
  submitted_by_name: string; payload: FormValues; created_at: string;
}

const DEMO = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';
const demoDays = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
const DEMO_SUBMISSIONS: FormSubmission[] = [
  { id: 'fs1', template_key: 'permit-to-work', site_id: 's1', submitted_by_name: 'Amara Osei', payload: { meta: { location: 'Roof — VRV condenser works', date: demoDays(4).slice(0, 10) }, sections: {} }, created_at: demoDays(4) },
  { id: 'fs2', template_key: 'incident-report', site_id: 's1', submitted_by_name: 'Segun Ade', payload: { meta: { title: 'Rear gate access attempt', date: demoDays(2).slice(0, 10) }, sections: {} }, created_at: demoDays(2) },
  { id: 'fs3', template_key: 'job-completion', site_id: 's1', submitted_by_name: 'SwiftGen Power Ltd', payload: { meta: { job: 'Generator injector replacement', date: demoDays(1).slice(0, 10) }, sections: {} }, created_at: demoDays(1) },
];

export async function submitForm(templateKey: string, siteId: string, payload: FormValues): Promise<string> {
  if (DEMO) {
    const id = `fs-demo-${Date.now()}`;
    DEMO_SUBMISSIONS.unshift({ id, template_key: templateKey, site_id: siteId, submitted_by_name: 'Demo user', payload, created_at: new Date().toISOString() });
    return id;
  }
  const { data, error } = await supabase.rpc('submit_form', { p_template_key: templateKey, p_site_id: siteId, p_payload: payload });
  if (error) throw error;
  if (!data) throw new Error('Submission was not confirmed. Check the list before retrying to avoid a duplicate.');
  return String(data);
}

export async function fetchFormSubmissions(siteId?: string): Promise<FormSubmission[]> {
  if (DEMO) return DEMO_SUBMISSIONS.filter(s => !siteId || s.site_id === siteId);
  let query = supabase.from('form_submissions').select('id, template_key, site_id, submitted_by_name, payload, created_at').order('created_at', { ascending: false }).limit(200);
  if (siteId) query = query.eq('site_id', siteId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as FormSubmission[];
}
