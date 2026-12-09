create schema computelab_private;
revoke all on schema computelab_private from public, anon, authenticated, service_role;

create domain computelab_private.slug as text
  check (char_length(value) between 1 and 80 and value ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60 and display_name = btrim(display_name)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.experiment_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lab_id computelab_private.slug not null,
  experiment_id computelab_private.slug not null,
  started_at timestamptz not null default now(),
  last_accessed_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, lab_id, experiment_id),
  check (last_accessed_at >= started_at),
  check (completed_at is null or completed_at between started_at and last_accessed_at)
);
create index experiment_progress_recent on public.experiment_progress (user_id, last_accessed_at desc);

create table public.learning_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lab_id computelab_private.slug not null,
  experiment_id computelab_private.slug not null,
  started_at timestamptz not null,
  duration_seconds integer not null check (duration_seconds between 1 and 7200),
  created_at timestamptz not null default now()
);
create index learning_sessions_recent on public.learning_sessions (user_id, started_at desc, id);

create table public.saved_experiments (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lab_id computelab_private.slug not null,
  experiment_id computelab_private.slug not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  configuration_version smallint not null default 1 check (configuration_version > 0),
  configuration jsonb check (configuration is null or (jsonb_typeof(configuration) = 'object' and octet_length(configuration::text) <= 65536)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index saved_experiments_recent on public.saved_experiments (user_id, updated_at desc, id);

create table public.quiz_attempts (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lab_id computelab_private.slug not null,
  quiz_id computelab_private.slug not null,
  total_questions smallint not null check (total_questions between 1 and 200),
  correct_answers smallint not null check (correct_answers between 0 and total_questions),
  attempted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index quiz_attempts_recent on public.quiz_attempts (user_id, attempted_at desc, id);

do $$
declare
  table_name text;
begin
  foreach table_name in array array['profiles', 'user_preferences', 'experiment_progress',
    'learning_sessions', 'saved_experiments', 'quiz_attempts']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy read_own on public.%I for select to authenticated using ((select auth.uid()) = user_id)', table_name);
    execute format('create policy insert_own on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', table_name);
  end loop;
  foreach table_name in array array['profiles', 'user_preferences', 'experiment_progress', 'saved_experiments']
  loop
    execute format('create policy update_own on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', table_name);
  end loop;
end $$;

grant insert (user_id, display_name), update (user_id, display_name) on public.profiles to authenticated;
grant insert (user_id, theme), update (user_id, theme) on public.user_preferences to authenticated;
grant insert (user_id, lab_id, experiment_id, started_at, last_accessed_at, completed_at),
  update (user_id, lab_id, experiment_id, started_at, last_accessed_at, completed_at)
  on public.experiment_progress to authenticated;
grant insert (id, user_id, lab_id, experiment_id, started_at, duration_seconds)
  on public.learning_sessions to authenticated;
grant insert (id, user_id, lab_id, experiment_id, title, configuration_version, configuration),
  update (id, user_id, lab_id, experiment_id, title, configuration_version, configuration),
  delete on public.saved_experiments to authenticated;
grant insert (id, user_id, lab_id, quiz_id, total_questions, correct_answers, attempted_at)
  on public.quiz_attempts to authenticated;

create policy delete_own on public.saved_experiments for delete to authenticated
  using ((select auth.uid()) = user_id);

create function computelab_private.touch_updated_at() returns trigger
  language plpgsql set search_path = ''
as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

create function computelab_private.merge_progress() returns trigger
  language plpgsql set search_path = ''
as $$
begin
  if row(old.lab_id, old.experiment_id) is distinct from row(new.lab_id, new.experiment_id) then
    raise exception using errcode = '23514', message = 'An experiment progress identifier cannot change';
  end if;
  -- Retrying an older activity record must never erase newer activity or completion.
  new.started_at := least(old.started_at, new.started_at);
  new.last_accessed_at := greatest(old.last_accessed_at, new.last_accessed_at);
  new.completed_at := least(old.completed_at, new.completed_at);
  return new;
end;
$$;

revoke all on function computelab_private.touch_updated_at() from public, anon, authenticated, service_role;
revoke all on function computelab_private.merge_progress() from public, anon, authenticated, service_role;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function computelab_private.touch_updated_at();
create trigger user_preferences_updated_at before update on public.user_preferences
  for each row execute function computelab_private.touch_updated_at();
create trigger saved_experiments_updated_at before update on public.saved_experiments
  for each row execute function computelab_private.touch_updated_at();
create trigger experiment_progress_merge before update on public.experiment_progress
  for each row execute function computelab_private.merge_progress();
