import { supabase } from './supabase';

export interface IncidentSignature {
  id: string; version_id: string; slot: 'reporter' | 'supervisor'; signer_id: string; signer_name: string; signer_role: string;
  method: 'drawn' | 'uploaded'; image_data: string; signed_at: string;
}
export interface IncidentSnapshot {
  incident: Record<string, unknown>; site_name: string; site_address: string; reporter_name: string;
}
export interface IncidentReportVersion {
  id: string; incident_id: string; version: number; payload: IncidentSnapshot; created_at: string; signatures: IncidentSignature[];
}
export interface IncidentReportContext { source: Record<string, unknown>; versions: IncidentReportVersion[]; }

const DEMO = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';

export async function fetchIncidentReportContext(incidentId: string): Promise<IncidentReportContext> {
  if (DEMO) {
    const { useStore } = await import('../store/useStore');
    const inc = useStore.getState().incidents.find(i => i.id === incidentId);
    if (!inc) return { source: {}, versions: [] };
    return {
      source: { id: inc.id, site_id: inc.siteId, title: inc.title, description: inc.description, category: inc.category, severity: inc.severity, status: inc.status, occurred_at: inc.occurredAt, location_detail: inc.locationDetail, assessment: inc.assessment, sequence_of_events: inc.sequenceOfEvents, security_measures: inc.securityMeasures, reported_by: inc.reportedBy, created_at: inc.createdAt, updated_at: inc.updatedAt },
      versions: [],
    };
  }
  const [incident, versions] = await Promise.all([
    supabase.from('incidents').select('*').eq('id', incidentId).single(),
    supabase.from('incident_report_versions').select('*, incident_report_signatures(*)').eq('incident_id', incidentId).order('version', { ascending: false }),
  ]);
  if (incident.error) throw incident.error;
  if (versions.error) throw versions.error;
  return { source: incident.data, versions: (versions.data ?? []).map(row => ({ ...row, signatures: row.incident_report_signatures ?? [] })) as IncidentReportVersion[] };
}

export async function signIncidentReport(incidentId: string, slot: IncidentSignature['slot'], method: IncidentSignature['method'], image: string, expectedUpdatedAt: string, versionId: string | null) {
  const { data, error } = await supabase.rpc('sign_incident_report', {
    p_incident_id: incidentId, p_slot: slot, p_method: method, p_image_data: image,
    p_expected_updated_at: expectedUpdatedAt, p_expected_version_id: versionId,
  });
  if (error) throw error;
  if (!data) throw new Error('Signing was not confirmed. Refresh to check the report before retrying.');
  return String(data);
}
