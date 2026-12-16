-- Fixed asset register: assets, automatic monthly depreciation journals,
-- locked system postings and balanced disposal entries.
-- Idempotent; mirrors the fin_* role model (finance/admin write, supervisor read).

create table if not exists public.fin_fixed_assets (
  id text primary key default ('fas_' || gen_random_uuid()::text),
  name text not null,
  asset_type text not null default 'General',
  purchase_date date not null,
  purchase_cost numeric not null check (purchase_cost > 0),
  salvage_value numeric not null default 0 check (salvage_value >= 0),
  site_id text references public.sites(id),
  method text not null check (method in ('straight_line','reducing_balance')),
  useful_life_months integer check (useful_life_months > 0),
  reducing_rate numeric check (reducing_rate > 0 and reducing_rate <= 100),
  asset_account_id text not null references public.fin_accounts(id),
  accum_dep_account_id text not null references public.fin_accounts(id),
  dep_expense_account_id text not null references public.fin_accounts(id),
  bank_account_id text not null default 'acc_1100' references public.fin_accounts(id),
  posted_through date,                 -- first-of-month of the last posted charge
  status text not null default 'active' check (status in ('active','disposed')),
  disposed_on date,
  disposal_proceeds numeric,
  disposal_journal_id text,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists fin_fixed_assets_site_idx on public.fin_fixed_assets(site_id);

alter table public.fin_fixed_assets enable row level security;
drop policy if exists fin_fixed_assets_read on public.fin_fixed_assets;
create policy fin_fixed_assets_read on public.fin_fixed_assets for select to authenticated
  using (public.current_role() in ('finance','admin','supervisor'));
drop policy if exists fin_fixed_assets_write on public.fin_fixed_assets;
create policy fin_fixed_assets_write on public.fin_fixed_assets for all to authenticated
  using (public.current_role() in ('finance','admin'))
  with check (public.current_role() in ('finance','admin'));

-- System-posted journals are locked: never edited, never voided.
alter table public.fin_journal_entries add column if not exists system_locked boolean not null default false;

create or replace function public.guard_fin_journal_system()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.system_locked then
    raise exception 'System depreciation journals are locked — they cannot be edited or voided';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if new.system_locked is distinct from old.system_locked then
    raise exception 'The system lock flag is managed by the fixed asset module';
  end if;
  return new;
end $$;
drop trigger if exists fin_journal_system_guard on public.fin_journal_entries;
create trigger fin_journal_system_guard before update or delete on public.fin_journal_entries
for each row execute function public.guard_fin_journal_system();

-- Asset guard: financial fields freeze once charges post; bookkeeping columns are RPC-managed.
create or replace function public.guard_fin_fixed_asset()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.posted_through is not null or old.status = 'disposed' then
      raise exception 'Assets with posted depreciation or a disposal cannot be deleted';
    end if;
    return old;
  end if;
  if coalesce(current_setting('app.fin_asset_write', true), '') = 'on' then return new; end if;
  if new.posted_through is distinct from old.posted_through
     or new.status is distinct from old.status
     or new.disposed_on is distinct from old.disposed_on
     or new.disposal_proceeds is distinct from old.disposal_proceeds
     or new.disposal_journal_id is distinct from old.disposal_journal_id then
    raise exception 'Asset depreciation bookkeeping is system-managed';
  end if;
  if old.status = 'disposed' then raise exception 'Disposed assets cannot be edited'; end if;
  if old.posted_through is not null and (
       new.purchase_date is distinct from old.purchase_date
       or new.purchase_cost is distinct from old.purchase_cost
       or new.salvage_value is distinct from old.salvage_value
       or new.method is distinct from old.method
       or new.useful_life_months is distinct from old.useful_life_months
       or new.reducing_rate is distinct from old.reducing_rate
       or new.asset_account_id is distinct from old.asset_account_id
       or new.accum_dep_account_id is distinct from old.accum_dep_account_id
       or new.dep_expense_account_id is distinct from old.dep_expense_account_id
       or new.bank_account_id is distinct from old.bank_account_id) then
    raise exception 'Financial fields are frozen once depreciation has posted';
  end if;
  return new;
end $$;
drop trigger if exists fin_fixed_asset_guard on public.fin_fixed_assets;
create trigger fin_fixed_asset_guard before update or delete on public.fin_fixed_assets
for each row execute function public.guard_fin_fixed_asset();

-- Seed the disposal gain/loss account used by derecognition journals.
insert into public.fin_accounts (id, code, name, type, locked)
values ('acc_6930', '6930', 'Gain or loss on disposal of fixed assets', 'Other Expense', true)
on conflict (id) do nothing;

create or replace function public.fin_create_fixed_asset(p_asset jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare actor text; a_id text;
begin
  perform public.fin_require_role();
  if nullif(trim(coalesce(p_asset->>'name','')),'') is null then raise exception 'Asset name required'; end if;
  if (p_asset->>'purchaseDate') is null then raise exception 'Purchase date required'; end if;
  if coalesce((p_asset->>'purchaseCost')::numeric,0) <= 0 then raise exception 'A positive purchase cost is required'; end if;
  if coalesce((p_asset->>'salvageValue')::numeric,0) < 0
     or coalesce((p_asset->>'salvageValue')::numeric,0) >= (p_asset->>'purchaseCost')::numeric then
    raise exception 'Salvage value must be less than the purchase cost'; end if;
  if p_asset->>'method' = 'straight_line' then
    if coalesce((p_asset->>'usefulLifeMonths')::int,0) <= 0 then raise exception 'Useful life in months is required'; end if;
  elsif p_asset->>'method' = 'reducing_balance' then
    if coalesce((p_asset->>'reducingRate')::numeric,0) <= 0 or (p_asset->>'reducingRate')::numeric > 100 then
      raise exception 'A reducing balance rate between 0 and 100%% is required'; end if;
  else raise exception 'Choose a depreciation method'; end if;
  if not exists(select 1 from public.fin_accounts where id=p_asset->>'assetAccountId' and type='Fixed Asset') then raise exception 'Choose a fixed-asset GL account'; end if;
  if not exists(select 1 from public.fin_accounts where id=p_asset->>'accumDepAccountId' and type='Fixed Asset') then raise exception 'Choose an accumulated-depreciation GL account'; end if;
  if not exists(select 1 from public.fin_accounts where id=p_asset->>'depExpenseAccountId' and type in ('Expense','Other Expense','Cost of Goods Sold')) then raise exception 'Choose a depreciation-expense GL account'; end if;
  if not exists(select 1 from public.fin_accounts where id=coalesce(p_asset->>'bankAccountId','acc_1100') and type in ('Cash','Bank')) then raise exception 'Choose a bank/cash account for disposal proceeds'; end if;
  select name into actor from public.profiles where id = public.current_profile_id();
  insert into public.fin_fixed_assets(name,asset_type,purchase_date,purchase_cost,salvage_value,site_id,method,useful_life_months,reducing_rate,asset_account_id,accum_dep_account_id,dep_expense_account_id,bank_account_id,created_by)
  values(trim(p_asset->>'name'), trim(coalesce(p_asset->>'assetType','General')), (p_asset->>'purchaseDate')::date,
         (p_asset->>'purchaseCost')::numeric, coalesce((p_asset->>'salvageValue')::numeric,0), nullif(p_asset->>'siteId',''),
         p_asset->>'method', nullif(p_asset->>'usefulLifeMonths','')::int, nullif(p_asset->>'reducingRate','')::numeric,
         p_asset->>'assetAccountId', p_asset->>'accumDepAccountId', p_asset->>'depExpenseAccountId',
         coalesce(nullif(p_asset->>'bankAccountId',''),'acc_1100'), coalesce(actor,'Finance'))
  returning id into a_id;
  insert into public.fin_activity(actor,action,ref) values(coalesce(actor,'Finance'),'Registered fixed asset ' || trim(p_asset->>'name'), a_id);
  return a_id;
end $$;
revoke all on function public.fin_create_fixed_asset(jsonb) from public;
grant execute on function public.fin_create_fixed_asset(jsonb) to authenticated;

-- Accumulated depreciation actually booked for an asset (journals are the source of truth;
-- months skipped while their period was locked are forfeited, not back-posted).
create or replace function public.fin_asset_accum_dep(p_asset_id text, p_upto date default null)
returns numeric language sql stable set search_path = '' as $$
  select coalesce(sum(l.credit - l.debit), 0)
  from public.fin_journal_lines l
  join public.fin_journal_entries e on e.id = l.entry_id
  join public.fin_fixed_assets a on a.id = p_asset_id
  where e.source = 'depreciation' and e.source_id = p_asset_id and e.status = 'published'
    and l.account_id = a.accum_dep_account_id
    and (p_upto is null or e.date <= p_upto)
$$;

-- Posts one published, locked journal per asset per open month, month-end dated.
-- p_month: post all outstanding months through this month-end (default: last completed month).
create or replace function public.fin_run_asset_depreciation(p_month date default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a record; m date; m_end date; charge numeric; nbv numeric; life_used int;
  through_end date := (date_trunc('month', coalesce(p_month, current_date - interval '1 month')) + interval '1 month - 1 day')::date;
  target date := date_trunc('month', through_end)::date;
  lock_until date; posted int := 0; skipped int := 0; actor text; e_id text; first_m date;
begin
  if auth.uid() is not null then perform public.fin_require_role(); end if;  -- pg_cron has no JWT
  select public.fin_section_locked_until('accounts') into lock_until;
  select name into actor from public.profiles where id = public.current_profile_id();
  actor := coalesce(actor, 'Depreciation scheduler');
  perform set_config('app.fin_asset_write', 'on', true);
  for a in select * from public.fin_fixed_assets where status = 'active' order by purchase_date for update loop
    first_m := coalesce((a.posted_through + interval '1 month')::date, date_trunc('month', a.purchase_date)::date);
    nbv := a.purchase_cost - public.fin_asset_accum_dep(a.id);
    m := first_m;
    while m <= target loop
      m_end := (m + interval '1 month - 1 day')::date;
      if lock_until is not null and m_end <= lock_until then skipped := skipped + 1; m := m + interval '1 month'; continue; end if;
      if nbv - a.salvage_value <= 0.004 then exit; end if;   -- fully depreciated
      if a.method = 'straight_line' then
        life_used := (extract(year from m)::int - extract(year from date_trunc('month', a.purchase_date))::int) * 12
                   + extract(month from m)::int - extract(month from date_trunc('month', a.purchase_date))::int + 1;
        if life_used > a.useful_life_months then exit; end if;
        charge := least(round((a.purchase_cost - a.salvage_value) / a.useful_life_months, 2), nbv - a.salvage_value);
      else
        charge := least(round(nbv * a.reducing_rate / 100 / 12, 2), nbv - a.salvage_value);
      end if;
      if charge <= 0 then exit; end if;
      e_id := 'je_' || gen_random_uuid()::text;
      insert into public.fin_journal_entries(id,no,source,source_id,date,ref,notes,status,created_by,system_locked)
      values(e_id, 'DEP-' || a.id || '-' || to_char(m,'YYYYMM'), 'depreciation', a.id, m_end,
             'Depreciation — ' || a.name || ' — ' || to_char(m,'FMMonth YYYY'),
             case a.method when 'straight_line' then 'Straight line over ' || a.useful_life_months || ' months'
                           else 'Reducing balance at ' || a.reducing_rate || '% per annum' end,
             'published', actor, true);
      insert into public.fin_journal_lines(entry_id,account_id,debit,credit,memo,site_id) values
        (e_id, a.dep_expense_account_id, charge, 0, 'Depreciation — ' || a.name, a.site_id),
        (e_id, a.accum_dep_account_id, 0, charge, 'Accumulated depreciation — ' || a.name, a.site_id);
      nbv := nbv - charge; posted := posted + 1;
      m := m + interval '1 month';
    end loop;
    if a.posted_through is distinct from (m - interval '1 month')::date then
      update public.fin_fixed_assets set posted_through = (m - interval '1 month')::date where id = a.id;
    end if;
  end loop;
  insert into public.fin_activity(actor,action,ref) values(actor,'Depreciation run: ' || posted || ' charge(s), ' || skipped || ' skipped in locked periods', through_end::text);
  return jsonb_build_object('posted', posted, 'skipped', skipped, 'through', through_end);
end $$;
revoke all on function public.fin_run_asset_depreciation(date) from public;
grant execute on function public.fin_run_asset_depreciation(date) to authenticated;

-- Disposal: outstanding depreciation first, then the balanced derecognition journal.
create or replace function public.fin_dispose_fixed_asset(p_asset_id text, p_date date, p_proceeds numeric, p_bank_account_id text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  a public.fin_fixed_assets%rowtype; actor text; e_id text; bank text;
  accum numeric; nbv numeric; lock_until date;
begin
  perform public.fin_require_role();
  if p_date is null then raise exception 'Disposal date required'; end if;
  if coalesce(p_proceeds,0) < 0 then raise exception 'Proceeds cannot be negative'; end if;
  select public.fin_section_locked_until('accounts') into lock_until;
  if lock_until is not null and p_date <= lock_until then raise exception 'The disposal date is in a locked accounting period'; end if;
  select * into a from public.fin_fixed_assets where id = p_asset_id for update;
  if not found then raise exception 'Asset not found'; end if;
  if a.status = 'disposed' then raise exception 'Asset already disposed'; end if;
  if p_date < a.purchase_date then raise exception 'Disposal date cannot precede the purchase date'; end if;
  bank := coalesce(nullif(p_bank_account_id,''), a.bank_account_id);
  if not exists(select 1 from public.fin_accounts where id = bank and type in ('Cash','Bank')) then raise exception 'Choose a bank/cash account for proceeds'; end if;
  perform public.fin_run_asset_depreciation(p_date);
  select * into a from public.fin_fixed_assets where id = p_asset_id;
  accum := public.fin_asset_accum_dep(a.id);
  nbv := a.purchase_cost - accum;
  select name into actor from public.profiles where id = public.current_profile_id();
  e_id := 'je_' || gen_random_uuid()::text;
  insert into public.fin_journal_entries(id,no,source,source_id,date,ref,notes,status,created_by,system_locked)
  values(e_id, 'DSP-' || a.id || '-' || to_char(p_date,'YYYYMMDD'), 'depreciation', a.id, p_date,
         'Disposal — ' || a.name, 'Asset derecognised; accumulated depreciation released, proceeds banked',
         'published', coalesce(actor,'Finance'), true);
  insert into public.fin_journal_lines(entry_id,account_id,debit,credit,memo,site_id)
  select e_id, l.account_id, l.dr, l.cr, l.memo, a.site_id from (values
    (a.accum_dep_account_id, accum, 0::numeric, 'Accumulated depreciation released'),
    (bank, coalesce(p_proceeds,0), 0::numeric, 'Disposal proceeds'),
    ('acc_6930', greatest(nbv - coalesce(p_proceeds,0), 0), 0::numeric, 'Loss on disposal of ' || a.name),
    (a.asset_account_id, 0::numeric, a.purchase_cost, 'Asset cost derecognised'),
    ('acc_6930', 0::numeric, greatest(coalesce(p_proceeds,0) - nbv, 0), 'Gain on disposal of ' || a.name)
  ) as l(account_id, dr, cr, memo) where l.dr > 0 or l.cr > 0;
  perform set_config('app.fin_asset_write', 'on', true);
  update public.fin_fixed_assets
  set status = 'disposed', disposed_on = p_date, disposal_proceeds = coalesce(p_proceeds,0), disposal_journal_id = e_id
  where id = a.id;
  insert into public.fin_activity(actor,action,ref) values(coalesce(actor,'Finance'),'Disposed fixed asset ' || a.name, e_id);
  return e_id;
end $$;
revoke all on function public.fin_dispose_fixed_asset(text,date,numeric,text) from public;
grant execute on function public.fin_dispose_fixed_asset(text,date,numeric,text) to authenticated;

-- Bulk reclassification must never move lines on locked system journals.
create or replace function public.reclassify_fin_lines(p_from text, p_to text)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; lock_until date; actor text;
begin
  perform public.fin_require_role();
  select public.fin_locked_until() into lock_until;
  update public.fin_journal_lines l set account_id = p_to
  from public.fin_journal_entries e
  where e.id = l.entry_id and l.account_id = p_from
    and e.status = 'published' and coalesce(e.system_locked, false) = false
    and (lock_until is null or e.date > lock_until);
  get diagnostics n = row_count;
  select name into actor from public.profiles where id = public.current_profile_id();
  insert into public.fin_activity(actor,action,ref) values(coalesce(actor,'Finance'),'Reclassified ' || n || ' journal lines', p_from || ' -> ' || p_to);
  return n;
end $$;
revoke all on function public.reclassify_fin_lines(text,text) from public;
grant execute on function public.reclassify_fin_lines(text,text) to authenticated;

-- Opening position for imported assets: books accumulated depreciation brought
-- forward (DR offset account / CR accumulated depreciation — never a P&L charge)
-- and sets posted_through so the monthly runner continues from the next month.
create or replace function public.fin_import_asset_opening(p_asset_id text, p_amount numeric, p_through date, p_offset_account_id text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  a public.fin_fixed_assets%rowtype; actor text; e_id text;
begin
  perform public.fin_require_role();
  select * into a from public.fin_fixed_assets where id = p_asset_id for update;
  if not found then raise exception 'Asset not found'; end if;
  if a.status = 'disposed' then raise exception 'Disposed assets cannot take an opening position'; end if;
  if a.posted_through is not null or exists(select 1 from public.fin_journal_entries where source='depreciation' and source_id=a.id) then
    raise exception 'Opening position can only be set before any depreciation has posted';
  end if;
  if p_through is not null and p_through >= date_trunc('month', current_date)::date then
    raise exception 'Depreciation-through month must be before the current month';
  end if;
  select name into actor from public.profiles where id = public.current_profile_id();
  e_id := 'je_' || gen_random_uuid()::text;
  if coalesce(p_amount,0) > 0 then
    if not exists(select 1 from public.fin_accounts where id = p_offset_account_id) then raise exception 'Choose an offset account for the opening balance'; end if;
    insert into public.fin_journal_entries(id,no,source,source_id,date,ref,notes,status,created_by,system_locked)
    values(e_id, 'FAO-' || a.id || '-' || to_char(current_date,'YYYYMM'), 'depreciation', a.id, current_date,
           'Opening accumulated depreciation — ' || a.name, 'Register import: brought-forward position, not a period charge',
           'published', coalesce(actor,'Finance'), true);
    insert into public.fin_journal_lines(entry_id,account_id,debit,credit,memo,site_id) values
      (e_id, p_offset_account_id, p_amount, 0, 'Opening accumulated depreciation — ' || a.name, a.site_id),
      (e_id, a.accum_dep_account_id, 0, p_amount, 'Accumulated depreciation brought forward — ' || a.name, a.site_id);
  end if;
  if p_through is not null then
    perform set_config('app.fin_asset_write', 'on', true);
    update public.fin_fixed_assets set posted_through = date_trunc('month', p_through)::date where id = a.id;
  end if;
  insert into public.fin_activity(actor,action,ref) values(coalesce(actor,'Finance'),'Imported opening position for fixed asset ' || a.name, a.id);
  return e_id;
end $$;
revoke all on function public.fin_import_asset_opening(text,numeric,date,text) from public;
grant execute on function public.fin_import_asset_opening(text,numeric,date,text) to authenticated;

-- Monthly posting job (00:15 on the 1st — posts the month just closed).
-- Skipped silently where pg_cron is not enabled on the project.
do $$
begin
  begin
    execute 'create extension if not exists pg_cron with schema extensions';
  exception when others then
    raise notice 'pg_cron unavailable — schedule fin_run_asset_depreciation() manually';
  end;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('fin-monthly-depreciation', '15 0 1 * *', 'select public.fin_run_asset_depreciation()');
  end if;
end $$;
