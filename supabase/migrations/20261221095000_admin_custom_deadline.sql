-- CampusCare: Custom deadline from admin to user reports.
-- Run in Supabase Dashboard -> SQL Editor if not applied via CLI.

alter table public.reports
  add column if not exists deadline_at timestamptz,
  add column if not exists deadline_note text;

notify pgrst, 'reload schema';
