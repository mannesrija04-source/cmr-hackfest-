-- AgriSmart 360 Supabase Database Schema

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
  using (auth.uid() = id);

create table if not exists public.sensor_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  crop_id text not null default 'tomato',
  temperature numeric(5,2) not null,
  humidity numeric(5,2) not null,
  light_lux integer not null,
  soil_moisture numeric(5,2) not null,
  fan_minutes integer not null default 0,
  pump_minutes integer not null default 0,
  recorded_at timestamptz not null default now()
);

alter table public.sensor_history enable row level security;

drop policy if exists "Users can view own sensor history" on public.sensor_history;
create policy "Users can view own sensor history"
  on public.sensor_history for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own sensor history" on public.sensor_history;
create policy "Users can insert own sensor history"
  on public.sensor_history for insert
  with check (auth.uid() = user_id);
