create extension if not exists pgcrypto;

create type public.submission_status as enum ('pending', 'approved', 'rejected', 'flagged');

create table public.dealerships (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  website_url text,
  created_at timestamptz not null default now()
);

create table public.dealership_branches (
  id uuid primary key default gen_random_uuid(),
  dealership_id uuid not null references public.dealerships(id) on delete cascade,
  name text not null,
  city text not null,
  province text not null,
  address text,
  osm_id text unique,
  created_at timestamptz not null default now()
);

create table public.admin_profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  display_name text,
  created_at timestamptz not null default now()
);

create unique index admin_profiles_email_key
  on public.admin_profiles (lower(email));

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.dealership_branches(id) on delete restrict,
  release_date date not null,
  orcr_received_date date,
  plate_received_date date,
  orcr_days integer generated always as (
    case
      when orcr_received_date is null then null
      else greatest(orcr_received_date - release_date, 0)
    end
  ) stored,
  plate_days integer generated always as (
    case
      when plate_received_date is null then null
      else greatest(plate_received_date - release_date, 0)
    end
  ) stored,
  public_note text,
  submitter_email text,
  status public.submission_status not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewer_note text,
  check (
    char_length(coalesce(public_note, '')) <= 500
    and char_length(coalesce(reviewer_note, '')) <= 500
    and (orcr_received_date is null or orcr_received_date >= release_date)
    and (plate_received_date is null or plate_received_date >= release_date)
  )
);

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value)
values ('moderation_enabled', 'true'::jsonb);

create index dealership_branches_dealership_id_idx
  on public.dealership_branches(dealership_id);

create index dealership_branches_location_idx
  on public.dealership_branches(province, city);

create index submissions_branch_status_idx
  on public.submissions(branch_id, status);

create index submissions_created_at_idx
  on public.submissions(created_at desc);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_profiles
    where lower(email) = lower(auth.jwt() ->> 'email')
  );
$$;

create or replace function public.wait_score(
  days numeric,
  target_days numeric,
  max_days numeric
)
returns integer
language sql
immutable
as $$
  select case
    when days is null then null
    when days <= target_days then 100
    when days >= max_days then 0
    else greatest(
      0,
      least(
        100,
        round(100 - ((days - target_days) / nullif(max_days - target_days, 0) * 100))::integer
      )
    )
  end;
$$;

create or replace function public.moderation_enabled()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select (value #>> '{}')::boolean
      from public.app_settings
      where key = 'moderation_enabled'
    ),
    true
  );
$$;

create or replace view public.branch_rating_summary
with (security_invoker = true)
as
with approved as (
  select
    branch_id,
    percentile_cont(0.5) within group (order by orcr_days)
      filter (where orcr_days is not null) as median_orcr_days,
    percentile_cont(0.5) within group (order by plate_days)
      filter (where plate_days is not null) as median_plate_days,
    count(*) as approved_submission_count
  from public.submissions
  where status = 'approved'
  group by branch_id
)
select
  branch_id,
  approved_submission_count,
  round(median_orcr_days::numeric, 1) as median_orcr_days,
  round(median_plate_days::numeric, 1) as median_plate_days,
  public.wait_score(median_orcr_days::numeric, 14, 90) as orcr_score,
  public.wait_score(median_plate_days::numeric, 30, 180) as plate_score,
  round((
    coalesce(public.wait_score(median_orcr_days::numeric, 14, 90), 0) * 0.55
    + coalesce(public.wait_score(median_plate_days::numeric, 30, 180), 0) * 0.45
  )::numeric, 0)::integer as overall_score,
  case
    when approved_submission_count >= 20 then 'high'
    when approved_submission_count >= 6 then 'medium'
    when approved_submission_count > 0 then 'low'
    else 'none'
  end as confidence
from approved;

create or replace function public.branch_rating_summaries(
  p_branch_ids uuid[] default null
)
returns table (
  branch_id uuid,
  approved_submission_count bigint,
  median_orcr_days numeric,
  median_plate_days numeric,
  orcr_score integer,
  plate_score integer,
  overall_score integer,
  confidence text
)
language sql
stable
security definer
set search_path = public
as $$
  with approved as (
    select
      s.branch_id,
      percentile_cont(0.5) within group (order by s.orcr_days)
        filter (where s.orcr_days is not null) as median_orcr_days,
      percentile_cont(0.5) within group (order by s.plate_days)
        filter (where s.plate_days is not null) as median_plate_days,
      count(*) as approved_submission_count
    from public.submissions s
    where s.status = 'approved'
      and (p_branch_ids is null or s.branch_id = any(p_branch_ids))
    group by s.branch_id
  )
  select
    a.branch_id,
    a.approved_submission_count,
    round(a.median_orcr_days::numeric, 1) as median_orcr_days,
    round(a.median_plate_days::numeric, 1) as median_plate_days,
    public.wait_score(a.median_orcr_days::numeric, 14, 90) as orcr_score,
    public.wait_score(a.median_plate_days::numeric, 30, 180) as plate_score,
    round((
      coalesce(public.wait_score(a.median_orcr_days::numeric, 14, 90), 0) * 0.55
      + coalesce(public.wait_score(a.median_plate_days::numeric, 30, 180), 0) * 0.45
    )::numeric, 0)::integer as overall_score,
    case
      when a.approved_submission_count >= 20 then 'high'
      when a.approved_submission_count >= 6 then 'medium'
      when a.approved_submission_count > 0 then 'low'
      else 'none'
    end as confidence
  from approved a;
$$;

create or replace function public.global_report_summary()
returns table (
  approved_submission_count bigint,
  median_orcr_days numeric,
  median_plate_days numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    count(*) as approved_submission_count,
    round(
      percentile_cont(0.5) within group (order by s.orcr_days)
        filter (where s.orcr_days is not null)::numeric,
      1
    ) as median_orcr_days,
    round(
      percentile_cont(0.5) within group (order by s.plate_days)
        filter (where s.plate_days is not null)::numeric,
      1
    ) as median_plate_days
  from public.submissions s
  where s.status = 'approved';
$$;

create or replace function public.submit_report_with_branch(
  p_osm_id text,
  p_osm_name text,
  p_osm_city text,
  p_osm_province text,
  p_osm_address text,
  p_release_date date,
  p_orcr_received_date date,
  p_plate_received_date date,
  p_public_note text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_email text := lower(auth.jwt() ->> 'email');
  v_slug text;
  v_dealership_id uuid;
  v_branch_id uuid;
  v_submission_id uuid;
  v_status public.submission_status;
  v_reviewed_at timestamptz;
begin
  if auth.uid() is null or v_user_email is null or v_user_email = '' then
    raise exception 'Verified email is required.';
  end if;

  if p_osm_id !~ '^\d{1,15}$' then
    raise exception 'Select a dealership from the search results.';
  end if;

  if nullif(trim(p_osm_name), '') is null or char_length(trim(p_osm_name)) > 160 then
    raise exception 'Dealership name is invalid.';
  end if;

  if char_length(coalesce(p_osm_city, '')) > 120
    or char_length(coalesce(p_osm_province, '')) > 120
    or char_length(coalesce(p_osm_address, '')) > 240
    or char_length(coalesce(p_public_note, '')) > 500 then
    raise exception 'Submitted dealership details are too long.';
  end if;

  if p_release_date is null then
    raise exception 'Vehicle release date is required.';
  end if;

  if p_release_date > current_date
    or p_orcr_received_date > current_date
    or p_plate_received_date > current_date then
    raise exception 'Dates cannot be in the future.';
  end if;

  if p_orcr_received_date is not null and p_orcr_received_date < p_release_date then
    raise exception 'OR/CR received date cannot be before the vehicle release date.';
  end if;

  if p_plate_received_date is not null and p_plate_received_date < p_release_date then
    raise exception 'Plate received date cannot be before the vehicle release date.';
  end if;

  v_slug := regexp_replace(lower(trim(p_osm_name)), '[^a-z0-9]+', '-', 'g');
  v_slug := regexp_replace(v_slug, '(^-|-$)', '', 'g');

  if v_slug = '' then
    v_slug := 'dealership-' || p_osm_id;
  end if;

  insert into public.dealerships (name, slug)
  values (trim(p_osm_name), v_slug)
  on conflict (slug) do nothing;

  select id into v_dealership_id
  from public.dealerships
  where slug = v_slug;

  if v_dealership_id is null then
    raise exception 'Failed to save dealership.';
  end if;

  insert into public.dealership_branches (
    dealership_id,
    name,
    city,
    province,
    address,
    osm_id
  )
  values (
    v_dealership_id,
    trim(p_osm_name),
    coalesce(p_osm_city, ''),
    coalesce(p_osm_province, ''),
    nullif(p_osm_address, ''),
    p_osm_id
  )
  on conflict (osm_id) do nothing;

  select id into v_branch_id
  from public.dealership_branches
  where osm_id = p_osm_id;

  if v_branch_id is null then
    raise exception 'Failed to save branch.';
  end if;

  if public.moderation_enabled() then
    v_status := 'pending';
    v_reviewed_at := null;
  else
    v_status := 'approved';
    v_reviewed_at := now();
  end if;

  insert into public.submissions (
    branch_id,
    release_date,
    orcr_received_date,
    plate_received_date,
    public_note,
    submitter_email,
    status,
    reviewed_at
  )
  values (
    v_branch_id,
    p_release_date,
    p_orcr_received_date,
    p_plate_received_date,
    nullif(p_public_note, ''),
    v_user_email,
    v_status,
    v_reviewed_at
  )
  returning id into v_submission_id;

  return v_submission_id;
end;
$$;

alter table public.dealerships enable row level security;
alter table public.dealership_branches enable row level security;
alter table public.admin_profiles enable row level security;
alter table public.submissions enable row level security;
alter table public.app_settings enable row level security;

create policy "Public can read dealerships"
  on public.dealerships for select
  using (true);

create policy "Public can read dealership branches"
  on public.dealership_branches for select
  using (true);

create policy "Admins can read admin profiles"
  on public.admin_profiles for select
  using (public.is_admin());

create policy "Admins can read submissions"
  on public.submissions for select
  using (public.is_admin());

create policy "Admins can update submissions"
  on public.submissions for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete submissions"
  on public.submissions for delete
  using (public.is_admin());

create policy "Public can read app settings"
  on public.app_settings for select
  using (true);

create policy "Admins can update app settings"
  on public.app_settings for update
  using (public.is_admin())
  with check (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.dealerships, public.dealership_branches to anon, authenticated;
grant select on public.admin_profiles to authenticated;
grant select, update, delete on public.submissions to authenticated;
grant select on public.app_settings to anon, authenticated;
grant update on public.app_settings to authenticated;

revoke all privileges on public.branch_rating_summary from anon, authenticated;

revoke all on function public.branch_rating_summaries(uuid[]) from public;
grant execute on function public.branch_rating_summaries(uuid[]) to anon, authenticated;

revoke all on function public.global_report_summary() from public;
grant execute on function public.global_report_summary() to anon, authenticated;

revoke all on function public.submit_report_with_branch(
  text,
  text,
  text,
  text,
  text,
  date,
  date,
  date,
  text
) from public;

revoke all on function public.submit_report_with_branch(
  text,
  text,
  text,
  text,
  text,
  date,
  date,
  date,
  text
) from anon;

grant execute on function public.submit_report_with_branch(
  text,
  text,
  text,
  text,
  text,
  date,
  date,
  date,
  text
) to authenticated;
