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
