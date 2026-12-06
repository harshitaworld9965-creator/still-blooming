-- Run once in Supabase → SQL Editor
create table if not exists public.still_blooming (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.still_blooming enable row level security;

-- Each person can only ever see and change their own row.
create policy "own data" on public.still_blooming
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
