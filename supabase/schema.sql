-- The Checked Brief: tables, the timer and the call that starts a run.
-- Replace YOUR_PROJECT with your own Supabase project address before you run this.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create schema if not exists brief;

-- One row per brief. canon is the exact text behind the fingerprint in hash.
create table if not exists brief.briefs (
  no         integer primary key,
  kind       text not null,
  run_at     timestamptz not null,
  doc        jsonb not null,
  canon      text not null,
  hash       text not null unique,
  prev_hash  text,
  pack       jsonb not null,
  prev_pack  jsonb,
  readings   jsonb,
  hist       jsonb
);

-- Daily closes, used to rank each move against its own past.
create table if not exists brief.history (
  series text not null,
  day    date not null,
  v      double precision not null,
  primary key (series, day)
);

create table if not exists brief.settings (k text primary key, v text not null);

-- Nothing here is open to visitors. Only the function reads and writes these tables.
alter table brief.briefs   enable row level security;
alter table brief.history  enable row level security;
alter table brief.settings enable row level security;

-- A private key, made here and never shown, so that only the timer can start a run.
insert into brief.settings (k, v)
values ('run_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (k) do nothing;

create or replace function brief.go(kind text) returns bigint
language sql security definer set search_path to '' as $$
  select net.http_post(
    url := 'https://YOUR_PROJECT.supabase.co/functions/v1/brief?route=run&kind=' || kind,
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-run-key', (select v from brief.settings where k = 'run_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000)
$$;
revoke all on function brief.go(text) from public;

-- Every 12 hours, at 00:00 and 12:00 UTC. Only the 12:00 run saves the day's price, so the
-- ranking keeps comparing whole days. To stop them:
-- select cron.unschedule('market-brief-daily'); select cron.unschedule('market-brief-midnight');
select cron.schedule('market-brief-daily', '0 12 * * *', $$select brief.go('daily')$$);
select cron.schedule('market-brief-midnight', '0 0 * * *', $$select brief.go('extra')$$);
