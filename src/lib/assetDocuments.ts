import { supabase } from './supabase';

export interface AssetDocument {
  id: string; asset_id: string; name: string; storage_path: string; mime_type: string; byte_size: number; created_by: string; created_at: string;
}

const MIME_TYPES: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', csv: 'text/csv',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export interface AssetUpload { assetId: string; path: string; file: File; contentType: string; uploaded: boolean; }

export function prepareAssetUpload(assetId: string, profileId: string, file: File): AssetUpload {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const contentType = MIME_TYPES[extension];
  if (!contentType || file.name.length > 255) throw new Error('Choose a PDF, PNG, JPEG, WebP, CSV, DOCX or XLSX document.');
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error('Documents must be between 1 byte and 10 MB.');
  if (file.type && file.type !== contentType && file.type !== 'application/octet-stream' && !(extension === 'csv' && file.type === 'application/vnd.ms-excel')) throw new Error('The file content type does not match its extension.');
  return { assetId, path: `${assetId}/${profileId}/${crypto.randomUUID()}.${extension}`, file, contentType, uploaded: false };
}

const DEMO = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';
const demoDays = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
let demoDocs: AssetDocument[] | null = null;
const demoDocuments = (): AssetDocument[] => {
  if (!demoDocs) demoDocs = [
    { id: 'ad1', asset_id: 'a1', name: 'Perkins 500KVA — commissioning certificate.pdf', storage_path: 'demo/a1-commissioning.pdf', mime_type: 'application/pdf', byte_size: 482113, created_by: 'u1', created_at: demoDays(1700) },
    { id: 'ad2', asset_id: 'a1', name: 'Purchase invoice — SwiftGen ₦8.5M.pdf', storage_path: 'demo/a1-invoice.pdf', mime_type: 'application/pdf', byte_size: 231004, created_by: 'u1', created_at: demoDays(1700) },
    { id: 'ad3', asset_id: 'a2', name: 'Carrier chiller — installation & commissioning report.pdf', storage_path: 'demo/a2-commissioning.pdf', mime_type: 'application/pdf', byte_size: 614200, created_by: 'u1', created_at: demoDays(2100) },
    { id: 'ad4', asset_id: 'a5', name: 'Otis lift — purchase & installation contract.pdf', storage_path: 'demo/a5-contract.pdf', mime_type: 'application/pdf', byte_size: 893402, created_by: 'u6', created_at: demoDays(2800) },
    { id: 'ad5', asset_id: 'a5', name: 'Lift maintenance log — last 12 months.xlsx', storage_path: 'demo/a5-log.xlsx', mime_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', byte_size: 98411, created_by: 'u1', created_at: demoDays(40) },
    { id: 'ad6', asset_id: 'a6', name: 'Daikin VRV — warranty certificate.pdf', storage_path: 'demo/a6-warranty.pdf', mime_type: 'application/pdf', byte_size: 155990, created_by: 'u1', created_at: demoDays(660) },
  ];
  return demoDocs;
};

export async function uploadAssetDocument(attempt: AssetUpload): Promise<void> {
  if (DEMO) {
    demoDocuments().unshift({ id: `ad-demo-${Date.now()}`, asset_id: attempt.assetId, name: attempt.file.name, storage_path: `demo/${attempt.path}`, mime_type: attempt.contentType, byte_size: attempt.file.size, created_by: 'demo', created_at: new Date().toISOString() });
    return;
  }
  if (!attempt.uploaded) {
    const { error } = await supabase.storage.from('asset-documents').upload(attempt.path, attempt.file, { contentType: attempt.contentType, upsert: false });
    if (error && String((error as { statusCode?: string }).statusCode) !== '409') throw error;
    attempt.uploaded = true;
  }
  const { data, error } = await supabase.rpc('register_asset_document', { p_asset_id: attempt.assetId, p_path: attempt.path, p_name: attempt.file.name });
  if (error) throw error;
  if (!(Array.isArray(data) ? data[0]?.id : data?.id)) throw new Error('Document registration was not confirmed. Retry with the selected file.');
}

export async function fetchAssetDocuments(assetId: string): Promise<AssetDocument[]> {
  if (DEMO) return demoDocuments().filter(d => d.asset_id === assetId);
  const { data, error } = await supabase.from('asset_documents').select('*').eq('asset_id', assetId).order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function assetDocumentDownload(document: AssetDocument): Promise<string> {
  if (DEMO) return '/forms/certificate-of-job-completion.pdf';
  const { data, error } = await supabase.storage.from('asset-documents').createSignedUrl(document.storage_path, 300, { download: document.name });
  if (error) throw error;
  return data.signedUrl;
}
