-- ============================================
-- RUNCOACH AI — Database Schema
-- Run this in Supabase SQL Editor
-- ============================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ─── USERS PROFILE ───
-- Extends Supabase Auth with running-specific data
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  name text not null,
  email text not null,
  age integer,
  weight numeric(5,1),
  height numeric(5,1),
  gender text check (gender in ('Uomo','Donna','Altro')),
  level text check (level in ('Principiante','Intermedio','Avanzato')),
  goal text,
  days_per_week integer default 3 check (days_per_week between 1 and 7),
  km_per_week numeric(6,1),
  injuries text,
  medical_notes text,
  shoes_brand text,
  shoes_model text,
  strava_connected boolean default false,
  garmin_connected boolean default false,
  disclaimer_accepted boolean default false not null,
  disclaimer_accepted_at timestamptz,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- ─── WORKOUTS ───
create table public.workouts (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  date date not null,
  type text not null,
  distance numeric(6,2),
  duration integer, -- minutes
  avg_pace text, -- e.g. "5:30"
  heart_rate integer,
  rpe integer check (rpe between 1 and 10),
  notes text,
  source text default 'manual', -- 'manual', 'strava', 'garmin'
  external_id text, -- ID from Strava/Garmin
  created_at timestamptz default now() not null
);

-- ─── TRAINING PLANS ───
create table public.training_plans (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  week_title text,
  plan_data jsonb not null, -- full AI-generated plan
  generated_at timestamptz default now() not null,
  is_active boolean default true
);

-- ─── CHAT HISTORY ───
create table public.chat_messages (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz default now() not null
);

-- ─── NEWS ───
create table public.news (
  id uuid default uuid_generate_v4() primary key,
  title text not null,
  summary text,
  category text not null, -- GARA, GEAR, SCIENZA, etc.
  source_name text not null,
  source_url text,
  image_url text,
  published_at timestamptz,
  relevance_score numeric(3,2) default 0.5,
  is_hot boolean default false,
  created_at timestamptz default now() not null
);

-- ─── ROW LEVEL SECURITY ───
alter table public.profiles enable row level security;
alter table public.workouts enable row level security;
alter table public.training_plans enable row level security;
alter table public.chat_messages enable row level security;
alter table public.news enable row level security;

-- Profiles: users can read/update only their own
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

-- Workouts: users can CRUD only their own
create policy "Users can view own workouts" on public.workouts
  for select using (auth.uid() = user_id);
create policy "Users can insert own workouts" on public.workouts
  for insert with check (auth.uid() = user_id);
create policy "Users can update own workouts" on public.workouts
  for update using (auth.uid() = user_id);
create policy "Users can delete own workouts" on public.workouts
  for delete using (auth.uid() = user_id);

-- Training plans: users can CRUD only their own
create policy "Users can view own plans" on public.training_plans
  for select using (auth.uid() = user_id);
create policy "Users can insert own plans" on public.training_plans
  for insert with check (auth.uid() = user_id);
create policy "Users can update own plans" on public.training_plans
  for update using (auth.uid() = user_id);

-- Chat: users can CRUD only their own
create policy "Users can view own chat" on public.chat_messages
  for select using (auth.uid() = user_id);
create policy "Users can insert own chat" on public.chat_messages
  for insert with check (auth.uid() = user_id);

-- News: everyone can read
create policy "Anyone can view news" on public.news
  for select using (true);
-- Only service role can insert news (via cron/API)
create policy "Service can insert news" on public.news
  for insert with check (true);

-- ─── INDEXES ───
create index idx_workouts_user_date on public.workouts(user_id, date desc);
create index idx_chat_user_created on public.chat_messages(user_id, created_at desc);
create index idx_plans_user_active on public.training_plans(user_id, is_active);
create index idx_news_category on public.news(category, created_at desc);

-- ─── AUTO-UPDATE updated_at ───
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger set_updated_at
  before update on public.profiles
  for each row execute procedure public.handle_updated_at();

-- ─── AUTO-CREATE PROFILE ON SIGNUP ───
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', ''),
    new.email
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
