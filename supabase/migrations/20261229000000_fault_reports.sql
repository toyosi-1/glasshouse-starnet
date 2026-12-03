-- Fault register: a lightweight operational fault log, separate from the
-- financial maintenance-request pipeline. Facility managers, supervisors and
-- technicians can capture a fault in seconds (title, location, asset, photo,
-- priority); the register tracks it from open through resolution without
-- creating a PO, budget allocation or invoice.
-- Apply before releasing the Fault log UI (/fm/faults, /supervisor/faults,
-- /technician/faults, /admin/faults).

create sequence if not exists public.fault_number_seq start 1;

create table if not exists public.fault_reports (
  id uuid primary key default gen_random_uuid(),
  fault_number text not null unique default ('FLT-' || lpad(nextval('public.fault_number_seq')::text, 5, '0')),
  site_id text not null references public.sites(id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'General',
  floor text,
  location text,
  asset_id text references public.assets(id) on delete set null,
  asset_name text,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'on_hold', 'resolved', 'closed')),
  reported_by text not null references public.profiles(id) on delete restrict,
  reported_by_name text not null default '',
  assigned_to text references public.profiles(id) on delete set null,
  photo_url text,
  resolution_note text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists fault_reports_site_idx on public.fault_reports(site_id);
create index if not exists fault_reports_status_idx on public.fault_reports(status);
create index if not exists fault_reports_created_idx on public.fault_reports(created_at desc);

drop trigger if exists fault_reports_updated on public.fault_reports;
create trigger fault_reports_updated before update on public.fault_reports
  for each row execute function public.set_updated_at();

alter table public.fault_reports enable row level security;

-- Read: FM and technician see their own facility's faults; every other role
-- keeps the global oversight view used by incidents.
drop policy if exists faults_read on public.fault_reports;
create policy faults_read on public.fault_reports for select to authenticated
  using (public.current_role() not in ('facility_manager', 'technician')
         or site_id = public.current_site_id());

-- Create: staff log faults as themselves; FM/technician are limited to their
-- own facility, supervisor/admin may log anywhere.
drop policy if exists faults_create on public.fault_reports;
create policy faults_create on public.fault_reports for insert to authenticated
  with check (reported_by = public.current_profile_id()
              and public.current_role() in ('facility_manager', 'technician', 'supervisor', 'admin')
              and (public.current_role() in ('supervisor', 'admin') or site_id = public.current_site_id()));

-- Update: FM/technician can progress faults at their facility;
-- supervisor/admin can manage any fault. Reporters cannot move faults
-- belonging to another facility.
drop policy if exists faults_site_update on public.fault_reports;
create policy faults_site_update on public.fault_reports for update to authenticated
  using (public.current_role() in ('supervisor', 'admin') or site_id = public.current_site_id())
  with check (public.current_role() in ('supervisor', 'admin') or site_id = public.current_site_id());

grant select, insert, update on public.fault_reports to authenticated;
grant usage on sequence public.fault_number_seq to authenticated;

-- Notifications: supervisors and admins are alerted to new faults; the
-- reporter is kept informed as the fault moves through the register.
create or replace function public.notify_fault_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (profile_id, title, body, link)
    select recipient.id, 'New fault reported',
      coalesce(new.fault_number, 'Fault') || ' — ' || coalesce(new.title, 'New fault'),
      '/supervisor/faults'
    from public.profiles recipient
    where recipient.active = true
      and recipient.role in ('supervisor', 'admin')
      and recipient.id <> new.reported_by
    on conflict do nothing;

    insert into public.notifications (profile_id, title, body, link)
    values (new.reported_by, 'Fault logged',
      coalesce(new.fault_number, 'Your fault') || ' "' || coalesce(new.title, '') || '" was logged.',
      case when (select role from public.profiles where id = new.reported_by) = 'technician'
           then '/technician/faults' else '/fm/faults' end)
    on conflict do nothing;
  elsif new.status is distinct from old.status then
    insert into public.notifications (profile_id, title, body, link)
    values (new.reported_by, 'Fault ' || replace(new.status, '_', ' '),
      coalesce(new.fault_number, 'Your fault') || ' "' || coalesce(new.title, '') || '" is now ' || replace(new.status, '_', ' ') || '.',
      case when (select role from public.profiles where id = new.reported_by) = 'technician'
           then '/technician/faults' else '/fm/faults' end)
    on conflict do nothing;
  else
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists fault_reports_notify_after_write on public.fault_reports;
create trigger fault_reports_notify_after_write
after insert or update of status on public.fault_reports
for each row execute function public.notify_fault_event();

alter publication supabase_realtime add table public.fault_reports;

-- Rebrand: the finance administrative-request category key moves to the
-- Glasshouse name; existing rows keep their history.
alter table public.finance_admin_requests drop constraint if exists finance_admin_requests_category_check;
update public.finance_admin_requests set category = 'glasshouse_expenses' where category = 'propel_expenses';
alter table public.finance_admin_requests
  add constraint finance_admin_requests_category_check
  check (category in ('glasshouse_expenses', 'administrative_cost'));
