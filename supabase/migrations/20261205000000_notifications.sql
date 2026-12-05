-- MuscleMap — notifications (plan validé par Fabien le 5 déc. 2026, même mécanique que Λεξούλα).
--  * public.push_subs : un abonnement Web Push par appareil (adresse fournie par le navigateur, clés de chiffrement).
--    L'app l'enregistre par save_push_sub() ; chacun voit et supprime les siens (déconnexion d'un appareil).
--  * Les préférences sont dans les réglages synchronisés : user_data.data.settings.notif = { on, time, tz, lang, since, asked }.
--  * public.notif_log : un envoi par (compte, type, référence) — « day » + date locale (une notification par jour),
--    « alert » + groupe musculaire et date du passage « à travailler », « test » ; sert à ne jamais envoyer deux fois
--    la même chose, à espacer les alertes et à varier les phrases.
--  * Clés VAPID : créées une seule fois par la fonction « notify » et gardées dans private.secrets (aucune action
--    manuelle, aucune échéance) ; la clé publique est lisible par l'app (vapid_public_key()).
--  * public.kick_notify(), toutes les 10 minutes par pg_cron, réveille la fonction « notify » (seulement s'il y a
--    au moins un abonnement).

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create table if not exists private.secrets (
  name text primary key,
  value text not null
);
alter table private.secrets enable row level security;
revoke all on private.secrets from public, anon, authenticated;
insert into private.secrets (name, value)
values ('cron_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (name) do nothing;

create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  ua text,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz,
  fails int not null default 0
);
create index if not exists push_subs_user_idx on public.push_subs (user_id);
alter table public.push_subs enable row level security;
drop policy if exists "own subs: read" on public.push_subs;
create policy "own subs: read" on public.push_subs for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own subs: delete" on public.push_subs;
create policy "own subs: delete" on public.push_subs for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.push_subs from anon, authenticated;
grant select, delete on public.push_subs to authenticated;
grant all on public.push_subs to service_role;

-- un appareil peut changer de compte : l'abonnement suit le dernier compte connecté
create or replace function public.save_push_sub(p_endpoint text, p_p256dh text, p_auth text, p_ua text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 2000 or length(p_p256dh) > 200 or length(p_auth) > 100 then raise exception 'bad subscription'; end if;
  insert into public.push_subs (endpoint, user_id, p256dh, auth, ua)
  values (p_endpoint, (select auth.uid()), p_p256dh, p_auth, left(p_ua, 300))
  on conflict (endpoint) do update
    set user_id = (select auth.uid()), p256dh = excluded.p256dh, auth = excluded.auth, ua = excluded.ua, fails = 0;
end;
$$;
revoke execute on function public.save_push_sub(text, text, text, text) from public, anon;
grant execute on function public.save_push_sub(text, text, text, text) to authenticated;

create table if not exists public.notif_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('day', 'alert', 'test')),
  ref text not null,
  sent_at timestamptz not null default now(),
  result text,
  primary key (user_id, kind, ref)
);
create index if not exists notif_log_sent_idx on public.notif_log (sent_at);
alter table public.notif_log enable row level security;
revoke all on public.notif_log from anon, authenticated;
grant all on public.notif_log to service_role;

-- ───────────────────────────── clés VAPID
create or replace function public.vapid_public_key()
returns text
language sql stable security definer set search_path = '' as $$
  select value from private.secrets where name = 'vapid_public';
$$;
revoke execute on function public.vapid_public_key() from public;
grant execute on function public.vapid_public_key() to anon, authenticated;

create or replace function public.notify_vapid()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'publicKey', (select value from private.secrets where name = 'vapid_public'),
    'privateJwk', (select value from private.secrets where name = 'vapid_private'));
$$;

-- première fois seulement : si deux réveils se croisent, le premier gagne et les deux repartent avec les mêmes clés
create or replace function public.notify_set_vapid(p_public text, p_private text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.secrets (name, value) values ('vapid_public', p_public), ('vapid_private', p_private)
  on conflict (name) do nothing;
  return public.notify_vapid();
end;
$$;

create or replace function public.notify_secret_ok(p_secret text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.secrets where name = 'cron_secret' and value = p_secret);
$$;

revoke execute on function public.notify_vapid(), public.notify_set_vapid(text, text), public.notify_secret_ok(text) from public, anon, authenticated;
grant execute on function public.notify_vapid(), public.notify_set_vapid(text, text), public.notify_secret_ok(text) to service_role;

-- ───────────────────────────── réveil toutes les 10 minutes (seulement s'il y a au moins un abonnement)
create or replace function public.kick_notify()
returns void
language plpgsql security definer set search_path = '' as $$
declare v_secret text;
begin
  if not exists (select 1 from public.push_subs) then return; end if;
  select value into v_secret from private.secrets where name = 'cron_secret';
  perform net.http_post(
    url := 'https://bruthjsnwwbhqfowberc.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 5000
  );
end;
$$;
revoke execute on function public.kick_notify() from public, anon, authenticated;

select cron.unschedule('musclemap-notify') where exists (select 1 from cron.job where jobname = 'musclemap-notify');
select cron.schedule('musclemap-notify', '*/10 * * * *', $$ select public.kick_notify(); $$);

-- journal : 90 jours suffisent (les règles regardent 60 jours en arrière)
select cron.unschedule('musclemap-notify-cleanup') where exists (select 1 from cron.job where jobname = 'musclemap-notify-cleanup');
select cron.schedule('musclemap-notify-cleanup', '40 3 * * *', $$ delete from public.notif_log where sent_at < now() - interval '90 days'; $$);
