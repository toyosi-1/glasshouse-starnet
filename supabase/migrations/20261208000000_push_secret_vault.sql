-- Rotate the push dispatch secret out of git into a private (non-API) table.
-- The leaked value in 20261020260000_push_notifications.sql is dead;
-- the live value lives only in private.push_config and Supabase secrets.

create schema if not exists private;

create table if not exists private.push_config (
  key text primary key,
  value text not null
);
revoke all on private.push_config from anon, authenticated;

create or replace function public.dispatch_push_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret text;
  v_pub text;
begin
  select value into v_secret from private.push_config where key = 'push_secret';
  select value into v_pub from private.push_config where key = 'publishable_key';
  if v_secret is null then
    raise warning 'push_secret not configured in private.push_config';
    return NEW;
  end if;
  perform net.http_post(
    url := 'https://zibibvbhzzkfqrzzhhgt.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce(v_pub, ''),
      'x-push-secret', v_secret
    ),
    body := jsonb_build_object(
      'profileId', NEW.profile_id,
      'title', NEW.title,
      'body', NEW.body,
      'link', NEW.link
    )
  );
  return NEW;
end;
$$;
