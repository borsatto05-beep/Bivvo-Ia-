-- Bivvo 11.86: executar após supabase-push.sql. Não altera dados financeiros.
create table if not exists public.push_deliveries (
  id text primary key check (id ~ '^[a-f0-9]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  state text not null check (state in ('pending','sent')),
  claimed_at timestamptz not null default now()
);
create index if not exists push_deliveries_age_idx on public.push_deliveries(claimed_at);
create index if not exists push_deliveries_user_idx on public.push_deliveries(user_id);
alter table public.push_deliveries enable row level security;
alter table public.push_deliveries force row level security;
-- Só o servidor envia/reserva avisos. Clientes não podem falsificar histórico.
revoke all on public.push_deliveries from public, anon, authenticated;
grant select,insert,update,delete on public.push_deliveries to service_role;
