-- ============================================================================
-- AgriSmart 360 — Complete Non-Destructive Supabase Migration
-- Aligns public.greenhouse_settings and public.greenhouse_readings with
-- greenhouseDbService.ts, historyService.ts, and authService.ts.
--
-- Guarantees:
-- - Does NOT drop or recreate any tables
-- - Preserves all existing rows and relationships
-- - Keeps Row Level Security (RLS) enabled at all times
-- ============================================================================

begin;

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. public.greenhouse_settings
-- ============================================================================

-- 1a. Rename mismatched columns if present (preserves existing data)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_settings' and column_name = 'crop_name'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_settings' and column_name = 'active_crop'
  ) then
    alter table public.greenhouse_settings rename column crop_name to active_crop;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_settings' and column_name = 'min_temperature'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_settings' and column_name = 'min_temp'
  ) then
    alter table public.greenhouse_settings rename column min_temperature to min_temp;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_settings' and column_name = 'max_temperature'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_settings' and column_name = 'max_temp'
  ) then
    alter table public.greenhouse_settings rename column max_temperature to max_temp;
  end if;
end $$;

-- 1b. Add all missing columns expected by greenhouseDbService.ts
alter table public.greenhouse_settings
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists active_crop text not null default 'tomato',
  add column if not exists mode text not null default 'auto',
  add column if not exists min_temp numeric(5,2) not null default 20,
  add column if not exists max_temp numeric(5,2) not null default 29,
  add column if not exists min_humidity numeric(5,2) not null default 55,
  add column if not exists max_humidity numeric(5,2) not null default 75,
  add column if not exists light_target integer not null default 18000,
  add column if not exists soil_target integer not null default 65,
  add column if not exists pump_max_runtime_sec integer not null default 45,
  add column if not exists emergency_stop boolean not null default false,
  add column if not exists crop_recipes jsonb not null default '[]'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

-- 1c. Backfill id for existing rows and align column data types/defaults
update public.greenhouse_settings
set id = gen_random_uuid()
where id is null;

alter table public.greenhouse_settings
  alter column id set default gen_random_uuid(),
  alter column id set not null,
  alter column active_crop set default 'tomato',
  alter column mode set default 'auto',
  alter column min_temp type numeric(5,2) using min_temp::numeric(5,2),
  alter column min_temp set default 20,
  alter column max_temp type numeric(5,2) using max_temp::numeric(5,2),
  alter column max_temp set default 29,
  alter column min_humidity type numeric(5,2) using min_humidity::numeric(5,2),
  alter column min_humidity set default 55,
  alter column max_humidity type numeric(5,2) using max_humidity::numeric(5,2),
  alter column max_humidity set default 75,
  alter column light_target type integer using round(light_target)::integer,
  alter column light_target set default 18000,
  alter column soil_target type integer using round(soil_target)::integer,
  alter column soil_target set default 65,
  alter column pump_max_runtime_sec type integer using round(pump_max_runtime_sec)::integer,
  alter column pump_max_runtime_sec set default 45,
  alter column emergency_stop set default false,
  alter column crop_recipes set default '[]'::jsonb,
  alter column updated_at set default now();

-- 1d. Ensure PK, CHECK, UNIQUE(user_id) for upsert onConflict:'user_id', and FK to auth.users(id)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.greenhouse_settings'::regclass and contype = 'p'
  ) then
    alter table public.greenhouse_settings
      add constraint greenhouse_settings_pkey primary key (id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.greenhouse_settings'::regclass
      and conname = 'greenhouse_settings_mode_check'
  ) then
    alter table public.greenhouse_settings
      add constraint greenhouse_settings_mode_check check (mode in ('auto', 'manual'));
  end if;

  if not exists (
    select 1 from pg_index i
    join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
    where i.indrelid = 'public.greenhouse_settings'::regclass
      and i.indisunique
      and a.attname = 'user_id'
      and array_length(i.indkey, 1) = 1
  ) then
    alter table public.greenhouse_settings
      add constraint greenhouse_settings_user_id_key unique (user_id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.greenhouse_settings'::regclass
      and contype = 'f'
      and confrelid = 'auth.users'::regclass
  ) then
    alter table public.greenhouse_settings
      add constraint greenhouse_settings_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;

  if not exists (
    select 1 from public.greenhouse_settings where user_id is null
  ) then
    alter table public.greenhouse_settings alter column user_id set not null;
  end if;
end $$;

-- 1e. RLS & grants for public.greenhouse_settings
alter table public.greenhouse_settings enable row level security;

grant select, insert, update, delete on public.greenhouse_settings to authenticated;

drop policy if exists "Users can view own greenhouse settings" on public.greenhouse_settings;
create policy "Users can view own greenhouse settings"
  on public.greenhouse_settings for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own greenhouse settings" on public.greenhouse_settings;
create policy "Users can insert own greenhouse settings"
  on public.greenhouse_settings for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own greenhouse settings" on public.greenhouse_settings;
create policy "Users can update own greenhouse settings"
  on public.greenhouse_settings for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own greenhouse settings" on public.greenhouse_settings;
create policy "Users can delete own greenhouse settings"
  on public.greenhouse_settings for delete
  to authenticated
  using (auth.uid() = user_id);


-- ============================================================================
-- 2. public.greenhouse_readings
-- ============================================================================

-- 2a. Rename mismatched columns if present (preserves existing sensor history)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_readings' and column_name = 'temperature_c'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_readings' and column_name = 'temperature'
  ) then
    alter table public.greenhouse_readings rename column temperature_c to temperature;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_readings' and column_name = 'humidity_pct'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_readings' and column_name = 'humidity'
  ) then
    alter table public.greenhouse_readings rename column humidity_pct to humidity;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_readings' and column_name = 'light_lux'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_readings' and column_name = 'light_intensity'
  ) then
    alter table public.greenhouse_readings rename column light_lux to light_intensity;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_readings' and column_name = 'soil_moisture_pct'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'greenhouse_readings' and column_name = 'soil_moisture'
  ) then
    alter table public.greenhouse_readings rename column soil_moisture_pct to soil_moisture;
  end if;
end $$;

-- 2b. Add all missing columns expected by greenhouseDbService.ts & historyService.ts
alter table public.greenhouse_readings
  add column if not exists crop_id text not null default 'tomato',
  add column if not exists temperature numeric(5,2),
  add column if not exists humidity numeric(5,2),
  add column if not exists light_intensity integer,
  add column if not exists soil_moisture numeric(5,2),
  add column if not exists fan_on boolean not null default false,
  add column if not exists pump_on boolean not null default false,
  add column if not exists grow_light_on boolean not null default false,
  add column if not exists fan_minutes integer not null default 0,
  add column if not exists pump_minutes integer not null default 0,
  add column if not exists recorded_at timestamptz not null default now();

-- 2c. Align column data types & defaults
alter table public.greenhouse_readings
  alter column crop_id set default 'tomato',
  alter column temperature type numeric(5,2) using temperature::numeric(5,2),
  alter column humidity type numeric(5,2) using humidity::numeric(5,2),
  alter column light_intensity type integer using round(light_intensity)::integer,
  alter column soil_moisture type numeric(5,2) using soil_moisture::numeric(5,2),
  alter column fan_on set default false,
  alter column pump_on set default false,
  alter column grow_light_on set default false,
  alter column fan_minutes set default 0,
  alter column pump_minutes set default 0,
  alter column recorded_at set default now();

-- 2d. Ensure FK to auth.users(id), NOT NULL on user_id, and time-series index
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.greenhouse_readings'::regclass
      and contype = 'f'
      and confrelid = 'auth.users'::regclass
  ) then
    alter table public.greenhouse_readings
      add constraint greenhouse_readings_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;

  if not exists (
    select 1 from public.greenhouse_readings where user_id is null
  ) then
    alter table public.greenhouse_readings alter column user_id set not null;
  end if;
end $$;

create index if not exists idx_greenhouse_readings_user_time
  on public.greenhouse_readings (user_id, recorded_at desc);

-- 2e. RLS & grants for public.greenhouse_readings
alter table public.greenhouse_readings enable row level security;

grant select, insert, delete on public.greenhouse_readings to authenticated;
grant usage, select on all sequences in schema public to authenticated;

drop policy if exists "Users can view own greenhouse readings" on public.greenhouse_readings;
create policy "Users can view own greenhouse readings"
  on public.greenhouse_readings for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own greenhouse readings" on public.greenhouse_readings;
create policy "Users can insert own greenhouse readings"
  on public.greenhouse_readings for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own greenhouse readings" on public.greenhouse_readings;
create policy "Users can delete own greenhouse readings"
  on public.greenhouse_readings for delete
  to authenticated
  using (auth.uid() = user_id);


-- ============================================================================
-- 3. Automatic Signup Trigger (profiles + greenhouse_settings)
-- ============================================================================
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

  insert into public.greenhouse_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ============================================================================
-- 4. Supabase Realtime Publication for Live Readings
-- ============================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'greenhouse_readings'
     ) then
    alter publication supabase_realtime add table public.greenhouse_readings;
  end if;
end $$;

commit;
