-- CENTRO identity foundation. Apply in the Supabase SQL editor before enabling registration.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  centro_id text not null unique,
  display_name text not null default '',
  username text unique,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_centro_id_format check (centro_id ~ '^CTR-[A-F0-9]{8}$')
);

alter table public.profiles enable row level security;

create policy "Profiles are readable by authenticated users"
  on public.profiles for select to authenticated using (true);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

create or replace function public.create_centro_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare new_centro_id text;
begin
  loop
    new_centro_id := 'CTR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.profiles where centro_id = new_centro_id);
  end loop;
  insert into public.profiles (id, centro_id, display_name)
  values (new.id, new_centro_id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_centro on auth.users;
create trigger on_auth_user_created_centro after insert on auth.users
for each row execute procedure public.create_centro_profile();

create or replace function public.set_profile_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute procedure public.set_profile_updated_at();

-- No public CENTRO-ID-to-email lookup is exposed. A protected, rate-limited
-- server-side resolver is required before CENTRO ID password sign-in is enabled.
