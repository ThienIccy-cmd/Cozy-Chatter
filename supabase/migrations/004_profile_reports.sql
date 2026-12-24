create table public.profile_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now(),
  constraint profile_report_distinct check (reporter_id <> reported_id)
);

alter table public.profile_reports enable row level security;

create policy "profile reports create" on public.profile_reports
  for insert to authenticated
  with check (reporter_id = auth.uid());
