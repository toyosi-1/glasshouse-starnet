const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  let checks = 0;
  const check = (value, message) => { assert.ok(value, message); checks++; };
  const rows = async (sql, values = []) => (await db.query(sql, values)).rows;
  const denied = async (sql, values = []) => { let rejected = false; try { await db.query(sql, values); } catch { rejected = true; } check(rejected, `Rejected: ${sql.slice(0, 60)}`); };
  const actor = id => db.query("select set_config('fixture.actor',$1,false)", [id]);

  // Minimal fin-ledger scaffold matching the real dependency definitions.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('fixture.actor',true),'')::uuid$$;
    create table public.profiles(id text primary key, auth_user_id uuid, role text, name text, active boolean default true);
    insert into public.profiles values
      ('fin','00000000-0000-4000-8000-000000000005','finance','Fixture Finance',true),
      ('adm','00000000-0000-4000-8000-000000000003','admin','Fixture Admin',true),
      ('sup','00000000-0000-4000-8000-000000000002','supervisor','Fixture Supervisor',true);
    create function public.current_profile_id() returns text language sql stable security definer set search_path='' as
      $$ select id from public.profiles where auth_user_id = auth.uid() and active = true limit 1 $$;
    create function public.current_role() returns text language sql stable security definer set search_path='' as
      $$ select role from public.profiles where auth_user_id = auth.uid() and active = true limit 1 $$;
    create function public.fin_require_role() returns void language plpgsql stable set search_path='' as $$
    begin
      if coalesce(public.current_role()::text,'') not in ('finance','admin') then raise exception 'Finance access required'; end if;
    end $$;
    create table public.sites(id text primary key, name text);
    insert into public.sites values('s1','Head Office');
    create table public.fin_accounts(id text primary key, code text unique, name text, type text, locked boolean default false);
    insert into public.fin_accounts values
      ('acc_1100','1100','Main bank','Bank'),('acc_1500','1500','Fixed assets','Fixed Asset'),
      ('acc_1510','1510','Accumulated depreciation','Fixed Asset'),('acc_6070','6070','Depreciation expense','Expense');
    create table public.fin_documents(id text primary key, kind text, no text, date date, status text default 'draft', site_id text, created_by text default 'fixture');
    create table public.fin_period_locks(section text primary key, locked_until date not null, active boolean not null default true, reason text, updated_by text, updated_at timestamptz default now());
    create table public.fin_journal_entries(id text primary key, no text unique, source text, source_id text, date date, ref text, notes text, status text default 'published', created_by text, created_at timestamptz default now());
    create table public.fin_journal_lines(id text primary key default ('jl_' || gen_random_uuid()::text), entry_id text references public.fin_journal_entries(id) on delete cascade, account_id text references public.fin_accounts(id), debit numeric default 0, credit numeric default 0, memo text, site_id text);
    create table public.fin_activity(id text primary key default ('fa_' || gen_random_uuid()::text), actor text, action text, ref text, at timestamptz default now());
    create function public.fin_source_section(p_source text) returns text language sql immutable set search_path='' as
      $$ select case when p_source in ('invoice','receipt','credit_note','quote','sales_order') then 'sales'
        when p_source in ('bill','payment','facility_bill','expense','vendor_credit') then 'purchases'
        when p_source='bank' then 'banking' else 'accounts' end $$;
    create function public.fin_locked_until() returns date language sql stable set search_path='' as
      $$ select max(d) from (select date d from public.fin_documents where kind='lock' and status<>'void'
        union all select locked_until from public.fin_period_locks where section='all' and active) limits $$;
    create function public.fin_section_locked_until(p_section text) returns date language sql stable security definer set search_path='' as
      $$ select greatest(public.fin_locked_until(),(select locked_until from public.fin_period_locks where section=p_section and active)) $$;
    create function public.enforce_fin_section_lock() returns trigger language plpgsql security definer set search_path='' as $$
    declare old_source text; new_source text; old_date date; new_date date; cutoff date;
    begin
     if tg_table_name='fin_documents' then
       if tg_op<>'INSERT' and old.kind<>'lock' then old_source:=old.kind; old_date:=old.date; end if;
       if tg_op<>'DELETE' and new.kind<>'lock' then new_source:=new.kind; new_date:=new.date; end if;
     elsif tg_table_name='fin_journal_entries' then
       if tg_op='UPDATE' and (to_jsonb(new)-'attachments')=(to_jsonb(old)-'attachments') then return new; end if;
       if tg_op<>'INSERT' then old_source:=old.source; old_date:=old.date; end if;
       if tg_op<>'DELETE' then new_source:=new.source; new_date:=new.date; end if;
     else
       if tg_op<>'INSERT' then select source,date into old_source,old_date from public.fin_journal_entries where id=old.entry_id; end if;
       if tg_op<>'DELETE' then select source,date into new_source,new_date from public.fin_journal_entries where id=new.entry_id; end if;
     end if;
     if old_date is not null then
       cutoff:=public.fin_section_locked_until(public.fin_source_section(old_source));
       if cutoff is not null and old_date<=cutoff then raise exception 'locked'; end if;
     end if;
     if new_date is not null then
       cutoff:=public.fin_section_locked_until(public.fin_source_section(new_source));
       if cutoff is not null and new_date<=cutoff then raise exception 'locked'; end if;
     end if;
     if tg_op='DELETE' then return old; end if;
     return new;
    end $$;
    create trigger section_lock_guard before insert or update or delete on public.fin_journal_entries for each row execute function public.enforce_fin_section_lock();
    create trigger section_lock_guard before insert or update or delete on public.fin_journal_lines for each row execute function public.enforce_fin_section_lock();
  `);

  const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261216000000_fixed_assets.sql'), 'utf8');
  await db.exec(migration);
  await db.exec(migration); // idempotent
  check(true, 'Migration applies and re-applies cleanly');
  check((await rows("select type from fin_accounts where id='acc_6930'"))[0].type === 'Other Expense', 'Gain/loss account seeded');

  const finId = '00000000-0000-4000-8000-000000000005';
  const supId = '00000000-0000-4000-8000-000000000002';

  // Role checks
  await actor(supId);
  await denied(`select public.fin_create_fixed_asset('{"name":"Van","purchaseDate":"2026-01-15","purchaseCost":120000,"salvageValue":0,"method":"straight_line","usefulLifeMonths":12,"assetAccountId":"acc_1500","accumDepAccountId":"acc_1510","depExpenseAccountId":"acc_6070","siteId":"s1"}')`);
  await denied(`select public.fin_run_asset_depreciation('2026-03-01')`);

  // Create SL asset: N120,000 over 12 months from Jan 2026 -> N10,000/month
  await actor(finId);
  await db.query(`select public.fin_create_fixed_asset('{"name":"Van","purchaseDate":"2026-01-15","purchaseCost":120000,"salvageValue":0,"method":"straight_line","usefulLifeMonths":12,"assetAccountId":"acc_1500","accumDepAccountId":"acc_1510","depExpenseAccountId":"acc_6070","siteId":"s1"}')`);
  // RB asset: N100,000 at 24%/yr -> first charge 2,000.00
  await db.query(`select public.fin_create_fixed_asset('{"name":"Generator","purchaseDate":"2026-01-01","purchaseCost":100000,"salvageValue":4000,"method":"reducing_balance","reducingRate":24,"assetAccountId":"acc_1500","accumDepAccountId":"acc_1510","depExpenseAccountId":"acc_6070"}')`);
  const assets = await rows('select id,name from fin_fixed_assets order by name');
  check(assets.length === 2, 'Both assets registered');
  const van = assets.find(a => a.name === 'Van').id, gen = assets.find(a => a.name === 'Generator').id;

  // Run through March
  let r = (await rows(`select public.fin_run_asset_depreciation('2026-03-01') as r`))[0].r;
  check(r.posted === 6 && r.skipped === 0, `First run posts 6 charges (got ${r.posted}/${r.skipped})`);
  const vanEntries = await rows(`select e.date::text as date, l.debit, l.credit, l.account_id from fin_journal_entries e join fin_journal_lines l on l.entry_id=e.id where e.source_id=$1 order by e.date`, [van]);
  check(vanEntries.length === 6, 'Van: 3 journals x 2 lines');
  check(vanEntries.filter(l => l.account_id === 'acc_6070').every(l => Number(l.debit) === 10000), 'Straight-line charge is N10,000/month');
  check(vanEntries.map(l => l.date).includes('2026-01-31'), 'Charges dated month-end');
  const genFeb = await rows(`select l.debit from fin_journal_entries e join fin_journal_lines l on l.entry_id=e.id where e.source_id=$1 and l.account_id='acc_6070' order by e.date`, [gen]);
  check(Number(genFeb[0].debit) === 2000 && Number(genFeb[1].debit) === 1960, `Reducing balance compounds (got ${genFeb.map(l => l.debit)})`);

  // Balanced + locked + idempotent
  const unbalanced = await rows(`select e.id from fin_journal_entries e join fin_journal_lines l on l.entry_id=e.id group by e.id having abs(sum(l.debit)-sum(l.credit))>0.005`);
  check(unbalanced.length === 0, 'All posted journals balance');
  check((await rows(`select count(*)::int n from fin_journal_entries where system_locked`))[0].n === 6, 'Depreciation journals carry the system lock');
  r = (await rows(`select public.fin_run_asset_depreciation('2026-03-01') as r`))[0].r;
  check(r.posted === 0, 'Re-run is idempotent');

  // Lock enforcement: edit/void/delete system journal denied; ordinary journal delete allowed
  const depId = (await rows(`select id from fin_journal_entries where source='depreciation' limit 1`))[0].id;
  await denied(`update fin_journal_entries set notes='x' where id='${depId}'`);
  await denied(`update fin_journal_entries set status='void' where id='${depId}'`);
  await denied(`delete from fin_journal_entries where id='${depId}'`);
  await db.exec(`insert into fin_journal_entries(id,no,source,date,created_by) values('je_manual','MJ-1','journal','2026-03-05','Fixture Finance')`);
  await db.exec(`delete from fin_journal_entries where id='je_manual'`);
  check((await rows(`select count(*)::int n from fin_journal_entries where id='je_manual'`))[0].n === 0, 'Ordinary journal delete still works (DELETE fix)');

  // Freeze: financial fields locked after posting; descriptive edits allowed
  await denied(`update fin_fixed_assets set purchase_cost=999 where id='${van}'`);
  await denied(`update fin_fixed_assets set method='reducing_balance' where id='${van}'`);
  await db.query(`update fin_fixed_assets set name='Delivery Van' where id=$1`, [van]);
  check((await rows(`select name from fin_fixed_assets where id=$1`, [van]))[0].name === 'Delivery Van', 'Descriptive fields remain editable');
  await denied(`delete from fin_fixed_assets where id='${van}'`);

  // Section lock: accounts locked through April — April forfeited, May+June post
  await db.exec(`insert into fin_period_locks(section,locked_until,active,reason,updated_by) values('accounts','2026-04-30',true,'Q1 closed','fin')`);
  r = (await rows(`select public.fin_run_asset_depreciation('2026-06-01') as r`))[0].r;
  check(r.posted === 4 && r.skipped === 2, `Locked April skipped for both assets (got ${r.posted}/${r.skipped})`);
  check((await rows(`select posted_through::text as p from fin_fixed_assets where id=$1`, [van]))[0].p === '2026-06-01', 'posted_through advances past the forfeited month');
  check((await rows(`select count(*)::int n from fin_journal_entries where source_id=$1`, [van]))[0].n === 5, 'Van has Jan-Mar + May-Jun journals only');
  check(Number((await rows(`select public.fin_asset_accum_dep($1) as a`, [van]))[0].a) === 50000, 'Accumulated depreciation is journal-derived (N50,000, not N60,000)');

  // Disposal: N80,000 proceeds on 20 Jun — NBV N70,000 -> N10,000 gain
  const dsp = (await rows(`select public.fin_dispose_fixed_asset($1,'2026-06-20',80000,'acc_1100') as id`, [van]))[0].id;
  const dspLines = await rows(`select account_id,debit,credit from fin_journal_lines where entry_id=$1 order by account_id`, [dsp]);
  const line = acc => dspLines.find(l => l.account_id === acc);
  check(Number(line('acc_1510').debit) === 50000, 'Disposal releases actual booked accumulated depreciation');
  check(Number(line('acc_1100').debit) === 80000 && Number(line('acc_1500').credit) === 120000, 'Proceeds banked and cost derecognised');
  check(Number(line('acc_6930').credit) === 10000 && dspLines.length === 4, 'N10,000 gain booked to acc_6930');
  const dspBal = await rows(`select abs(sum(debit)-sum(credit))::numeric d from fin_journal_lines where entry_id=$1`, [dsp]);
  check(Number(dspBal[0].d) === 0, 'Disposal journal balances');
  const disposed = (await rows(`select status,disposed_on::text as disposed_on from fin_fixed_assets where id=$1`, [van]))[0];
  check(disposed.status === 'disposed' && disposed.disposed_on === '2026-06-20', 'Asset marked disposed');
  await denied(`update fin_fixed_assets set name='x' where id='${van}'`);
  await denied(`select public.fin_dispose_fixed_asset($1,'2026-06-21',1,'acc_1100')`, [van]);

  // Opening position for imported assets
  await db.query(`select public.fin_create_fixed_asset('{"name":"Lift motor","purchaseDate":"2024-06-01","purchaseCost":9000000,"salvageValue":900000,"method":"straight_line","usefulLifeMonths":60,"assetAccountId":"acc_1500","accumDepAccountId":"acc_1510","depExpenseAccountId":"acc_6070","bankAccountId":"acc_1100"}')`);
  const lift = (await rows(`select id from fin_fixed_assets where name='Lift motor'`))[0].id;
  await actor(supId);
  await denied(`select public.fin_import_asset_opening('${lift}', 2700000, '2026-05-01', 'acc_3000')`);
  await db.exec(`insert into fin_accounts(id,code,name,type) values('acc_3000','3000','Retained earnings','Equity')`);
  await actor(finId);
  await denied(`select public.fin_import_asset_opening('${lift}', 2700000, '2999-01-01', 'acc_3000')`);   // future month
  await denied(`select public.fin_import_asset_opening('${lift}', 2700000, '2026-05-01', 'acc_missing')`); // bad offset
  await db.query(`select public.fin_import_asset_opening('${lift}', 2700000, '2026-05-01', 'acc_3000')`);
  const fao = await rows(`select e.no, e.system_locked, l.account_id, l.debit, l.credit from fin_journal_entries e join fin_journal_lines l on l.entry_id=e.id where e.source_id=$1 and e.no like 'FAO-%'`, [lift]);
  check(fao.length === 2 && fao.every(l => l.system_locked) && fao.every(l => l.no.startsWith('FAO-')), 'Opening journal is a locked FAO entry');
  check(Number(fao.find(l => l.account_id === 'acc_3000').debit) === 2700000 && Number(fao.find(l => l.account_id === 'acc_1510').credit) === 2700000, 'Opening journal: DR retained earnings / CR accumulated depreciation');
  check((await rows(`select posted_through::text p from fin_fixed_assets where id=$1`, [lift]))[0].p === '2026-05-01', 'posted_through set to the depreciation-through month');
  check(Number((await rows(`select public.fin_asset_accum_dep($1) a`, [lift]))[0].a) === 2700000, 'Accumulated depreciation picks up the opening position');
  await denied(`select public.fin_import_asset_opening('${lift}', 1, '2026-05-01', 'acc_3000')`);   // already posted
  // Next run continues from June, charging off the B/F NBV
  r = (await rows(`select public.fin_run_asset_depreciation('2026-06-01') as r`))[0].r;
  const liftJun = await rows(`select l.debit from fin_journal_lines l join fin_journal_entries e on e.id=l.entry_id where e.source_id=$1 and l.account_id='acc_6070' order by e.date`, [lift]);
  check(liftJun.length === 1 && Number(liftJun[0].debit) === 135000, `Lift posts only June at (9M-0.9M)/60 = N135,000 (got ${JSON.stringify(liftJun)})`);

  // Invalid input and RLS surface
  await denied(`select public.fin_create_fixed_asset('{"name":"Bad","purchaseDate":"2026-01-01","purchaseCost":100,"method":"straight_line","usefulLifeMonths":12,"assetAccountId":"acc_1500","accumDepAccountId":"acc_1510","depExpenseAccountId":"acc_6070","salvageValue":200}')`);
  check((await rows(`select count(*)::int n from fin_activity where action like 'Depreciation run%'`))[0].n >= 2, 'Runs logged to fin_activity');

  console.log(`PASS — ${checks} fixed-asset DB checks`);
  await db.close();
})().catch(e => { console.error('FAIL:', e.message); process.exit(1); });
