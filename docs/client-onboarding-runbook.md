# Glasshouse client onboarding runbook

Repeatable process for provisioning a new leased deployment: one Netlify-hosted
app, one dedicated Supabase project per client. Roughly 45–60 minutes once the
accounts are in place. The inputs all come from the client onboarding form
(portal selections, facilities, users, branding).

## 1. Create the client's Supabase project (~10 min)

1. In the Supabase dashboard, create a new project named `glasshouse-<client>`.
   Region: the one closest to the client (e.g. `eu-west` or nearest available).
2. Save the database password it generates in the company password store.
3. From Settings → API, copy:
   - **Project URL** — `https://<ref>.supabase.co`
   - **Publishable (anon) key** — safe to ship in `tenants.json`

## 2. Load the schema (~10 min)

From the repo:

```bash
npx --yes supabase@3.0.0 link --project-ref <ref>        # or run queries with --remote=<ref>
npx supabase db push                                     # applies every migration in supabase/migrations/
npx supabase db lint --linked --level error              # sanity check
```

All migrations are idempotent — safe to re-run.

## 3. Deploy the edge functions + secrets (~10 min)

```bash
npx supabase functions deploy manage-staff --project-ref <ref>
npx supabase functions deploy send-workflow-email --project-ref <ref>
npx supabase functions deploy send-push --project-ref <ref>
npx supabase secrets set --project-ref <ref> \
  RESEND_API_KEY=<key> \
  VAPID_PRIVATE_KEY=<key> \
  VAPID_PUBLIC_KEY=<key>
```

The keys are shared product-level secrets — copy them from the existing
project's secrets list, not from source control.

## 4. Point the domain (~5 min)

Two options, both served by the same Netlify site:

- **Default:** `https://<client-slug>.glasshouse.app` — add the DNS/wildcard
  record once; every future client resolves automatically.
- **Custom domain (paid add-on):** client supplies `fm.theircompany.com` →
  CNAME to the Netlify site; add the domain in Netlify → Domain settings.

## 5. Register the tenant (~5 min)

Add an entry to `src/tenants.json`:

```json
{
  "slug": "acme",
  "name": "Acme Facilities Ltd.",
  "hosts": ["acme.glasshouse.app", "fm.acme.com"],
  "supabaseUrl": "https://<ref>.supabase.co",
  "supabaseKey": "sb_publishable_...",
  "portals": ["admin", "fm", "tech", "proc"]
}
```

- `portals` = the dashboards the client pays for (quote calculator keys):
  `admin`, `fm`, `tech`, `sup`, `fin`, `proc`, `ll`, `ten`, `legal`, `ict`.
  Omit `portals` to enable everything.
- Users whose role belongs to a disabled portal see a "Portal not enabled"
  screen instead of the dashboard.

Then redeploy:

```bash
npm run build
npx netlify deploy --prod --dir=dist --site 2e830550-1a9d-473e-a9bb-dc26c540a28e
```

## 6. Create the first admin user (~5 min)

In the client's Supabase project (SQL editor or `db query --remote`):

```sql
-- create the auth user, then a matching profiles row with role 'admin'
-- and the client's facility/site assignments
```

Use the same profile-creation pattern as the existing seed migrations
(`20261020160000_create_procurement_account.sql` is the template). Hand the
admin credentials to the client — they create the rest of their users from the
User management screen.

## 7. Seed the client's data

Per the onboarding form's "Data to load" section — facilities/sites, users,
assets, PPM schedules, vendors, lease register, budgets. Import via SQL/CSV in
their project or through the app's own admin screens.

## Costs

- Supabase Pro per client project: ~$25/month (covered by the ₦40k/month
  hosting line in the rate card).
- Netlify: one site serves all clients — no per-client cost.
- Free-tier Supabase projects pause after ~7 days of inactivity — always use
  Pro (or the paid plan) for paying clients.

## Testing a tenant locally

`?tenant=<slug>` in the URL, or `localStorage.setItem('glasshouse-tenant', '<slug>')`
then reload — dev builds only.

The registry ships an `acme` fixture (admin/fm/tech only, pointing at the Propel
project) purely to exercise portal gating — `?tenant=acme` then log in as any
disabled-portal role shows the "Portal not enabled" screen. Replace or remove it
when real tenants are added. `scripts/tenant-gate-test.cjs` runs the full check
against a demo-mode dev server on port 5199.
