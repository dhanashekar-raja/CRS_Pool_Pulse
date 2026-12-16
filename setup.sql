create table if not exists public.crs_survey_responses (
  crs_score smallint not null check (crs_score between 500 and 600),
  submitted_at timestamptz not null default now()
);

create index if not exists crs_survey_responses_submitted_at_idx
  on public.crs_survey_responses (submitted_at);

alter table public.crs_survey_responses enable row level security;

revoke all on table public.crs_survey_responses from anon, authenticated;
grant insert (crs_score) on table public.crs_survey_responses to anon;

drop policy if exists "Allow anonymous CRS submissions" on public.crs_survey_responses;
create policy "Allow anonymous CRS submissions"
  on public.crs_survey_responses
  for insert
  to anon
  with check (crs_score between 500 and 600);

drop function if exists public.get_crs_score_distribution();

create or replace function public.get_crs_score_counts()
returns table (crs_score smallint, candidate_count bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select scores.score::smallint as crs_score,
    count(responses.crs_score)::bigint as candidate_count
  from generate_series(500, 600) as scores(score)
  left join public.crs_survey_responses as responses
    on responses.crs_score = scores.score
    and responses.submitted_at >= now() - interval '30 days'
  group by scores.score
  order by scores.score;
$$;

revoke all on function public.get_crs_score_counts() from public;
grant execute on function public.get_crs_score_counts() to anon, authenticated;
