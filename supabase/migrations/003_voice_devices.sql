alter table public.preferences
  add column if not exists mic_device text not null default '',
  add column if not exists output_device text not null default '';
