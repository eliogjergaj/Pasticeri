-- ─────────────────────────────────────────────────────────────
--  PASTICERI 7VEN — Orders (porositë)
--  Run once in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--  Customers can only CREATE an order; only admins can read/update/delete.
-- ─────────────────────────────────────────────────────────────

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  type text not null check (type in ('produkt', 'torte')),
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  phone text not null check (char_length(phone) between 6 and 25),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 30),
  pickup_date date,
  pickup_time text check (pickup_time is null or char_length(pickup_time) <= 20),
  occasion text check (occasion is null or char_length(occasion) <= 40),
  guests int check (guests is null or guests between 1 and 2000),
  notes text check (notes is null or char_length(notes) <= 1000),
  status text not null default 'e_re' check (status in ('e_re', 'ne_pune', 'gati', 'perfunduar', 'anuluar')),
  admin_note text
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);

alter table public.orders enable row level security;

-- Anyone (the website) may submit a NEW order, nothing else
drop policy if exists "orders public insert" on public.orders;
create policy "orders public insert" on public.orders
  for insert to anon, authenticated
  with check (status = 'e_re' and admin_note is null);

-- Only admins can see and manage orders
drop policy if exists "orders admin read" on public.orders;
create policy "orders admin read" on public.orders
  for select to authenticated using (public.is_admin());
drop policy if exists "orders admin update" on public.orders;
create policy "orders admin update" on public.orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "orders admin delete" on public.orders;
create policy "orders admin delete" on public.orders
  for delete to authenticated using (public.is_admin());

grant insert on public.orders to anon, authenticated;
grant select, update, delete on public.orders to authenticated;

-- Live updates in the admin panel when a new order arrives
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;

-- Make the API see the new table immediately
notify pgrst, 'reload schema';
