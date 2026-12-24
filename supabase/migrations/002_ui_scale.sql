alter table public.preferences
  add column if not exists ui_scale integer not null default 100;
