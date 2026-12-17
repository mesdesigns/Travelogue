-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- One row per person holds their whole Travelogue data. Row-level security means a signed-in person can only
-- ever read or write their own row, which is what makes the public anon key safe to ship in the web app.
create table if not exists public.travelogue_data (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb       not null,
  rev        integer     not null default 1, -- compare-and-swap counter: stops two devices overwriting each other
  updated_at timestamptz not null default now()
);

alter table public.travelogue_data enable row level security;

create policy "read own data"   on public.travelogue_data for select to authenticated using (auth.uid() = user_id);
create policy "insert own data" on public.travelogue_data for insert to authenticated with check (auth.uid() = user_id);
create policy "update own data" on public.travelogue_data for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own data" on public.travelogue_data for delete to authenticated using (auth.uid() = user_id);
