-- CampusCare: Izinkan pemilik laporan mengatur/memperbarui deadline laporan sendiri
-- tanpa mengizinkan perubahan status atau kolom lain (tetap dijaga trigger).
-- Jalankan di Supabase Dashboard -> SQL Editor.

drop policy if exists "reports_update_own_deadline" on public.reports;
create policy "reports_update_own_deadline" on public.reports
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.enforce_reports_owner_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_admin boolean := coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
begin
  if not is_admin then
    if new.user_id is distinct from old.user_id
      or new.title is distinct from old.title
      or new.location is distinct from old.location
      or new.description is distinct from old.description
      or new.latitude is distinct from old.latitude
      or new.longitude is distinct from old.longitude
      or new.status is distinct from old.status
      or new.created_at is distinct from old.created_at
    then
      raise exception 'Hanya admin yang dapat mengubah status atau detail inti laporan.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_reports_owner_update on public.reports;
create trigger trg_enforce_reports_owner_update
  before update on public.reports
  for each row
  execute function public.enforce_reports_owner_update();

notify pgrst, 'reload schema';
