create table if not exists public.lease_settings (
  site_id text primary key references public.sites(id),
  common_area numeric(14,2) not null default 0 check(common_area >= 0 and common_area < 10000000000),
  vat_rent numeric(5,2) not null default 0 check(vat_rent between 0 and 100),
  vat_sc numeric(5,2) not null default 7.5 check(vat_sc between 0 and 100),
  wht_rent numeric(5,2) not null default 10 check(wht_rent between 0 and 100),
  wht_sc numeric(5,2) not null default 0 check(wht_sc between 0 and 100),
  issuer text not null default 'Glasshouse Works Management', signer text not null default '',
  remit text not null default '', reply_to text not null default '', revision bigint not null default 1
);
create table if not exists public.lease_agreements (
  id uuid primary key default gen_random_uuid(), site_id text not null references public.sites(id),
  tenant_id uuid not null references public.tenants(id), name text not null,
  starts date not null, expires date not null, bill_from date not null,
  rent_rate numeric(14,2) not null check(rent_rate >= 0 and rent_rate < 1000000000000), sc_rate numeric(14,2) not null check(sc_rate >= 0 and sc_rate < 1000000000000),
  frequency integer not null check(frequency in (3,6,12)),
  review_pct numeric(5,2) not null default 0 check(review_pct between 0 and 100),
  review_years integer not null default 0 check(review_years between 0 and 50),
  deposit_months numeric(5,2) not null default 0 check(deposit_months between 0 and 120),
  original_area numeric(14,2) not null check(original_area > 0 and original_area < 10000000000), ended_on date,
  created_by text not null, created_at timestamptz not null default now(),
  check(expires >= starts), check(bill_from between starts and expires)
);
alter table public.property_units add column if not exists lease_agreement_id uuid references public.lease_agreements(id);
alter table public.property_units add column if not exists vacant_since date;
create table if not exists public.lease_area_history (
  id uuid primary key default gen_random_uuid(), site_id text not null references public.sites(id),
  lease_id uuid not null references public.lease_agreements(id), effective_from date not null,
  chargeable_area numeric(14,4) not null check(chargeable_area >= 0 and chargeable_area < 10000000000),
  created_by text not null, created_at timestamptz not null default clock_timestamp()
);
create index if not exists lease_area_history_effective_idx on public.lease_area_history(lease_id,effective_from desc,created_at desc);
create table if not exists public.lease_contacts (
  tenant_id uuid primary key references public.tenants(id), site_id text not null references public.sites(id),
  cc text not null default '', attention text not null default '', revision bigint not null default 1
);
create table if not exists public.lease_charges (
  id uuid primary key default gen_random_uuid(), site_id text not null references public.sites(id),
  tenant_id uuid not null references public.tenants(id), lease_id uuid not null references public.lease_agreements(id),
  kind text not null check(kind in ('rent','service_charge')), due date not null, period_start date not null, period_end date not null,
  area numeric(14,4) not null check(area > 0 and area < 10000000000), rate numeric(16,4) not null check(rate >= 0 and rate < 1000000000000),
  net numeric(16,2) not null check(net >= 0 and net < 100000000000000), vat numeric(16,2) not null check(vat >= 0 and vat < 100000000000000), wht numeric(16,2) not null check(wht >= 0 and wht < 100000000000000),
  created_by text not null, created_at timestamptz not null default now(),
  unique(lease_id, kind, period_start), check(period_end >= period_start), check(wht <= net + vat)
);
create table if not exists public.lease_receipts (
  id uuid primary key, site_id text not null references public.sites(id), tenant_id uuid not null references public.tenants(id),
  received_on date not null, amount numeric(16,2) not null check(amount > 0 and amount < 100000000000000), method text not null,
  reference text not null, kind text not null default 'payment' check(kind in ('payment','deposit_application')),
  created_by text not null, created_at timestamptz not null default now()
);
create table if not exists public.lease_allocations (
  receipt_id uuid not null references public.lease_receipts(id), charge_id uuid not null references public.lease_charges(id),
  site_id text not null references public.sites(id), amount numeric(16,2) not null check(amount > 0 and amount < 100000000000000), primary key(receipt_id,charge_id)
);
create table if not exists public.lease_wht_notes (
  id uuid primary key default gen_random_uuid(), site_id text not null references public.sites(id),
  charge_id uuid not null references public.lease_charges(id), tenant_id uuid not null references public.tenants(id),
  received_on date not null, amount numeric(16,2) not null check(amount > 0 and amount < 100000000000000), reference text not null,
  created_by text not null, created_at timestamptz not null default now()
);
create table if not exists public.lease_security (
  id uuid primary key default gen_random_uuid(), site_id text not null references public.sites(id), tenant_id uuid not null references public.tenants(id),
  kind text not null check(kind in ('cash','guarantee','application')), amount numeric(16,2) not null check(amount > 0 and amount < 100000000000000),
  received_on date not null, expires date, reference text not null, created_by text not null, created_at timestamptz not null default now()
);
create table if not exists public.lease_notices (
  id uuid primary key, site_id text not null references public.sites(id), tenant_id uuid not null references public.tenants(id),
  kind text not null check(kind in ('demand','reminder','final','lod')), recipient text not null, cc text not null default '',
  note text not null default '', snapshot jsonb not null, created_by text not null, created_at timestamptz not null default now()
);
create table if not exists public.lease_prospects (
  id uuid primary key, site_id text not null references public.sites(id), unit_id uuid not null references public.property_units(id),
  name text not null, stage text not null, note text not null default '', created_by text not null, created_at timestamptz not null default now()
);
create table if not exists public.lease_events (
  id uuid primary key default gen_random_uuid(), site_id text not null references public.sites(id), tenant_id uuid references public.tenants(id),
  kind text not null, detail jsonb not null, actor_id text not null, created_at timestamptz not null default now()
);
create table if not exists public.lease_operations (
  id uuid primary key, site_id text not null references public.sites(id), action text not null, payload jsonb not null,
  actor_id text not null, created_at timestamptz not null default now()
);
create index if not exists lease_charges_site_tenant_due_idx on public.lease_charges(site_id,tenant_id,due);
create index if not exists lease_agreements_site_idx on public.lease_agreements(site_id);
create index if not exists lease_events_site_idx on public.lease_events(site_id,created_at);

create or replace function public.lease_can_read(p_site text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select exists(select 1 from profiles where auth_user_id=auth.uid() and active and
    (role::text in ('admin','finance','legal','md','supervisor') or
     (role::text in ('facility_manager','landlord') and p_site=any(public.current_site_ids()))))
$$;
revoke all on function public.lease_can_read(text) from public,anon;
grant execute on function public.lease_can_read(text) to authenticated;

do $$ declare t text; begin
  foreach t in array array['lease_area_history','lease_settings','lease_agreements','lease_contacts','lease_charges','lease_receipts','lease_allocations','lease_wht_notes','lease_security','lease_notices','lease_prospects','lease_events','lease_operations'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon,authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('drop policy if exists lease_scoped_read on public.%I',t);
    execute format('create policy lease_scoped_read on public.%I for select to authenticated using(public.lease_can_read(site_id))',t);
  end loop;
end $$;

create or replace function public.lease_immutable() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin raise exception 'Posted lease history is immutable'; end $$;
do $$ declare t text; begin
  foreach t in array array['lease_area_history','lease_charges','lease_receipts','lease_allocations','lease_wht_notes','lease_security','lease_notices','lease_events','lease_operations'] loop
    execute format('drop trigger if exists lease_history_immutable on public.%I',t);
    execute format('create trigger lease_history_immutable before update or delete on public.%I for each row execute function public.lease_immutable()',t);
  end loop;
end $$;

create or replace function public.lease_snapshot(p_site text) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb; t text; begin
  if not coalesce(public.lease_can_read(p_site),false) then raise exception 'Lease access denied'; end if;
  result:=jsonb_build_object('site_id',p_site,'today',(now() at time zone 'Africa/Lagos')::date);
  foreach t in array array['lease_area_history','lease_settings','lease_agreements','lease_contacts','lease_charges','lease_receipts','lease_allocations','lease_wht_notes','lease_security','lease_notices','lease_prospects','lease_events'] loop
    execute format('select $1 || jsonb_build_object($2,coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb)) from public.%I x where site_id=$3',t) into result using result,t,p_site;
  end loop;
  select result||jsonb_build_object('tenants',coalesce(jsonb_agg(to_jsonb(ten)),'[]'::jsonb)) into result from tenants ten where site_id=p_site;
  select result||jsonb_build_object('units',coalesce(jsonb_agg(to_jsonb(u)),'[]'::jsonb)) into result from property_units u where site_id=p_site;
  return result;
end $$;
revoke all on function public.lease_snapshot(text) from public,anon;
grant execute on function public.lease_snapshot(text) to authenticated;

create or replace function public.lease_allocate(p_site text,p_tenant uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare r record; c record; available numeric; needed numeric; n numeric; begin
  for r in select * from lease_receipts where site_id=p_site and tenant_id=p_tenant order by received_on,created_at,id loop
    select r.amount-coalesce(sum(amount),0) into available from lease_allocations where receipt_id=r.id;
    for c in select * from lease_charges where site_id=p_site and tenant_id=p_tenant order by due,case when kind='rent' then 0 else 1 end,id loop
      exit when available<=0;
      select c.net+c.vat-c.wht-coalesce(sum(amount),0) into needed from lease_allocations where charge_id=c.id;
      n:=least(available,needed);
      if n>0 then
        insert into lease_allocations(receipt_id,charge_id,site_id,amount) values(r.id,c.id,p_site,n);
        available:=available-n;
      end if;
    end loop;
  end loop;
end $$;
revoke all on function public.lease_allocate(text,uuid) from public,anon,authenticated;

create or replace function public.lease_command(p_site text,p_action text,p_payload jsonb,p_operation uuid) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actor public.profiles; previous public.lease_operations; cfg public.lease_settings; agreement public.lease_agreements;
  unit public.property_units; tenant uuid; v_lease_id uuid; unit_id uuid; receipt_id uuid; c public.lease_charges;
  v_today date:=(now() at time zone 'Africa/Lagos')::date;
  d date; pe date; natural_end date; stop date; cutoff date; anchor date; billing date;
  area numeric; total_area numeric; shared numeric; rate numeric; fraction numeric; amount numeric; cash_due numeric; held numeric;
  net numeric; vat numeric; wht numeric; paid numeric; n integer; m integer; years integer; charge_kind text;
  x jsonb; lines jsonb; snapshot jsonb; label text;
begin
  if p_site is null or p_action is null or p_payload is null or p_operation is null then raise exception 'Missing lease operation'; end if;
  select * into actor from profiles where auth_user_id=auth.uid() and active;
  if not found or not public.lease_can_read(p_site) then raise exception 'Lease access denied'; end if;
  if p_action in ('create','end','prospect') then
    if actor.role::text<>'admin' then raise exception 'Only Admin can change registered occupancy'; end if;
  elsif p_action in ('generate','receipt','security','deposit','settings') then
    if actor.role::text not in ('admin','finance') then raise exception 'Only Admin or Finance can post lease accounting'; end if;
  elsif p_action in ('contact','notice') then
    if actor.role::text not in ('admin','finance','legal') then raise exception 'Lease write access denied'; end if;
  else raise exception 'Unknown lease action'; end if;
  perform pg_advisory_xact_lock(hashtextextended('lease:'||p_site,0));
  select * into previous from lease_operations where id=p_operation;
  if found then
    if previous.site_id<>p_site or previous.action<>p_action or previous.payload<>p_payload or previous.actor_id<>actor.id then raise exception 'Operation key already used with different input'; end if;
    return public.lease_snapshot(p_site);
  end if;
  insert into lease_settings(site_id) values(p_site) on conflict do nothing;
  select * into cfg from lease_settings where site_id=p_site for update;
  tenant:=nullif(p_payload->>'tenant_id','')::uuid;
  if tenant is not null and not exists(select 1 from tenants where id=tenant and site_id=p_site) then raise exception 'Tenant belongs to another facility'; end if;

  if p_action='settings' then
    if cfg.revision<>(p_payload->>'revision')::bigint or not (p_payload ? 'revision') then raise exception 'Settings changed; reload before saving'; end if;
    update lease_settings set common_area=(p_payload->>'common_area')::numeric,
      vat_rent=(p_payload->>'vat_rent')::numeric,vat_sc=(p_payload->>'vat_sc')::numeric,
      wht_rent=(p_payload->>'wht_rent')::numeric,wht_sc=(p_payload->>'wht_sc')::numeric,
      issuer=left(trim(p_payload->>'issuer'),200),signer=left(trim(p_payload->>'signer'),200),
      remit=left(trim(p_payload->>'remit'),2000),reply_to=left(trim(p_payload->>'reply_to'),250),revision=revision+1 where site_id=p_site returning * into cfg;
    select coalesce(sum(area_sqm),0) into total_area from property_units where site_id=p_site;
    for agreement in select * from lease_agreements where site_id=p_site and ended_on is null loop
      select coalesce(sum(area_sqm),0) into area from property_units where lease_agreement_id=agreement.id;
      insert into lease_area_history(site_id,lease_id,effective_from,chargeable_area,created_by)
        values(p_site,agreement.id,v_today,area+case when total_area>0 then area/total_area*cfg.common_area else 0 end,actor.id);
    end loop;
  elsif p_action='contact' then
    if tenant is null then raise exception 'Select a tenant'; end if;
    if coalesce((select revision from lease_contacts where tenant_id=tenant),0) is distinct from (p_payload->>'revision')::bigint then raise exception 'Contact changed; reload before saving'; end if;
    update tenants set email=left(trim(p_payload->>'email'),250) where id=tenant and site_id=p_site;
    insert into lease_contacts(tenant_id,site_id,cc,attention) values(tenant,p_site,left(coalesce(p_payload->>'cc',''),500),left(coalesce(p_payload->>'attention',''),200))
      on conflict(tenant_id) do update set cc=excluded.cc,attention=excluded.attention,revision=lease_contacts.revision+1;
  elsif p_action='create' then
    unit_id:=(p_payload->>'unit_id')::uuid;
    select * into unit from property_units where id=unit_id and site_id=p_site for update;
    if not found or unit.revision<>(p_payload->>'revision')::bigint or not(p_payload ? 'revision') then raise exception 'Space changed; reload before letting'; end if;
    area:=(p_payload->>'area')::numeric;
    if area is null or area<=0 or area>unit.area_sqm then raise exception 'Enter an area within the registered space'; end if;
    anchor:=(p_payload->>'starts')::date; stop:=(p_payload->>'expires')::date; billing:=(p_payload->>'bill_from')::date;
    if anchor is null or stop is null or stop<anchor or stop>anchor+interval '100 years' or billing is null or billing<anchor or billing>stop then raise exception 'Review commencement, expiry and first billing dates'; end if;
    if unit.lease_agreement_id is not null then
      select * into agreement from lease_agreements where id=unit.lease_agreement_id for update;
      if agreement.ended_on is null and (area>=unit.area_sqm or anchor<>v_today) then raise exception 'Splitting an occupied lease must leave space and take effect today'; end if;
      if exists(select 1 from lease_charges where lease_id=agreement.id and period_end>=anchor) then raise exception 'Issued charges cover this split date. Resolve the billed period before splitting'; end if;
    elsif unit.current_tenant_id is not null and (tenant is distinct from unit.current_tenant_id or area<>unit.area_sqm) then
      raise exception 'Register the existing tenant’s full lease before splitting occupied space';
    end if;
    if tenant is null then
      label:=trim(p_payload->>'tenant_name');
      if label is null or length(label) not between 1 and 200 then raise exception 'Enter a tenant name'; end if;
      insert into tenants(site_id,name,unit,email) values(p_site,label,unit.label,coalesce(p_payload->>'email','')) returning id into tenant;
    end if;
    select coalesce(sum(area_sqm),0) into total_area from property_units where site_id=p_site;
    shared:=case when total_area>0 then area/total_area*cfg.common_area else 0 end;
    insert into lease_agreements(site_id,tenant_id,name,starts,expires,bill_from,rent_rate,sc_rate,frequency,review_pct,review_years,deposit_months,original_area,created_by)
      values(p_site,tenant,left(coalesce(nullif(trim(p_payload->>'name'),''),unit.label),200),anchor,stop,billing,
      (p_payload->>'rent_rate')::numeric,(p_payload->>'sc_rate')::numeric,(p_payload->>'frequency')::integer,
      (p_payload->>'review_pct')::numeric,(p_payload->>'review_years')::integer,(p_payload->>'deposit_months')::numeric,area+shared,actor.id) returning id into v_lease_id;
    insert into lease_area_history(site_id,lease_id,effective_from,chargeable_area,created_by)
      values(p_site,v_lease_id,anchor,area+shared,actor.id);
    if area<unit.area_sqm then
      update property_units set area_sqm=area_sqm-area,change_note='Lease subdivision '||v_lease_id where id=unit.id;
      if unit.lease_agreement_id is not null then
        select coalesce(sum(area_sqm),0) into shared from property_units where lease_agreement_id=unit.lease_agreement_id;
        insert into lease_area_history(site_id,lease_id,effective_from,chargeable_area,created_by)
          values(p_site,unit.lease_agreement_id,anchor,shared+case when total_area>0 then shared/total_area*cfg.common_area else 0 end,actor.id);
      end if;
      insert into property_units(site_id,label,unit_type,floor,wing,area_sqm,market_rent,current_tenant_id,lease_agreement_id,change_note)
        values(p_site,left(unit.label,60)||' · '||left(v_lease_id::text,8),unit.unit_type,unit.floor,unit.wing,area,0,tenant,v_lease_id,'Let subdivided space') returning id into unit_id;
    else
      update property_units set current_tenant_id=tenant,lease_agreement_id=v_lease_id,vacant_since=null,change_note='Lease registered '||v_lease_id where id=unit.id;
    end if;
  elsif p_action='end' then
    select * into agreement from lease_agreements where id=(p_payload->>'lease_id')::uuid and site_id=p_site for update;
    if not found or agreement.ended_on is not null then raise exception 'Lease is missing or already ended'; end if;
    d:=(p_payload->>'ended_on')::date;
    if d is null or d<v_today or d<agreement.starts then raise exception 'End date must be today or later and after commencement'; end if;
    if exists(select 1 from lease_charges where lease_id=agreement.id and period_end>d) then raise exception 'Issued charges extend beyond the end date; reconcile them before ending'; end if;
    if d<>v_today then raise exception 'Schedule future termination after the final occupancy review; this action ends occupancy today'; end if;
    update lease_agreements set ended_on=d where id=agreement.id;
    update property_units set current_tenant_id=null,lease_agreement_id=null,vacant_since=d,change_note='Lease ended '||agreement.id where lease_agreement_id=agreement.id;
    tenant:=agreement.tenant_id;
  elsif p_action='generate' then
    cutoff:=(p_payload->>'due_by')::date;
    if cutoff is null or cutoff>v_today+interval '24 months' then raise exception 'Choose a billing horizon within 24 months'; end if;
    for agreement in select * from lease_agreements where site_id=p_site and ended_on is null order by starts,id loop
      select coalesce(sum(area_sqm),0) into area from property_units where lease_agreement_id=agreement.id;
      select coalesce(sum(area_sqm),0) into total_area from property_units where site_id=p_site;
      if area<=0 then continue; end if;
      area:=area+case when total_area>0 then area/total_area*cfg.common_area else 0 end;
      foreach charge_kind in array array['rent','service_charge'] loop
        m:=case when charge_kind='rent' then agreement.frequency else 3 end;
        n:=0;
        if charge_kind='rent' then anchor:=agreement.starts; else anchor:=date_trunc('quarter',agreement.starts)::date; end if;
        loop
          d:=(anchor+make_interval(months=>n*m))::date;
          exit when d>least(cutoff,agreement.expires);
          natural_end:=(anchor+make_interval(months=>(n+1)*m))::date-1;
          pe:=least(natural_end,agreement.expires);
          billing:=greatest(d,agreement.starts,agreement.bill_from);
          if billing<=pe and billing<=cutoff then
            fraction:=(pe-billing+1)::numeric/(natural_end-d+1);
            select avg(coalesce((select ah.chargeable_area from lease_area_history ah where ah.lease_id=agreement.id and ah.effective_from<=dt::date order by ah.effective_from desc,ah.created_at desc,ah.id desc limit 1),agreement.original_area)) into area
              from generate_series(billing::timestamp,pe::timestamp,interval '1 day') dt;
            years:=extract(year from age(billing,agreement.starts))::integer;
            rate:=case when charge_kind='rent' then agreement.rent_rate*power(1+agreement.review_pct/100,case when agreement.review_years>0 then floor(years::numeric/agreement.review_years) else 0 end) else agreement.sc_rate end;
            net:=round(area*rate*m/12*fraction,2);
            vat:=round(net*(case when charge_kind='rent' then cfg.vat_rent else cfg.vat_sc end)/100,2);
            wht:=round(net*(case when charge_kind='rent' then cfg.wht_rent else cfg.wht_sc end)/100,2);
            insert into lease_charges(site_id,tenant_id,lease_id,kind,due,period_start,period_end,area,rate,net,vat,wht,created_by)
              values(p_site,agreement.tenant_id,agreement.id,charge_kind,billing,d,pe,area,rate,net,vat,wht,actor.id) on conflict(lease_id,kind,period_start) do nothing;
          end if;
          n:=n+1;
          if n>1200 then raise exception 'Lease schedule exceeds supported horizon'; end if;
        end loop;
      end loop;
      perform public.lease_allocate(p_site,agreement.tenant_id);
    end loop;
  elsif p_action in ('receipt','deposit') then
    if tenant is null then raise exception 'Select a tenant'; end if;
    amount:=coalesce((p_payload->>'amount')::numeric,0);
    d:=(p_payload->>'received_on')::date;
    if amount<0 or d is null or d>v_today then raise exception 'Receipt date must not be in the future and amount must be non-negative'; end if;
    label:=trim(coalesce(p_payload->>'reference',''));
    if label='' then raise exception 'Enter the bank or supporting reference'; end if;
    if p_action='deposit' then
      select coalesce(sum(case when sec.kind='cash' then sec.amount when sec.kind='application' then -sec.amount else 0 end),0) into held from lease_security sec where sec.tenant_id=tenant;
      select coalesce(sum(greatest(0,ch.net+ch.vat-ch.wht-coalesce((select sum(a.amount) from lease_allocations a where charge_id=ch.id),0))),0) into cash_due from lease_charges ch where tenant_id=tenant and due<v_today;
      if amount<=0 or amount>held or amount>cash_due then raise exception 'Deposit application exceeds cash held or overdue balance'; end if;
      insert into lease_security(site_id,tenant_id,kind,amount,received_on,reference,created_by) values(p_site,tenant,'application',amount,d,label,actor.id);
    end if;
    if amount>0 then
      receipt_id:=p_operation;
      insert into lease_receipts(id,site_id,tenant_id,received_on,amount,method,reference,kind,created_by)
        values(receipt_id,p_site,tenant,d,amount,coalesce(nullif(p_payload->>'method',''),'Bank transfer'),label,case when p_action='deposit' then 'deposit_application' else 'payment' end,actor.id);
      perform public.lease_allocate(p_site,tenant);
    end if;
    for x in select * from jsonb_array_elements(coalesce(p_payload->'wht_notes','[]'::jsonb)) loop
      select * into c from lease_charges where id=(x->>'charge_id')::uuid and site_id=p_site and tenant_id=tenant for update;
      if not found then raise exception 'Invalid WHT charge'; end if;
      select c.wht-coalesce(sum(wn.amount),0) into wht from lease_wht_notes wn where wn.charge_id=c.id;
      paid:=(x->>'amount')::numeric;
      if paid is null or paid<=0 or paid>wht or length(trim(coalesce(x->>'reference','')))=0 then raise exception 'WHT credit exceeds outstanding amount or has no reference'; end if;
      insert into lease_wht_notes(site_id,charge_id,tenant_id,received_on,amount,reference,created_by) values(p_site,c.id,tenant,d,paid,x->>'reference',actor.id);
    end loop;
    if amount=0 and jsonb_array_length(coalesce(p_payload->'wht_notes','[]'::jsonb))=0 then raise exception 'Enter a payment or WHT note'; end if;
  elsif p_action='security' then
    if tenant is null or (p_payload->>'kind') not in ('cash','guarantee') then raise exception 'Select a tenant and security type'; end if;
    d:=(p_payload->>'received_on')::date;
    if d is null or d>v_today or length(trim(coalesce(p_payload->>'reference','')))=0 then raise exception 'Enter a received date and security reference'; end if;
    if p_payload->>'kind'='guarantee' and (nullif(p_payload->>'expires','')::date is null or (p_payload->>'expires')::date<d) then raise exception 'Enter a valid guarantee expiry'; end if;
    insert into lease_security(site_id,tenant_id,kind,amount,received_on,expires,reference,created_by)
      values(p_site,tenant,p_payload->>'kind',(p_payload->>'amount')::numeric,d,nullif(p_payload->>'expires','')::date,p_payload->>'reference',actor.id);
  elsif p_action='notice' then
    if tenant is null or length(trim(coalesce(p_payload->>'recipient','')))=0 then raise exception 'Enter a recipient'; end if;
    lines:='[]'::jsonb;
    for c in select * from lease_charges where site_id=p_site and tenant_id=tenant and id in(select value::text::uuid from jsonb_array_elements_text(p_payload->'charge_ids')) order by due,id loop
      select coalesce(sum(al.amount),0) into paid from lease_allocations al where al.charge_id=c.id;
      select coalesce(sum(wn.amount),0) into wht from lease_wht_notes wn where wn.charge_id=c.id;
      lines:=lines||jsonb_build_array(to_jsonb(c)||jsonb_build_object('cash_paid',paid,'wht_received',wht));
    end loop;
    if jsonb_array_length(lines)=0 then raise exception 'Select at least one issued charge'; end if;
    snapshot:=jsonb_build_object('lines',lines,'settings',to_jsonb(cfg),'tenant',(select to_jsonb(t) from tenants t where id=tenant),'contact',(select to_jsonb(t) from lease_contacts t where tenant_id=tenant),'site',(select name from sites where id=p_site));
    insert into lease_notices(id,site_id,tenant_id,kind,recipient,cc,note,snapshot,created_by)
      values(p_operation,p_site,tenant,p_payload->>'kind',left(p_payload->>'recipient',500),left(coalesce(p_payload->>'cc',''),500),left(coalesce(p_payload->>'note',''),4000),snapshot,actor.id);
  elsif p_action='prospect' then
    unit_id:=(p_payload->>'unit_id')::uuid;
    if not exists(select 1 from property_units where id=unit_id and site_id=p_site) then raise exception 'Space belongs to another facility'; end if;
    if length(trim(coalesce(p_payload->>'name','')))=0 then raise exception 'Enter a prospect name'; end if;
    insert into lease_prospects(id,site_id,unit_id,name,stage,note,created_by)
      values(p_operation,p_site,unit_id,left(p_payload->>'name',200),left(coalesce(p_payload->>'stage','Enquiry'),100),left(coalesce(p_payload->>'note',''),2000),actor.id);
  end if;
  insert into lease_events(site_id,tenant_id,kind,detail,actor_id) values(p_site,tenant,p_action,p_payload,actor.id);
  insert into lease_operations(id,site_id,action,payload,actor_id) values(p_operation,p_site,p_action,p_payload,actor.id);
  return public.lease_snapshot(p_site);
end $$;
revoke all on function public.lease_command(text,text,jsonb,uuid) from public,anon;
grant execute on function public.lease_command(text,text,jsonb,uuid) to authenticated;
