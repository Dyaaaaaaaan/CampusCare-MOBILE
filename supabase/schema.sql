-- ============================================================
-- CampusCare - Database, Authentication & Device Access
-- Jalankan di Supabase Dashboard -> SQL Editor -> New query -> Run
-- Aman dijalankan berulang kali.
-- ============================================================

-- 1. Tabel laporan fasilitas kampus
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
                references auth.users (id) on delete cascade,
  title       text not null,
  location    text not null,
  description text not null,
  latitude    double precision,
  longitude   double precision,
  status        text not null default 'Menunggu'
                  check (status in ('Menunggu', 'Diproses', 'Selesai')),
  deadline_at   timestamptz,
  deadline_note text,
  created_at    timestamptz not null default timezone('utc', now())
);

-- Tambahkan kolom untuk tabel yang dibuat sebelum Modul 5.
alter table public.reports
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists deadline_at timestamptz,
  add column if not exists deadline_note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.reports'::regclass
      and conname = 'reports_latitude_range'
  ) then
    alter table public.reports
      add constraint reports_latitude_range
      check (latitude is null or latitude between -90 and 90);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.reports'::regclass
      and conname = 'reports_longitude_range'
  ) then
    alter table public.reports
      add constraint reports_longitude_range
      check (longitude is null or longitude between -180 and 180);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.reports'::regclass
      and conname = 'reports_coordinates_pair'
  ) then
    alter table public.reports
      add constraint reports_coordinates_pair
      check ((latitude is null) = (longitude is null));
  end if;
end;
$$;

-- 2. Aktifkan Row Level Security
alter table public.reports enable row level security;

-- 3. Policy: setiap user hanya boleh mengakses baris miliknya sendiri
drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "reports_select_admin" on public.reports;
create policy "reports_select_admin" on public.reports
  for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own" on public.reports
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "reports_update_own" on public.reports;
drop policy if exists "reports_update_admin" on public.reports;
create policy "reports_update_admin" on public.reports
  for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "reports_delete_own" on public.reports;
create policy "reports_delete_own" on public.reports
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Index untuk query "terbaru dulu"
create index if not exists reports_user_created_idx
  on public.reports (user_id, created_at desc);

-- Aktifkan perubahan status untuk subscriber mobile yang diizinkan RLS.
do $$
begin
  if not exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    execute 'create publication supabase_realtime';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'reports'
  ) then
    execute 'alter publication supabase_realtime add table public.reports';
  end if;
end;
$$;
