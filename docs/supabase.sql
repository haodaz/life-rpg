-- Life RPG save table: one row per key (players, roster, turn mirror, webhook event ids).
-- Only the server touches it, with the secret key. RLS on and no policies = nobody else can read it.
create table if not exists public.kv (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.kv enable row level security;
revoke all on public.kv from anon, authenticated;
grant select, insert, update, delete on public.kv to service_role;
