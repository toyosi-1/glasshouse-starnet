import type { UserRole } from '../types';
import tenants from '../tenants.json';

// One entry per leased deployment in tenants.json. The publishable key is
// public by design (row-level security protects the data) — never store a
// service-role key here.
export type PortalKey = 'admin' | 'fm' | 'tech' | 'sup' | 'fin' | 'proc' | 'll' | 'ten' | 'legal' | 'ict';

export const ALL_PORTALS: PortalKey[] = ['admin', 'fm', 'tech', 'sup', 'fin', 'proc', 'll', 'ten', 'legal', 'ict'];

export const ROLE_PORTAL: Record<UserRole, PortalKey> = {
  admin: 'admin',
  facility_manager: 'fm',
  technician: 'tech',
  supervisor: 'sup',
  finance: 'fin',
  procurement: 'proc',
  landlord: 'll',
  tenant: 'ten',
  legal: 'legal',
  ict_admin: 'ict',
};

export interface TenantConfig {
  slug: string;
  name: string;
  supabaseUrl: string;
  supabaseKey: string;
  portals: PortalKey[];
}

interface RegistryEntry {
  slug: string;
  name?: string;
  hosts?: string[];
  supabaseUrl: string;
  supabaseKey: string;
  portals?: string[];
}

const REGISTRY = tenants as RegistryEntry[];

const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const envKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

// No registry match → the env-configured deployment with every portal enabled.
const DEFAULT_TENANT: TenantConfig = {
  slug: 'default',
  name: 'Glasshouse',
  supabaseUrl: envUrl || '',
  supabaseKey: envKey || '',
  portals: ALL_PORTALS,
};

const fromEntry = (e: RegistryEntry): TenantConfig => ({
  slug: e.slug,
  name: e.name || e.slug,
  supabaseUrl: e.supabaseUrl,
  supabaseKey: e.supabaseKey,
  portals: (e.portals?.length ? e.portals : ALL_PORTALS) as PortalKey[],
});

export function resolveTenant(host: string, search = ''): TenantConfig {
  const hostname = host.toLowerCase().split(':')[0];

  if (import.meta.env.DEV) {
    const forced = new URLSearchParams(search).get('tenant') || localStorage.getItem('glasshouse-tenant');
    const hit = forced && REGISTRY.find(t => t.slug === forced);
    if (hit) return fromEntry(hit);
  }

  const exact = REGISTRY.find(t => (t.hosts || []).includes(hostname));
  if (exact) return fromEntry(exact);

  // Wildcard-style addressing: <slug>.glasshouse.app resolves by first label.
  if (hostname.split('.').length >= 3) {
    const slug = hostname.split('.')[0];
    const bySlug = REGISTRY.find(t => t.slug === slug);
    if (bySlug) return fromEntry(bySlug);
  }

  return DEFAULT_TENANT;
}

export const tenant = resolveTenant(window.location.hostname, window.location.search);

export const portalEnabled = (role: UserRole): boolean => tenant.portals.includes(ROLE_PORTAL[role]);
