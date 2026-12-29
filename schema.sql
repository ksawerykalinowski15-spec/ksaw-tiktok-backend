create table if not exists public.ranking_events (
  event_id text primary key,
  user_id text not null,
  nickname text not null,
  kind text not null check (kind in ('tap', 'coin')),
  amount bigint not null check (amount > 0),
  month text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  created_at timestamptz not null default now()
);

create index if not exists ranking_events_month_kind_idx
  on public.ranking_events (month, kind);

alter table public.ranking_events enable row level security;

-- No public policies: all reads/writes go through the private backend service key.
