-- Rebrand: payment-notification email copy names Glasshouse, and the workflow
-- email cron job is renamed from the legacy product name.
create or replace function public.queue_payment_notification(p_doc_no text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  d record; vendor record; bank_name text; wht numeric; net numeric;
  msg text; subj text;
begin
  if coalesce(public.current_role()::text, '') not in ('finance','admin') then raise exception 'Finance access required'; end if;
  if not exists (select 1 from public.workflow_email_settings where singleton and enabled) then return 'Email notifications are disabled'; end if;
  select * into d from public.fin_documents where no = p_doc_no and kind in ('payment','receipt');
  if not found then raise exception 'Payment document not found'; end if;
  select * into vendor from public.fin_contacts where id = d.contact_id;
  if not found or coalesce(vendor.email, '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    then raise exception 'The % has no email address on record', case when d.kind='payment' then 'vendor' else 'customer' end; end if;
  select code || ' · ' || name into bank_name from public.fin_accounts where id = d.payload->>'bankAccountId';
  wht := coalesce((d.payload->>'wht')::numeric, 0);
  net := d.total - wht;
  subj := 'Payment notification - ' || d.no;
  msg := 'Dear ' || vendor.name || E',\n\n'
    || case when d.kind = 'payment' then 'This confirms a payment made to you' else 'This confirms a receipt recorded from you' end
    || ' by Glasshouse.' || E'\n\n'
    || 'Payment reference: ' || d.no || E'\n'
    || 'Date: ' || d.date::text || E'\n'
    || 'Method: ' || coalesce(d.payload->>'method', 'bank_transfer') || E'\n'
    || coalesce('Paid through: ' || bank_name || E'\n', '')
    || 'Gross amount: NGN ' || trim(to_char(d.total, '999,999,999,990.00')) || E'\n'
    || case when wht > 0 then 'Withholding tax deducted: NGN ' || trim(to_char(wht, '999,999,999,990.00')) || E'\n' else '' end
    || 'Net ' || case when d.kind = 'payment' then 'paid' else 'received' end || ': NGN ' || trim(to_char(net, '999,999,999,990.00')) || E'\n'
    || coalesce(E'\nNote: ' || (d.payload->>'memo') || E'\n', '')
    || E'\nPlease retain this message for your records.';
  insert into public.workflow_email_outbox (request_id, profile_id, recipient_email, event_kind, event_key, subject, message)
  select d.id, null, vendor.email, 'payment', d.no, subj, msg
  where not exists (
    select 1 from public.workflow_email_outbox o
    where o.event_kind = 'payment' and o.event_key = d.no and o.recipient_email = vendor.email
      and o.state in ('pending','sending','sent')
  );
  if not found then return 'A notification for this payment is already queued or sent'; end if;
  return 'Payment notification queued for ' || vendor.email;
end $$;
revoke all on function public.queue_payment_notification(text) from public, anon;
grant execute on function public.queue_payment_notification(text) to authenticated;

-- Rename the scheduled dispatcher where pg_cron is enabled; skipped silently otherwise.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'propel-workflow-email') then
      perform cron.unschedule('propel-workflow-email');
    end if;
    if not exists (select 1 from cron.job where jobname = 'glasshouse-workflow-email') then
      perform cron.schedule('glasshouse-workflow-email', '* * * * *', 'select public.dispatch_workflow_emails();');
    end if;
  end if;
exception when others then
  raise notice 'cron rename skipped — schedule glasshouse-workflow-email manually if needed';
end $$;
