-- Integrated lease management, client portals, insurance register and the
-- monthly landlord pack (scope items R1–R6, CR-01).
-- Roles 'tenant', 'landlord', 'legal', 'md' are added by
-- 20261230000000_portal_roles_enum.sql (must be applied first).

-- ── 1. Portal identity links ─────────────────────────────────────────
-- A 'tenant'-role profile is bound to its tenants row so RLS can scope
-- reads to that tenancy; a 'landlord' profile scopes to buildings via the
-- existing site_ids array.
alter table public.profiles add column if not exists tenant_id uuid references public.tenants(id) on delete set null;
create index if not exists profiles_tenant_idx on public.profiles(tenant_id) where tenant_id is not null;

create or replace function public.current_tenant_id()
returns uuid language sql stable security definer set search_path = public, pg_temp
as $$ select tenant_id from public.profiles where auth_user_id = auth.uid() and active = true limit 1 $$;

-- Display name of the owning landlord on each facility (used on pack covers
-- and portal headers).
alter table public.sites add column if not exists landlord_name text not null default '';

-- ── 2. Lease model fields on tenants (R4 single source) ───────────────
alter table public.tenants add column if not exists lease_start date;
alter table public.tenants add column if not exists lease_term_months integer check (lease_term_months is null or lease_term_months > 0);
alter table public.tenants add column if not exists break_date date;
alter table public.tenants add column if not exists rent_review_date date;
alter table public.tenants add column if not exists lease_status text not null default 'active' check (lease_status in ('active', 'holding_over', 'renewed', 'terminated'));
alter table public.tenants add column if not exists lease_notes text not null default '';

-- ── 3. Insurance register (R5) ────────────────────────────────────────
create table if not exists public.insurance_policies (
  id uuid primary key default gen_random_uuid(),
  site_id text not null references public.sites(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete set null,
  unit_label text not null default '',
  insured_party text not null default '',
  insurer text not null,
  broker text not null default '',
  policy_type text not null default 'property' check (policy_type in ('property', 'public_liability', 'contents', 'employers_liability', 'terrorism', 'engineering', 'other')),
  policy_number text not null default '',
  premium numeric(14,2) not null default 0 check (premium >= 0),
  sum_insured numeric(16,2) not null default 0 check (sum_insured >= 0),
  start_date date,
  expiry_date date,
  policy_url text,
  claims_status text not null default 'none' check (claims_status in ('none', 'open', 'settled')),
  notes text not null default '',
  created_by text references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists insurance_site_idx on public.insurance_policies(site_id);
create index if not exists insurance_expiry_idx on public.insurance_policies(expiry_date) where expiry_date is not null;

drop trigger if exists insurance_policies_updated on public.insurance_policies;
create trigger insurance_policies_updated before update on public.insurance_policies
  for each row execute function public.set_updated_at();

alter table public.insurance_policies enable row level security;
grant select, insert, update, delete on public.insurance_policies to authenticated;

-- ── 4. Monthly landlord pack (R6) ─────────────────────────────────────
create table if not exists public.landlord_pack_sections (
  id uuid primary key default gen_random_uuid(),
  site_id text not null references public.sites(id) on delete cascade,
  key text not null,
  label text not null,
  owner_role text not null default 'facility_manager',
  due_day integer not null default 5 check (due_day between 1 and 28),
  enabled boolean not null default true,
  sort integer not null default 0,
  unique (site_id, key)
);
create index if not exists pack_sections_site_idx on public.landlord_pack_sections(site_id);

create table if not exists public.landlord_packs (
  id uuid primary key default gen_random_uuid(),
  site_id text not null references public.sites(id) on delete cascade,
  period text not null,                     -- 'YYYY-MM'
  status text not null default 'open' check (status in ('open', 'ready', 'issued')),
  cover_note text not null default '',
  compiled_url text,
  issued_by text references public.profiles(id) on delete set null,
  issued_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, period)
);

create table if not exists public.landlord_pack_items (
  id uuid primary key default gen_random_uuid(),
  site_id text not null references public.sites(id) on delete cascade,
  period text not null,
  section_id uuid not null references public.landlord_pack_sections(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'submitted', 'approved')),
  note text not null default '',
  file_url text,
  auto_data jsonb not null default '{}'::jsonb,
  submitted_by text references public.profiles(id) on delete set null,
  submitted_at timestamptz,
  approved_by text references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, period, section_id)
);
create index if not exists pack_items_period_idx on public.landlord_pack_items(site_id, period);

drop trigger if exists landlord_packs_updated on public.landlord_packs;
create trigger landlord_packs_updated before update on public.landlord_packs
  for each row execute function public.set_updated_at();
drop trigger if exists landlord_pack_items_updated on public.landlord_pack_items;
create trigger landlord_pack_items_updated before update on public.landlord_pack_items
  for each row execute function public.set_updated_at();

alter table public.landlord_pack_sections enable row level security;
alter table public.landlord_packs enable row level security;
alter table public.landlord_pack_items enable row level security;
grant select, insert, update, delete on public.landlord_pack_sections to authenticated;
grant select, insert, update, delete on public.landlord_packs to authenticated;
grant select, insert, update, delete on public.landlord_pack_items to authenticated;

-- Default section set, seeded per facility (idempotent).
insert into public.landlord_pack_sections (site_id, key, label, owner_role, due_day, sort)
select s.id, v.key, v.label, v.owner_role, v.due_day, v.sort
from public.sites s
cross join (values
  ('operations', 'Operations & service summary', 'facility_manager', 3, 10),
  ('ppm',        'PPM & maintenance compliance',  'facility_manager', 3, 20),
  ('finance',    'Financial statement',           'finance',          5, 30),
  ('leasing',    'Leasing & occupancy',           'legal',            5, 40),
  ('incidents',  'Incidents & risk',              'supervisor',       4, 50),
  ('insurance',  'Insurance & compliance',        'legal',            5, 60)
) as v(key, label, owner_role, due_day, sort)
on conflict (site_id, key) do nothing;

-- Green-light: when every enabled section of a pack is submitted or
-- approved, mark the pack ready and notify the FM + admins (R6).
create or replace function public.refresh_landlord_pack_status(p_site text, p_period text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  open_count integer;
  pack public.landlord_packs%rowtype;
begin
  insert into public.landlord_packs (site_id, period)
  values (p_site, p_period) on conflict (site_id, period) do nothing;
  select * into pack from public.landlord_packs where site_id = p_site and period = p_period;

  select count(*) into open_count
  from public.landlord_pack_sections sec
  left join public.landlord_pack_items it
    on it.section_id = sec.id and it.period = p_period
  where sec.site_id = p_site and sec.enabled
    and coalesce(it.status, 'pending') = 'pending';

  if open_count = 0 and pack.status = 'open' then
    update public.landlord_packs set status = 'ready' where id = pack.id;
    insert into public.notifications (profile_id, title, body, link)
    select p.id, 'Landlord pack complete',
      'All sections of the ' || p_period || ' landlord pack for ' || coalesce((select name from public.sites where id = p_site), p_site) || ' are in — ready to compile.',
      '/fm/landlord-pack'
    from public.profiles p
    where p.active and (p.role = 'admin' or (p.role = 'facility_manager' and p_site = any(p.site_ids || coalesce(array[p.site_id], '{}'::text[]))));
  elsif open_count > 0 and pack.status = 'ready' then
    update public.landlord_packs set status = 'open' where id = pack.id;
  end if;
end $$;

create or replace function public.landlord_pack_items_after_change()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.refresh_landlord_pack_status(coalesce(new.site_id, old.site_id), coalesce(new.period, old.period));
  return coalesce(new, old);
end $$;
drop trigger if exists pack_items_refresh on public.landlord_pack_items;
create trigger pack_items_refresh after insert or update or delete on public.landlord_pack_items
  for each row execute function public.landlord_pack_items_after_change();

-- ── 5. RLS — portal roles on shared tables ────────────────────────────
-- 'tenant' and 'landlord' are external parties: every read they get is an
-- explicit allowlist entry below. Staff policies keep their exact existing
-- behaviour — the portal roles are carved out of every site-scoped or broad
-- read so the portals can never inherit staff visibility.

-- faults: portals only see faults they reported; FM/technician site-scoped;
-- other staff keep the global oversight view.
drop policy if exists faults_read on public.fault_reports;
create policy faults_read on public.fault_reports for select to authenticated
  using (
    case
      when public.current_role() in ('tenant', 'landlord') then reported_by = public.current_profile_id()
      else public.current_role() not in ('facility_manager', 'technician') or site_id = public.current_site_id()
    end);

drop policy if exists faults_create on public.fault_reports;
create policy faults_create on public.fault_reports for insert to authenticated
  with check (reported_by = public.current_profile_id()
              and (public.current_role() in ('facility_manager', 'technician', 'supervisor', 'admin')
                     and (public.current_role() in ('supervisor', 'admin') or site_id = public.current_site_id())
                   or public.current_role() in ('tenant', 'landlord')
                     and site_id = any(public.current_site_ids())));

-- requests: portals never see the procurement pipeline at all.
drop policy if exists requests_read on public.requests;
create policy requests_read on public.requests for select to authenticated
  using (public.current_role() not in ('tenant', 'landlord')
         and (public.current_role() <> 'facility_manager' or site_id = public.current_site_id()));

drop policy if exists request_comments_read on public.request_comments;
create policy request_comments_read on public.request_comments for select to authenticated
  using (public.current_role() not in ('tenant', 'landlord')
         and exists (select 1 from public.requests r where r.id = request_id));

-- tenancy + stacking plan: landlord reads own buildings (lease oversight);
-- tenant reads only its own tenancy row; legal and md read all.
drop policy if exists tenants_read on public.tenants;
create policy tenants_read on public.tenants for select to authenticated
  using (
    case
      when public.current_role() = 'tenant' then id = public.current_tenant_id()
      when public.current_role() = 'landlord' then site_id = any(public.current_site_ids())
      else public.current_role() not in ('facility_manager', 'technician') or site_id = any(public.current_site_ids())
    end);

-- Lease edits: Legal joins admin/finance/FM as an editor (R4b edit rights);
-- Finance owns the billing rows, Legal and commercial FM own the lease terms.
drop policy if exists tenants_admin_write on public.tenants;
drop policy if exists tenants_write on public.tenants;
create policy tenants_write on public.tenants for insert to authenticated
  with check (public.current_role() in ('admin', 'finance', 'legal') or (public.current_role() = 'facility_manager' and site_id = any(public.current_site_ids())));
drop policy if exists tenants_update on public.tenants;
create policy tenants_update on public.tenants for update to authenticated
  using (public.current_role() in ('admin', 'finance', 'legal') or (public.current_role() = 'facility_manager' and site_id = any(public.current_site_ids())))
  with check (public.current_role() in ('admin', 'finance', 'legal') or (public.current_role() = 'facility_manager' and site_id = any(public.current_site_ids())));

drop policy if exists property_units_read on public.property_units;
create policy property_units_read on public.property_units for select to authenticated
  using (
    case
      when public.current_role() = 'tenant' then false
      when public.current_role() = 'landlord' then site_id = any(public.current_site_ids())
      else public.current_role() in ('admin', 'supervisor', 'finance', 'legal', 'md') or site_id = any(public.current_site_ids())
    end);

-- tenancy activity: landlord sees the lease audit trail for own buildings;
-- tenant sees the history of its own tenancy record.
drop policy if exists tenancy_activity_read on public.tenancy_activity;
create policy tenancy_activity_read on public.tenancy_activity for select to authenticated using (
  case
    when public.current_role() = 'tenant' then entity_type = 'tenant' and entity_id = public.current_tenant_id()
    when public.current_role() = 'landlord' then site_id = any(public.current_site_ids())
    else public.current_role() in ('admin', 'supervisor', 'finance', 'legal', 'md') or site_id = any(public.current_site_ids())
  end);

-- tenant documents: landlord reads own buildings' lease documents.
drop policy if exists tenant_documents_read on public.tenant_documents;
create policy tenant_documents_read on public.tenant_documents for select to authenticated using (
  case when public.current_role() in ('tenant', 'landlord') then site_id = any(public.current_site_ids())
       else public.current_role() in ('admin', 'supervisor', 'finance', 'legal', 'md') or site_id = any(public.current_site_ids())
  end);

-- insurance: staff read; legal/admin write; landlord reads own buildings,
-- tenant reads its own policies.
create policy insurance_read on public.insurance_policies for select to authenticated
  using (
    case
      when public.current_role() = 'landlord' then site_id = any(public.current_site_ids())
      when public.current_role() = 'tenant' then tenant_id = public.current_tenant_id()
      else public.current_role() not in ('facility_manager', 'technician') or site_id = any(public.current_site_ids())
    end);
create policy insurance_write on public.insurance_policies for all to authenticated
  using (public.current_role() in ('legal', 'admin')) with check (public.current_role() in ('legal', 'admin'));

-- Landlord building visibility for the portal risk/occupancy panels.
drop policy if exists assets_read on public.assets;
create policy assets_read on public.assets for select to authenticated
  using (
    case
      when public.current_role() = 'tenant' then false
      when public.current_role() = 'landlord' then site_id = any(public.current_site_ids())
      else public.current_role() <> 'ict_admin'
        and (public.current_role() <> all(array['facility_manager','technician']::public.user_role[])
             or site_id = any(public.current_site_ids()))
    end);

drop policy if exists incidents_read on public.incidents;
create policy incidents_read on public.incidents for select to authenticated
  using (
    case
      when public.current_role() = 'tenant' then false
      when public.current_role() = 'landlord' then site_id = any(public.current_site_ids())
      else public.current_role() <> 'ict_admin'
        and (public.current_role() not in ('facility_manager', 'technician')
             or site_id = any(public.current_site_ids()))
    end);

drop policy if exists ppm_read on public.ppm_schedules;
create policy ppm_read on public.ppm_schedules for select to authenticated
  using (
    case
      when public.current_role() = 'tenant' then false
      when public.current_role() = 'landlord' then site_id = any(public.current_site_ids())
      else public.current_role() <> 'ict_admin'
    end);

drop policy if exists service_charge_read on public.service_charge_invoices;
create policy service_charge_read on public.service_charge_invoices for select to authenticated
  using (
    case
      when public.current_role() = 'tenant' then tenant_id = public.current_tenant_id()
      when public.current_role() = 'landlord' then site_id = any(public.current_site_ids())
      else true
    end);

-- Staff-only reads: portals get nothing (finance, vendors, compliance,
-- job evidence, reports and form submissions stay internal).
drop policy if exists checklists_read on public.checklists;
create policy checklists_read on public.checklists for select to authenticated
  using (
    public.current_role() not in ('ict_admin', 'tenant', 'landlord')
    and (public.current_role() <> all(array['facility_manager','technician']::public.user_role[])
         or site_id = any(public.current_site_ids())));

drop policy if exists checklist_templates_read on public.checklist_templates;
create policy checklist_templates_read on public.checklist_templates for select to authenticated
  using (public.current_role() not in ('facility_manager', 'technician', 'tenant', 'landlord') or site_id = any(public.current_site_ids()));

drop policy if exists job_completions_read on public.job_completions;
create policy job_completions_read on public.job_completions for select to authenticated
  using (public.current_role() not in ('ict_admin', 'tenant', 'landlord'));

drop policy if exists petty_read on public.petty_cash_entries;
create policy petty_read on public.petty_cash_entries for select to authenticated
  using (public.current_role() in ('finance', 'admin', 'md') or (public.current_role() not in ('tenant', 'landlord') and site_id = any(public.current_site_ids())));

drop policy if exists treasury_read on public.treasury;
create policy treasury_read on public.treasury for select to authenticated
  using (public.current_role() in ('finance', 'admin', 'md'));

drop policy if exists vendors_read on public.vendors;
create policy vendors_read on public.vendors for select to authenticated
  using (public.current_role() not in ('ict_admin', 'tenant', 'landlord'));

drop policy if exists vendor_field_defs_read on public.vendor_field_defs;
create policy vendor_field_defs_read on public.vendor_field_defs for select to authenticated
  using (public.current_role() not in ('tenant', 'landlord'));

drop policy if exists facility_vendor_slas_read on public.facility_vendor_slas;
create policy facility_vendor_slas_read on public.facility_vendor_slas for select to authenticated
  using (public.current_role() not in ('ict_admin', 'tenant', 'landlord'));

drop policy if exists fm_reports_read on public.fm_reports;
create policy fm_reports_read on public.fm_reports for select to authenticated
  using (public.current_role() in ('admin', 'supervisor', 'md')
         or (public.current_role() not in ('tenant', 'landlord') and site_id = any(public.current_site_ids())));

drop policy if exists form_submissions_read on public.form_submissions;
create policy form_submissions_read on public.form_submissions for select to authenticated using (
  public.current_role() in ('admin', 'supervisor', 'finance', 'legal', 'md')
  or (public.current_role() not in ('tenant', 'landlord') and site_id = any(public.current_site_ids())));

drop policy if exists facility_categories_read on public.facility_budget_categories;
create policy facility_categories_read on public.facility_budget_categories for select to authenticated
using (public.current_role() in ('finance','admin','md') or (public.current_role() in ('facility_manager','supervisor') and site_id = any(public.current_site_ids())));

drop policy if exists facility_allocations_read on public.facility_budget_allocations;
create policy facility_allocations_read on public.facility_budget_allocations for select to authenticated
using (public.current_role() not in ('tenant','landlord') and exists (select 1 from public.facility_budget_categories c where c.id = category_id));

drop policy if exists facility_budget_line_items_read on public.facility_budget_line_items;
create policy facility_budget_line_items_read on public.facility_budget_line_items for select to authenticated
using (public.current_role() in ('finance','admin','md') or (public.current_role() in ('facility_manager','supervisor','technician') and site_id = any(public.current_site_ids())));

drop policy if exists facility_payments_read on public.facility_budget_payments;
create policy facility_payments_read on public.facility_budget_payments for select to authenticated
using (public.current_role() in ('finance','admin','md') or (public.current_role() in ('facility_manager','supervisor') and site_id = any(public.current_site_ids())));

-- pack sections: staff read/write (per-role contribution); landlord reads
-- own buildings' sections so the portal can show pack status.
create policy pack_sections_read on public.landlord_pack_sections for select to authenticated
  using (public.current_role() <> 'tenant' and (public.current_role() <> 'landlord' or site_id = any(public.current_site_ids())));
create policy pack_sections_write on public.landlord_pack_sections for all to authenticated
  using (public.current_role() in ('admin', 'supervisor') or (public.current_role() not in ('tenant','landlord') and site_id = any(public.current_site_ids())))
  with check (public.current_role() in ('admin', 'supervisor') or (public.current_role() not in ('tenant','landlord') and site_id = any(public.current_site_ids())));

create policy packs_read on public.landlord_packs for select to authenticated
  using (public.current_role() <> 'tenant' and (public.current_role() <> 'landlord' or site_id = any(public.current_site_ids())));
create policy packs_write on public.landlord_packs for all to authenticated
  using (public.current_role() in ('admin', 'md') or (public.current_role() in ('facility_manager', 'finance') and site_id = any(public.current_site_ids())))
  with check (public.current_role() in ('admin', 'md') or (public.current_role() in ('facility_manager', 'finance') and site_id = any(public.current_site_ids())));

create policy pack_items_read on public.landlord_pack_items for select to authenticated
  using (public.current_role() <> 'tenant' and (public.current_role() <> 'landlord' or site_id = any(public.current_site_ids())));
create policy pack_items_write on public.landlord_pack_items for all to authenticated
  using (public.current_role() not in ('tenant', 'landlord') and (public.current_role() in ('admin', 'supervisor', 'ict_admin', 'md') or site_id = any(public.current_site_ids())))
  with check (public.current_role() not in ('tenant', 'landlord') and (public.current_role() in ('admin', 'supervisor', 'ict_admin', 'md') or site_id = any(public.current_site_ids())));

-- landlord pack access is real-time for contributing portals.
do $$
declare t text;
begin
  foreach t in array array['insurance_policies', 'landlord_pack_sections', 'landlord_packs', 'landlord_pack_items'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
