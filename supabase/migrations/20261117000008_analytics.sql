-- Visitor analytics (privacy first). Each row is one page view and holds NO personal data: no IP address, no browser
-- fingerprint, no cookie or visitor id. Only the day, the page, the language, the kind of device and (if the visitor came
-- from another site) that site's name. Kept separate from error_logs. Kept for 400 days.

create table public.page_views (
  id bigint generated always as identity primary key,
  viewed_on date not null default ((now() at time zone 'utc')::date),
  path text not null check (char_length(path) between 1 and 200),
  locale text not null check (locale in ('en', 'ar')),
  device text not null check (device in ('mobile', 'tablet', 'desktop')),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 100),
  created_at timestamptz not null default now()
);
create index page_views_day_idx on public.page_views (viewed_on);

alter table public.page_views enable row level security;
-- No policies: only the backend (service role) can touch this table.
revoke all on public.page_views from anon, authenticated;
grant all on public.page_views to service_role;

-- One summary for the dashboard: totals per day, top pages, where visitors came from, languages and devices.
create function public.analytics_summary(p_days integer) returns jsonb
language sql stable set search_path = '' as $$
  with v as (
    select * from public.page_views
    where viewed_on >= ((now() at time zone 'utc')::date - (greatest(1, least(p_days, 400)) - 1))
  )
  select jsonb_build_object(
    'total', (select count(*) from v),
    'perDay', coalesce((select jsonb_agg(jsonb_build_object('date', d, 'count', c) order by d)
                        from (select viewed_on as d, count(*) as c from v group by 1) x), '[]'::jsonb),
    'topPages', coalesce((select jsonb_agg(jsonb_build_object('path', k, 'count', c) order by c desc, k)
                          from (select path as k, count(*) as c from v group by 1 order by 2 desc, 1 limit 10) x), '[]'::jsonb),
    'referrers', coalesce((select jsonb_agg(jsonb_build_object('host', k, 'count', c) order by c desc, k)
                           from (select referrer_host as k, count(*) as c from v where referrer_host is not null group by 1 order by 2 desc, 1 limit 10) x), '[]'::jsonb),
    'locales', coalesce((select jsonb_agg(jsonb_build_object('locale', k, 'count', c) order by c desc, k)
                         from (select locale as k, count(*) as c from v group by 1) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('device', k, 'count', c) order by c desc, k)
                         from (select device as k, count(*) as c from v group by 1) x), '[]'::jsonb)
  );
$$;
revoke all on function public.analytics_summary(integer) from public, anon, authenticated;
grant execute on function public.analytics_summary(integer) to service_role;

-- Retention: page views 400 days (plus everything that was already cleaned up).
create or replace function public.purge_expired() returns void
language sql set search_path = '' as $$
  delete from public.notifications where created_at < now() - interval '30 days';
  delete from public.mcp_prompt_history where created_at < now() - interval '90 days';
  delete from public.deployments where deployed_at < now() - interval '30 days';
  delete from public.oauth_codes where expires_at < now() - interval '1 day';
  delete from public.oauth_tokens
    where expires_at < now() - interval '1 day' or revoked_at < now() - interval '1 day';
  delete from public.page_views where viewed_on < (now() at time zone 'utc')::date - 400;
$$;
