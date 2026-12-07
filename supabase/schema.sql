-- ─────────────────────────────────────────────────────────────
--  PASTICERI 7VEN — Supabase schema
--  Run once in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run (uses IF NOT EXISTS / ON CONFLICT).
-- ─────────────────────────────────────────────────────────────

-- 1. Admins: only users listed here can edit content ------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

drop policy if exists "admins can read own row" on public.admins;
create policy "admins can read own row" on public.admins
  for select to authenticated using (user_id = auth.uid());

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2. Shop settings (single row, id = 1) --------------------------
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  phone text,
  whatsapp text,
  street_address text,
  opening_hours jsonb not null default '[]'::jsonb, -- [{ "days": "...", "hours": "..." }]
  maps_url text,
  updated_at timestamptz not null default now()
);
alter table public.settings enable row level security;

drop policy if exists "settings public read" on public.settings;
create policy "settings public read" on public.settings for select using (true);
drop policy if exists "settings admin write" on public.settings;
create policy "settings admin write" on public.settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.settings (id) values (1) on conflict (id) do nothing;

-- 3. Products ------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default '',
  description text not null default '',
  price text,
  image_url text not null,
  image_alt text not null default '',
  sort_order int not null default 0,
  visible boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.products enable row level security;

drop policy if exists "products public read" on public.products;
create policy "products public read" on public.products
  for select using (visible or public.is_admin());
drop policy if exists "products admin write" on public.products;
create policy "products admin write" on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 4. Gallery ---------------------------------------------------------
create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  alt text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.gallery enable row level security;

drop policy if exists "gallery public read" on public.gallery;
create policy "gallery public read" on public.gallery for select using (true);
drop policy if exists "gallery admin write" on public.gallery;
create policy "gallery admin write" on public.gallery
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 4b. Table privileges --------------------------------------------------
-- Newer Supabase projects don't grant these by default. RLS policies above
-- still decide WHICH rows each role may read/write.
grant usage on schema public to anon, authenticated;
grant select on public.settings, public.products, public.gallery to anon, authenticated;
grant insert, update, delete on public.settings, public.products, public.gallery to authenticated;
grant select on public.admins to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- 5. Storage bucket for uploaded photos (public read, admin write) ----
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

drop policy if exists "images public read" on storage.objects;
create policy "images public read" on storage.objects
  for select using (bucket_id = 'images');
drop policy if exists "images admin insert" on storage.objects;
create policy "images admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'images' and public.is_admin());
drop policy if exists "images admin update" on storage.objects;
create policy "images admin update" on storage.objects
  for update to authenticated using (bucket_id = 'images' and public.is_admin());
drop policy if exists "images admin delete" on storage.objects;
create policy "images admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'images' and public.is_admin());

-- 6. Starter content (same as the current site; only inserted when empty) --
insert into public.products (name, category, description, image_url, image_alt, sort_order)
select * from (values
  ('Tortë me shtresa', 'Torta', 'Shtresa të buta pandispanje me krem, të prera bukur për çdo tryezë.', '/images/prod-torte-shtresa.jpg', 'Copa torte me shtresa krem dhe çokollate', 1),
  ('Fetë torte me fruta', 'Ëmbëlsira', 'Krem i lehtë dhe fruta të kuqe — një fetë freskie.', '/images/prod-fete-torte.jpg', 'Fetë torte me krem dhe mjedra të freskëta', 2),
  ('Tortë me makarona', 'Torta', 'Dizajn i butë në rozë me makarona dhe detaje të ëmbla.', '/images/prod-torte-makarona.jpg', 'Tortë rozë e dekoruar me makarona dhe glazurë', 3),
  ('Tortë çokollate', 'Torta', 'Për adhuruesit e çokollatës — e pasur, e butë dhe elegante.', '/images/prod-torte-cokollate.jpg', 'Tortë çokollate me glazurë që rrjedh dhe perla çokollate', 4),
  ('Tortë me biskota', 'Specialitete', 'Krem i bardhë dhe biskota çokollate në çdo kafshatë.', '/images/prod-torte-oreo.jpg', 'Tortë e vogël me krem dhe biskota çokollate e mbajtur në dorë', 5),
  ('Tarta me fruta', 'Pastiçeri', 'Brumë i shkrifët dhe fruta të freskëta — klasike e përjetshme.', '/images/prod-tarta-fruta.jpg', 'Tarta me rrjetë brumi dhe fruta të kuqe', 6)
) as v
where not exists (select 1 from public.products);

insert into public.gallery (image_url, alt, sort_order)
select * from (values
  ('/images/galeri-1.jpg', 'Tortë çokollate me krem të dekoruar', 1),
  ('/images/galeri-2.jpg', 'Biskota me copa çokollate në një shportë', 2),
  ('/images/galeri-3.jpg', 'Ëmbëlsira në gota me luleshtrydhe', 3),
  ('/images/galeri-4.jpg', 'Tarta të vogla me fruta të freskëta', 4),
  ('/images/galeri-5.jpg', 'Kroasant i pjekur me sheqer pluhur', 5),
  ('/images/galeri-6.jpg', 'Tabaka me pasta dhe kroasante', 6),
  ('/images/galeri-7.jpg', 'Kuti me pralina çokollate', 7),
  ('/images/galeri-8.jpg', 'Kekë të vegjël me krem rozë', 8)
) as v
where not exists (select 1 from public.gallery);

-- 7. Make yourself admin ------------------------------------------------
-- First create the user: Authentication → Users → "Add user" (email + password,
-- tick "Auto Confirm User"). Then run, with your email:
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'EMAIL-JUAJ@shembull.com'
--   on conflict do nothing;

-- 8. Orders: see supabase/orders.sql (run it after this file).
