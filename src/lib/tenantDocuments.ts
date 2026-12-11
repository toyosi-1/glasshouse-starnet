import { supabase } from './supabase';
import { compressImage } from '../utils/imageCompression';

export interface TenantDocument {
  id: string; tenant_id: string; site_id: string; name: string; storage_path: string; mime_type: string; byte_size: number; created_at: string;
}

const IMAGE_TYPES = new Set(['png', 'jpg', 'jpeg', 'webp']);
const MIME_TYPES: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

/** Accepts PDF or images. Images are re-encoded as compressed JPEG before upload
 *  (≤ ~400 KB target) so agreements stay small in storage. PDFs cannot be
 *  compressed client-side, so they are stored as-is with a 10 MB input cap. */
export async function uploadTenantDocument(tenantId: string, siteId: string, userId: string | undefined, file: File): Promise<TenantDocument> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!MIME_TYPES[extension] || file.name.length > 255) throw new Error('Choose a PDF, PNG, JPEG or WebP document.');
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error('Documents must be between 1 byte and 10 MB.');

  let payload: Blob | File = file;
  let mimeType = MIME_TYPES[extension];
  let outExtension = extension;
  if (IMAGE_TYPES.has(extension)) {
    const compressed = await compressImage(file, { maxSizeKB: 400, format: 'jpeg' });
    payload = compressed.file;
    mimeType = 'image/jpeg';
    outExtension = 'jpeg';
  }
  if (payload.size > 5 * 1024 * 1024) throw new Error('The compressed document exceeds 5 MB — scan or export it at a lower resolution.');

  const path = `${siteId}/${tenantId}/${crypto.randomUUID()}.${outExtension}`;
  const { error: uploadError } = await supabase.storage.from('tenant-documents').upload(path, payload, { contentType: mimeType, upsert: false });
  if (uploadError && String((uploadError as { statusCode?: string }).statusCode) !== '409') throw uploadError;

  const { data, error } = await supabase.from('tenant_documents').insert({
    tenant_id: tenantId, site_id: siteId, name: file.name, storage_path: path, mime_type: mimeType, byte_size: payload.size, created_by: userId ?? null,
  }).select('*').single();
  if (error) { await supabase.storage.from('tenant-documents').remove([path]); throw error; }
  return data as TenantDocument;
}

const DEMO = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';
const demoDays = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
const DEMO_TENANT_DOCS: TenantDocument[] = [
  { id: 'td1', tenant_id: 't1', site_id: 's1', name: 'Lease agreement — Sunrise Mart, Shop 1 (2024–2026).pdf', storage_path: 'demo/t1-lease.pdf', mime_type: 'application/pdf', byte_size: 1240330, created_at: demoDays(700) },
  { id: 'td2', tenant_id: 't1', site_id: 's1', name: 'Signed offer letter & fit-out conditions.pdf', storage_path: 'demo/t1-offer.pdf', mime_type: 'application/pdf', byte_size: 402210, created_at: demoDays(710) },
  { id: 'td3', tenant_id: 't2', site_id: 's1', name: 'Lease agreement — Bluefin Consulting, Suite 201.pdf', storage_path: 'demo/t2-lease.pdf', mime_type: 'application/pdf', byte_size: 1108450, created_at: demoDays(950) },
  { id: 'td4', tenant_id: 't3', site_id: 's1', name: 'Lease agreement — Harcourt Legal, Suite 305.pdf', storage_path: 'demo/t3-lease.pdf', mime_type: 'application/pdf', byte_size: 998201, created_at: demoDays(1200) },
  { id: 'td5', tenant_id: 't4', site_id: 's2', name: 'Tenancy agreement — Flat 4B.pdf', storage_path: 'demo/t4-lease.pdf', mime_type: 'application/pdf', byte_size: 720114, created_at: demoDays(300) },
];

export async function fetchTenantDocuments(siteId: string): Promise<TenantDocument[]> {
  if (DEMO) return DEMO_TENANT_DOCS.filter(d => d.site_id === siteId);
  const { data, error } = await supabase.from('tenant_documents').select('*').eq('site_id', siteId).order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function tenantDocumentDownload(document: TenantDocument): Promise<string> {
  if (DEMO) return '/forms/certificate-of-job-completion.pdf';
  const { data, error } = await supabase.storage.from('tenant-documents').createSignedUrl(document.storage_path, 300, { download: document.name });
  if (error) throw error;
  return data.signedUrl;
}
