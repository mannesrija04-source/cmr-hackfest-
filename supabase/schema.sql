-- AgriSmart 360 Supabase Database Schema (Aligned with Verified Live Tables)

create extension if not exists pgcrypto;

-- 1. Farmer Profiles (one row per authenticated user)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Farmer',
  phone text default '',
  email text not null,
  farm_name text default 'My Smart Greenhouse',
  location text default '',
  greenhouse_size text default '500 sq.m',
  language text not null default 'en',
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can upsert own profile" on public.profiles;
create policy "Users can upsert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. User-Specific Greenhouse & Crop Climate Settings
create table if not exists public.greenhouse_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  crop_name text not null default 'tomato',
  min_temperature numeric(5,2) not null default 20,
  max_temperature numeric(5,2) not null default 29,
  automation_enabled boolean not null default true,
  min_humidity numeric(5,2) not null default 55,
  max_humidity numeric(5,2) not null default 75
);

alter table public.greenhouse_settings enable row level security;

drop policy if exists "Users can view own greenhouse settings" on public.greenhouse_settings;
create policy "Users can view own greenhouse settings"
  on public.greenhouse_settings for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own greenhouse settings" on public.greenhouse_settings;
create policy "Users can insert own greenhouse settings"
  on public.greenhouse_settings for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own greenhouse settings" on public.greenhouse_settings;
create policy "Users can update own greenhouse settings"
  on public.greenhouse_settings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own greenhouse settings" on public.greenhouse_settings;
create policy "Users can delete own greenhouse settings"
  on public.greenhouse_settings for delete
  using (auth.uid() = user_id);

-- 3. User-Specific Greenhouse Sensor Readings & Historical Logs
create table if not exists public.greenhouse_readings (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  temperature_c numeric(5,2) not null,
  humidity_pct numeric(5,2) not null,
  light_lux numeric not null,
  soil_moisture_pct numeric(5,2) not null,
  recorded_at timestamptz not null default now()
);

create index if not exists idx_greenhouse_readings_user_time
  on public.greenhouse_readings (user_id, recorded_at desc);

alter table public.greenhouse_readings enable row level security;

drop policy if exists "Users can view own greenhouse readings" on public.greenhouse_readings;
create policy "Users can view own greenhouse readings"
  on public.greenhouse_readings for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own greenhouse readings" on public.greenhouse_readings;
create policy "Users can insert own greenhouse readings"
  on public.greenhouse_readings for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own greenhouse readings" on public.greenhouse_readings;
create policy "Users can delete own greenhouse readings"
  on public.greenhouse_readings for delete
  using (auth.uid() = user_id);

-- 4. Automatic Profile & Default Greenhouse Settings Creation on Signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  first_name text;
begin
  first_name := split_part(coalesce(new.raw_user_meta_data->>'full_name', 'Farmer'), ' ', 1);

  insert into public.profiles (id, full_name, phone, email, farm_name, language)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Farmer'),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.email, ''),
    first_name || '''s Greenhouse',
    coalesce(new.raw_user_meta_data->>'language', 'en')
  )
  on conflict (id) do nothing;

  insert into public.greenhouse_settings (
    user_id,
    crop_name,
    min_temperature,
    max_temperature,
    automation_enabled,
    min_humidity,
    max_humidity
  )
  values (new.id, 'tomato', 20, 29, true, 55, 75)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
