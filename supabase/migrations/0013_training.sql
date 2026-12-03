-- T-50: training schema (Release v0.2). exercises = public catalogue (rows added by T-52).

create table public.exercises (
  id text primary key check (id ~ '^[a-z0-9_]+$'),
  name text not null,
  primary_muscles text[] not null check (cardinality(primary_muscles) between 1 and 3 and primary_muscles <@ array['chest','back','shoulders','biceps','triceps','quads','hamstrings','glutes','calves','core']::text[]),
  secondary_muscles text[] not null default '{}' check (secondary_muscles <@ array['chest','back','shoulders','biceps','triceps','quads','hamstrings','glutes','calves','core']::text[]),
  equipment text not null check (equipment in ('barbell','dumbbell','machine','cable','bodyweight','band')),
  kind text not null check (kind in ('compound','isolation','bodyweight')),
  harder_id text references public.exercises,
  easier_id text references public.exercises,
  description text not null,
  cues text[] not null default '{}',
  source text not null default 'own' check (source in ('own','free_exercise_db')),
  created_at timestamptz not null default now()
);
alter table public.exercises enable row level security;
create policy exercises_select on public.exercises for select to authenticated using (true);
-- read-only catalogue: drop the default write grants (RLS does not cover TRUNCATE)
revoke insert, update, delete, truncate, references, trigger on public.exercises from anon, authenticated;
revoke select on public.exercises from anon;

create table public.parq_responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  answers boolean[] not null check (cardinality(answers) = 7),
  any_yes boolean generated always as (true = any(answers)) stored,
  doctor_cleared boolean not null default false,
  version text not null default '2026-12-v1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index parq_responses_user_uq on public.parq_responses(user_id) where deleted_at is null;

create table public.training_programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  template_id text not null check (template_id in ('full_body_3','upper_lower_4','ppl_6','home_3')),
  start_date date not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);
create unique index training_programs_active_uq on public.training_programs(user_id) where deleted_at is null and active;

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  program_id uuid not null,
  date date not null,
  day_key text not null check (day_key ~ '^[a-z0-9_]+$'),
  deload boolean not null default false,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  -- composite FK: a session can only point at the same user's program (RLS does not check FKs)
  foreign key (program_id, user_id) references public.training_programs (id, user_id) on delete cascade
);
create index workout_sessions_user_date_idx on public.workout_sessions(user_id, date);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  session_id uuid not null,
  exercise_id text not null references public.exercises,
  set_index smallint not null check (set_index between 1 and 20),
  kg numeric(5,2) not null default 0 check (kg between 0 and 500),
  reps smallint not null check (reps between 0 and 100),
  warmup boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (session_id, user_id) references public.workout_sessions (id, user_id) on delete cascade
);
create unique index workout_sets_session_ex_idx on public.workout_sets(session_id, exercise_id, set_index) where deleted_at is null;

create table public.training_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  exercise_id text references public.exercises,
  kind text not null check (kind in ('load_up','harder_variant','add_set','deload')),
  from_kg numeric(5,2),
  to_kg numeric(5,2),
  to_exercise_id text references public.exercises,
  week_start date not null,
  status text not null default 'pending' check (status in ('pending','accepted','dismissed')),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index training_suggestions_uq on public.training_suggestions(user_id, kind, coalesce(exercise_id, ''), week_start) where deleted_at is null;

alter table public.parq_responses enable row level security;
create policy parq_responses_select on public.parq_responses for select to authenticated using (user_id = auth.uid());
create policy parq_responses_insert on public.parq_responses for insert to authenticated with check (user_id = auth.uid());
create policy parq_responses_update on public.parq_responses for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy parq_responses_delete on public.parq_responses for delete to authenticated using (user_id = auth.uid());
create trigger parq_responses_updated_at before update on public.parq_responses
  for each row execute function public.set_updated_at();

alter table public.training_programs enable row level security;
create policy training_programs_select on public.training_programs for select to authenticated using (user_id = auth.uid());
create policy training_programs_insert on public.training_programs for insert to authenticated with check (user_id = auth.uid());
create policy training_programs_update on public.training_programs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy training_programs_delete on public.training_programs for delete to authenticated using (user_id = auth.uid());
create trigger training_programs_updated_at before update on public.training_programs
  for each row execute function public.set_updated_at();

alter table public.workout_sessions enable row level security;
create policy workout_sessions_select on public.workout_sessions for select to authenticated using (user_id = auth.uid());
create policy workout_sessions_insert on public.workout_sessions for insert to authenticated with check (user_id = auth.uid());
create policy workout_sessions_update on public.workout_sessions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy workout_sessions_delete on public.workout_sessions for delete to authenticated using (user_id = auth.uid());
create trigger workout_sessions_updated_at before update on public.workout_sessions
  for each row execute function public.set_updated_at();

alter table public.workout_sets enable row level security;
create policy workout_sets_select on public.workout_sets for select to authenticated using (user_id = auth.uid());
create policy workout_sets_insert on public.workout_sets for insert to authenticated with check (user_id = auth.uid());
create policy workout_sets_update on public.workout_sets for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy workout_sets_delete on public.workout_sets for delete to authenticated using (user_id = auth.uid());
create trigger workout_sets_updated_at before update on public.workout_sets
  for each row execute function public.set_updated_at();

alter table public.training_suggestions enable row level security;
create policy training_suggestions_select on public.training_suggestions for select to authenticated using (user_id = auth.uid());
create policy training_suggestions_insert on public.training_suggestions for insert to authenticated with check (user_id = auth.uid());
create policy training_suggestions_update on public.training_suggestions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy training_suggestions_delete on public.training_suggestions for delete to authenticated using (user_id = auth.uid());
create trigger training_suggestions_updated_at before update on public.training_suggestions
  for each row execute function public.set_updated_at();

