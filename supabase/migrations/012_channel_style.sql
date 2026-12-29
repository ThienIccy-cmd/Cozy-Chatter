-- A custom emoji and colour for each channel
alter table public.channels add column if not exists icon text check (char_length(icon) <= 8);
alter table public.channels add column if not exists color text check (color ~ '^#[0-9a-f]{6}$');
notify pgrst, 'reload schema';
