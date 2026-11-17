\set ON_ERROR_STOP on
do $$
declare e public.content_entries; n int;
begin
  -- create draft -> publish -> edit -> restore creates a new draft only
  e := public.save_draft(null, 'project', '{"title":{"en":"A","ar":"أ"}}');
  assert e.published is null and e.draft is not null, 'new entry starts as draft only';
  e := public.publish_entry(e.id);
  assert e.draft is null and e.published->'title'->>'en' = 'A', 'publish moves draft to published';
  e := public.save_draft(e.id, 'project', '{"title":{"en":"B","ar":"ب"}}');
  assert e.published->'title'->>'en' = 'A', 'editing does not touch published';
  e := public.restore_version(e.id, 1);
  assert e.draft->'title'->>'en' = 'A' and e.published->'title'->>'en' = 'A', 'restore writes draft only';
  select count(*) into n from public.content_versions where entry_id = e.id;
  assert n = 4, 'history has 4 rows, got ' || n;
  -- trash / untrash
  e := public.set_entry_trashed(e.id, true);
  assert e.deleted_at is not null, 'trashed';
  begin perform public.save_draft(e.id, 'project', '{}'); assert false, 'should fail';
  exception when sqlstate 'P0002' then null; end;
  e := public.set_entry_trashed(e.id, false);
  assert e.deleted_at is null, 'restored from trash';
  -- constraints
  begin insert into public.content_entries (type) values ('project'); assert false;
  exception when check_violation then null; end;
  -- retention
  insert into public.notifications (kind, title, created_at) values ('system','old', now() - interval '31 days'), ('system','new', now());
  insert into public.mcp_prompt_history (prompt, created_at) values ('old', now() - interval '91 days'), ('new', now());
  perform public.purge_expired();
  assert (select count(*) from public.notifications) = 1, 'old notification purged';
  assert (select count(*) from public.mcp_prompt_history) = 1, 'old prompt purged';
end $$;

-- RLS / privileges: browser roles get nothing
set role anon;
do $$ begin
  begin perform 1 from public.content_entries; assert false, 'anon must not read';
  exception when insufficient_privilege then null; end;
  begin perform public.publish_entry(gen_random_uuid()); assert false, 'anon must not call functions';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$ begin
  begin perform 1 from public.error_logs; assert false, 'authenticated must not read';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role service_role;
select count(*) as service_role_can_read from public.content_entries;
reset role;
select 'ALL DB CHECKS PASSED' as result;

-- upload pipeline columns
do $$
declare u public.uploads;
begin
  insert into public.uploads (kind, bucket, path, mime_type, size_bytes, status)
    values ('project_screenshot', 'originals', 'project/x/a.png', 'image/png', 10, 'pending')
    returning * into u;
  assert u.status = 'pending' and u.preview_path is null, 'pending upload has no previews yet';
  begin
    insert into public.uploads (kind, bucket, path, mime_type, size_bytes, status)
      values ('project_screenshot', 'originals', 'project/x/b.png', 'image/png', 10, 'bogus');
    assert false, 'bad status must be rejected';
  exception when check_violation then null; end;
end $$;
select 'UPLOAD DB CHECKS PASSED' as result;

-- AI assistant sign-in tables (migration 7)
do $$
declare c uuid;
begin
  insert into public.oauth_clients (client_name, redirect_uris) values ('Test', array['https://x.example/cb']) returning client_id into c;
  begin
    insert into public.oauth_clients (client_name, redirect_uris) values ('No addresses', array[]::text[]);
    assert false, 'at least one redirect address is required';
  exception when check_violation then null; end;
  begin
    insert into public.oauth_tokens (token_hash, kind, client_id, scope, expires_at)
      values ('h1', 'bogus', c, 'content:read', now());
    assert false, 'bad token kind must be rejected';
  exception when check_violation then null; end;
  insert into public.oauth_codes (code_hash, client_id, redirect_uri, code_challenge, scope, expires_at)
    values ('code1', c, 'https://x.example/cb', 'challenge', 'content:read', now() - interval '3 days');
  insert into public.oauth_tokens (token_hash, kind, client_id, scope, expires_at)
    values ('old', 'access', c, 'content:read', now() - interval '3 days'),
           ('fresh', 'access', c, 'content:read', now() + interval '1 hour'),
           ('gone', 'refresh', c, 'content:read', now() + interval '10 days');
  update public.oauth_tokens set revoked_at = now() - interval '2 days' where token_hash = 'gone';
  perform public.purge_expired();
  assert (select count(*) from public.oauth_codes) = 0, 'expired code purged';
  assert (select count(*) from public.oauth_tokens) = 1 and exists (select 1 from public.oauth_tokens where token_hash = 'fresh'), 'expired and long-revoked tokens purged, live one kept';
  delete from public.oauth_clients where client_id = c;
  assert (select count(*) from public.oauth_tokens) = 0, 'disconnecting an application removes its tokens';
end $$;
set role anon;
do $$ begin
  begin perform 1 from public.oauth_tokens; assert false, 'anon must not read tokens';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$ begin
  begin perform 1 from public.oauth_clients; assert false, 'authenticated must not read clients';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'OAUTH DB CHECKS PASSED' as result;

-- Analytics (migration 8)
do $$
declare s jsonb;
begin
  insert into public.page_views (path, locale, device, referrer_host, viewed_on) values
    ('/projects', 'en', 'desktop', 'google.com', current_date),
    ('/projects', 'ar', 'mobile', 'google.com', current_date),
    ('/about', 'en', 'desktop', null, current_date),
    ('/', 'en', 'tablet', 'linkedin.com', current_date - 2),
    ('/old', 'en', 'desktop', null, current_date - 10);
  begin
    insert into public.page_views (path, locale, device) values ('/x', 'fr', 'desktop');
    assert false, 'unknown language must be rejected';
  exception when check_violation then null; end;
  begin
    insert into public.page_views (path, locale, device) values ('/x', 'en', 'tv');
    assert false, 'unknown device must be rejected';
  exception when check_violation then null; end;
  s := public.analytics_summary(7);
  assert (s->>'total')::int = 4, 'only the last 7 days are counted';
  assert jsonb_array_length(s->'perDay') = 2, 'one entry per day that has views';
  assert s->'topPages'->0->>'path' = '/projects' and (s->'topPages'->0->>'count')::int = 2, 'top page first';
  assert s->'referrers'->0->>'host' = 'google.com' and jsonb_array_length(s->'referrers') = 2, 'referrers counted, empty ones left out';
  assert jsonb_array_length(s->'locales') = 2 and jsonb_array_length(s->'devices') = 3, 'languages and devices counted';
  assert (public.analytics_summary(1)->>'total')::int = 3, 'a range of one day is today only';
  assert (public.analytics_summary(400)->>'total')::int = 5, 'a long range includes everything';
  assert (public.analytics_summary(0)->>'total')::int = 3, 'a range below 1 is treated as 1';
  update public.page_views set viewed_on = current_date - 500 where path = '/old';
  perform public.purge_expired();
  assert (select count(*) from public.page_views) = 4, 'views older than 400 days are purged';
  assert (select count(*) from public.page_views where path = '/old') = 0, 'the old one is gone';
end $$;
-- the table has no column that could identify a visitor
do $$ begin
  assert not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'page_views'
    and column_name in ('ip', 'ip_address', 'user_agent', 'visitor_id', 'session_id', 'cookie', 'user_id')), 'no personal columns';
end $$;
set role anon;
do $$ begin
  begin perform 1 from public.page_views; assert false, 'anon must not read page views';
  exception when insufficient_privilege then null; end;
  begin perform public.analytics_summary(7); assert false, 'anon must not call the summary';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role service_role;
select (public.analytics_summary(7)->>'total')::int as service_role_can_summarize;
reset role;
select 'ANALYTICS DB CHECKS PASSED' as result;
