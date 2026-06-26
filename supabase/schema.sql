create extension if not exists pgcrypto;

create table if not exists public.words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  word text not null,
  language text not null,
  pronunciation_hint text,
  zh_meaning text not null,
  es_meaning text,
  en_meaning text,
  example text,
  example_zh text,
  notes text,
  theme text,
  study_day text,
  tags text[] default '{}',
  status text not null check (status in ('new', 'learning', 'review')),
  plan_date date,
  due_date date,
  repetitions integer not null default 0,
  interval_days integer not null default 0,
  ease_factor numeric not null default 2.5,
  lapses integer not null default 0,
  first_learned_at date,
  last_reviewed_at date,
  is_favorite boolean not null default false,
  last_rating text check (last_rating in ('known', 'fuzzy', 'unknown')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists words_user_language_word_unique
  on public.words(user_id, language, word);

alter table public.words enable row level security;

drop policy if exists "Users can read own words" on public.words;
create policy "Users can read own words"
  on public.words for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own words" on public.words;
create policy "Users can insert own words"
  on public.words for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own words" on public.words;
create policy "Users can update own words"
  on public.words for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own words" on public.words;
create policy "Users can delete own words"
  on public.words for delete
  using (auth.uid() = user_id);

create table if not exists public.review_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  word_id uuid not null references public.words(id) on delete cascade,
  rating text not null check (rating in ('known', 'fuzzy', 'unknown')),
  date date not null,
  created_at timestamptz not null default now()
);

alter table public.review_logs enable row level security;

drop policy if exists "Users can read own review logs" on public.review_logs;
create policy "Users can read own review logs"
  on public.review_logs for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own review logs" on public.review_logs;
create policy "Users can insert own review logs"
  on public.review_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own review logs" on public.review_logs;
create policy "Users can update own review logs"
  on public.review_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own review logs" on public.review_logs;
create policy "Users can delete own review logs"
  on public.review_logs for delete
  using (auth.uid() = user_id);
