import { createClient } from '@supabase/supabase-js';
import { tenant } from './tenant';

// Resolved per deployment: each company gets its own Supabase project, matched
// by hostname in src/tenants.json. Env vars remain the fallback/default.
const url = tenant.supabaseUrl || import.meta.env.VITE_SUPABASE_URL;
const publishableKey = tenant.supabaseKey || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && publishableKey);

export const supabase = createClient(
  url || 'http://127.0.0.1:54321',
  publishableKey || 'missing-publishable-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      // Isolate stored sessions per tenant database so a user switching between
      // two company addresses never carries a session across projects.
      storageKey: `glasshouse-auth-${tenant.slug}`,
    },
  },
);
