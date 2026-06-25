-- Phase 3: transactional user state sync and non-recursive circle/accountability RLS helpers.

alter table public.user_state
  add column if not exists revision int not null default 0;

create or replace function public.noor_week_start(p_date date default (timezone('utc', now())::date))
returns date
language sql
stable
set search_path = public
as $$
  select (p_date - ((extract(isodow from p_date)::int - 1) * interval '1 day'))::date;
$$;

create or replace function public.noor_calculate_weekly_score(p_state jsonb, p_week_start date)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  safe_state jsonb := coalesce(p_state, '{}'::jsonb);
  week_record jsonb := coalesce(safe_state #> array['weeklyRecords', p_week_start::text], '{}'::jsonb);
  logs_count int := 0;
  prayer_count int := 0;
  has_family boolean := false;
  has_fitness boolean := false;
  goals_count int := 0;
  completed_goals_count int := 0;
  faith_score int := 0;
  family_score int := 0;
  career_score int := 0;
  fitness_score int := 0;
  total_score int := 0;
begin
  with week_dates as (
    select to_char(p_week_start + days.offset_day, 'YYYY-MM-DD') as date_key
    from generate_series(0, 6) as days(offset_day)
  ),
  week_logs as (
    select safe_state -> 'dailyLogs' -> date_key as log_value
    from week_dates
    where coalesce(safe_state -> 'dailyLogs', '{}'::jsonb) ? date_key
  ),
  scored_logs as (
    select
      log_value,
      coalesce((
        select count(*)::int
        from jsonb_each(coalesce(log_value -> 'prayers', '{}'::jsonb)) as prayer(key, value)
        where prayer.value = 'true'::jsonb
      ), 0) as true_prayers,
      case
        when jsonb_typeof(log_value -> 'familyEntries') = 'array'
          then jsonb_array_length(log_value -> 'familyEntries') > 0
        else false
      end as has_family_entry,
      case
        when jsonb_typeof(log_value -> 'fitnessEntries') = 'array'
          then jsonb_array_length(log_value -> 'fitnessEntries') > 0
        else false
      end as has_fitness_entry
    from week_logs
    where log_value is not null
  )
  select
    count(*)::int,
    coalesce(sum(true_prayers), 0)::int,
    coalesce(bool_or(has_family_entry), false),
    coalesce(bool_or(has_fitness_entry), false)
  into logs_count, prayer_count, has_family, has_fitness
  from scored_logs;

  if jsonb_typeof(week_record -> 'goals') = 'array' then
    select
      count(*)::int,
      count(*) filter (where goal ->> 'completed' = 'true')::int
    into goals_count, completed_goals_count
    from jsonb_array_elements(week_record -> 'goals') as goal;
  end if;

  if logs_count > 0 then
    faith_score := round((prayer_count::numeric / (logs_count * 5)) * 100)::int;
  end if;

  family_score := case when has_family then 100 else 0 end;
  career_score := case
    when goals_count > 0 then round((completed_goals_count::numeric / goals_count) * 100)::int
    else 0
  end;
  fitness_score := case when has_fitness then 100 else 0 end;

  total_score := round(
    (faith_score * 40::numeric / 100) +
    (family_score * 25::numeric / 100) +
    (career_score * 20::numeric / 100) +
    (fitness_score * 15::numeric / 100)
  )::int;

  return jsonb_build_object(
    'total', total_score,
    'pillars', jsonb_build_object(
      'faith', faith_score,
      'family', family_score,
      'career', career_score,
      'fitness', fitness_score
    )
  );
end;
$$;

create or replace function public.has_accountability_connection(p_user_id uuid, p_peer_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user_id is not null
    and p_peer_user_id is not null
    and p_user_id = auth.uid()
    and exists (
      select 1
      from public.accountability_connections connection
      where connection.user_id = p_user_id
        and connection.peer_user_id = p_peer_user_id
    );
$$;

create or replace function public.is_circle_member(p_circle_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_circle_id is not null
    and p_user_id is not null
    and p_user_id = auth.uid()
    and exists (
      select 1
      from public.circle_members member
      where member.circle_id = p_circle_id
        and member.user_id = p_user_id
    );
$$;

create or replace function public.are_circle_comembers(p_user_id uuid, p_peer_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user_id is not null
    and p_peer_user_id is not null
    and p_user_id = auth.uid()
    and exists (
      select 1
      from public.circle_members self_member
      join public.circle_members peer_member
        on peer_member.circle_id = self_member.circle_id
      where self_member.user_id = p_user_id
        and peer_member.user_id = p_peer_user_id
    );
$$;

revoke all on function public.has_accountability_connection(uuid, uuid) from public;
revoke all on function public.is_circle_member(uuid, uuid) from public;
revoke all on function public.are_circle_comembers(uuid, uuid) from public;
grant execute on function public.has_accountability_connection(uuid, uuid) to authenticated;
grant execute on function public.is_circle_member(uuid, uuid) to authenticated;
grant execute on function public.are_circle_comembers(uuid, uuid) to authenticated;

drop policy if exists "circles_select_member" on public.circles;
create policy "circles_select_member"
on public.circles
for select
to authenticated
using (public.is_circle_member(circles.id, auth.uid()));

drop policy if exists "circle_members_select_same_circle" on public.circle_members;
create policy "circle_members_select_same_circle"
on public.circle_members
for select
to authenticated
using (public.is_circle_member(circle_members.circle_id, auth.uid()));

drop policy if exists "circle_invites_select_relevant" on public.circle_invites;
create policy "circle_invites_select_relevant"
on public.circle_invites
for select
to authenticated
using (
  created_by = auth.uid()
  or accepted_by = auth.uid()
  or public.is_circle_member(circle_invites.circle_id, auth.uid())
);

drop policy if exists "profiles_select_self_or_connected" on public.profiles;
create policy "profiles_select_self_or_connected"
on public.profiles
for select
to authenticated
using (
  auth.uid() = id
  or public.has_accountability_connection(auth.uid(), profiles.id)
  or public.are_circle_comembers(auth.uid(), profiles.id)
);

drop policy if exists "weekly_score_snapshots_connected_read" on public.weekly_score_snapshots;
create policy "weekly_score_snapshots_connected_read"
on public.weekly_score_snapshots
for select
to authenticated
using (
  auth.uid() = user_id
  or public.has_accountability_connection(auth.uid(), weekly_score_snapshots.user_id)
  or public.are_circle_comembers(auth.uid(), weekly_score_snapshots.user_id)
);

drop policy if exists "accountability_invites_owner_insert" on public.accountability_invites;
revoke insert on public.accountability_invites from anon, authenticated;

create or replace function public.sync_user_state(p_state jsonb, p_expected_revision int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  existing_row public.user_state%rowtype;
  previous_revision int := null;
  next_revision int;
  synced_at timestamptz := timezone('utc', now());
  user_timezone text := 'UTC';
  current_week_start date;
  previous_week_start date;
  current_score jsonb;
  previous_score jsonb;
  trend_delta int;
begin
  if current_user_id is null then
    return jsonb_build_object('status', 'unauthenticated');
  end if;

  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    return jsonb_build_object(
      'status', 'retryable_error',
      'code', 'invalid_state'
    );
  end if;

  select coalesce(nullif(profile.timezone, ''), 'UTC')
  into user_timezone
  from public.profiles profile
  where profile.id = current_user_id;

  begin
    current_week_start := public.noor_week_start((now() at time zone coalesce(user_timezone, 'UTC'))::date);
  exception
    when invalid_parameter_value then
      current_week_start := public.noor_week_start(timezone('utc', now())::date);
  end;

  previous_week_start := current_week_start - 7;

  select *
  into existing_row
  from public.user_state
  where user_id = current_user_id
  for update;

  if found then
    previous_revision := existing_row.revision;

    if existing_row.revision <> coalesce(p_expected_revision, -1) then
      return jsonb_build_object(
        'status', 'conflict',
        'expected_revision', p_expected_revision,
        'current_revision', existing_row.revision,
        'state', existing_row.state,
        'updated_at', existing_row.updated_at
      );
    end if;

    next_revision := existing_row.revision + 1;

    update public.user_state
    set
      state = p_state,
      schema_version = 1,
      revision = next_revision,
      updated_at = synced_at
    where user_id = current_user_id;
  else
    previous_revision := 0;
    next_revision := 1;

    insert into public.user_state (user_id, state, schema_version, revision, updated_at)
    values (current_user_id, p_state, 1, next_revision, synced_at)
    on conflict (user_id) do nothing;

    if not found then
      select *
      into existing_row
      from public.user_state
      where user_id = current_user_id
      for update;

      return jsonb_build_object(
        'status', 'conflict',
        'expected_revision', p_expected_revision,
        'current_revision', existing_row.revision,
        'state', existing_row.state,
        'updated_at', existing_row.updated_at
      );
    end if;
  end if;

  current_score := public.noor_calculate_weekly_score(p_state, current_week_start);
  previous_score := public.noor_calculate_weekly_score(p_state, previous_week_start);
  trend_delta := ((current_score ->> 'total')::int - (previous_score ->> 'total')::int);

  insert into public.weekly_score_snapshots (
    user_id,
    week_start,
    total_score,
    trend_delta,
    pillar_scores,
    updated_at
  )
  values (
    current_user_id,
    current_week_start,
    (current_score ->> 'total')::int,
    trend_delta,
    current_score -> 'pillars',
    synced_at
  )
  on conflict (user_id, week_start) do update
  set
    total_score = excluded.total_score,
    trend_delta = excluded.trend_delta,
    pillar_scores = excluded.pillar_scores,
    updated_at = excluded.updated_at;

  return jsonb_build_object(
    'status', 'accepted',
    'previous_revision', previous_revision,
    'revision', next_revision,
    'current_revision', next_revision,
    'synced_at', synced_at,
    'week_start', current_week_start,
    'previous_week_start', previous_week_start,
    'current_score', (current_score ->> 'total')::int,
    'previous_score', (previous_score ->> 'total')::int,
    'trend_delta', trend_delta
  );
exception
  when unique_violation or serialization_failure or deadlock_detected then
    return jsonb_build_object(
      'status', 'retryable_error',
      'code', sqlstate,
      'expected_revision', p_expected_revision
    );
  when others then
    return jsonb_build_object(
      'status', 'retryable_error',
      'code', sqlstate,
      'expected_revision', p_expected_revision
    );
end;
$$;

revoke all on function public.sync_user_state(jsonb, int) from public;
grant execute on function public.sync_user_state(jsonb, int) to anon, authenticated;
