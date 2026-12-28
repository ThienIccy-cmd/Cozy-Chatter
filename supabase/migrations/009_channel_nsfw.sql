-- Sensitive-content warning flag (a warning screen in the app, not an age check)
alter table public.channels add column if not exists is_nsfw boolean not null default false;
