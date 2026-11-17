-- Atomic content operations. Each one updates the entry AND appends history in a single
-- transaction so the two can never disagree. Callable only by the backend (service role).

create function public.save_draft(
  p_entry_id uuid,
  p_type public.content_type,
  p_data jsonb,
  p_source public.change_source default 'dashboard'
) returns public.content_entries
language plpgsql set search_path = '' as $$
declare
  v_entry public.content_entries;
  v_action public.change_action;
begin
  if p_entry_id is null then
    insert into public.content_entries (type, draft) values (p_type, p_data)
      returning * into v_entry;
    v_action := 'create';
  else
    update public.content_entries set draft = p_data
      where id = p_entry_id and deleted_at is null
      returning * into v_entry;
    if not found then
      raise exception 'entry % not found or in trash', p_entry_id using errcode = 'P0002';
    end if;
    v_action := 'update';
  end if;

  insert into public.content_versions (entry_id, version, action, source, data)
  select v_entry.id, coalesce(max(version), 0) + 1, v_action, p_source, p_data
    from public.content_versions where entry_id = v_entry.id;
  return v_entry;
end;
$$;

create function public.publish_entry(
  p_entry_id uuid,
  p_source public.change_source default 'dashboard'
) returns public.content_entries
language plpgsql set search_path = '' as $$
declare
  v_entry public.content_entries;
begin
  update public.content_entries
    set published = draft, draft = null, published_at = now()
    where id = p_entry_id and deleted_at is null and draft is not null
    returning * into v_entry;
  if not found then
    raise exception 'entry % has no draft to publish', p_entry_id using errcode = 'P0002';
  end if;

  insert into public.content_versions (entry_id, version, action, source, data)
  select v_entry.id, coalesce(max(version), 0) + 1, 'publish', p_source, v_entry.published
    from public.content_versions where entry_id = v_entry.id;
  return v_entry;
end;
$$;

-- Restoring an old version only creates a NEW DRAFT; public content is never overwritten.
create function public.restore_version(
  p_entry_id uuid,
  p_version integer
) returns public.content_entries
language plpgsql set search_path = '' as $$
declare
  v_entry public.content_entries;
  v_data jsonb;
begin
  select data into v_data from public.content_versions
    where entry_id = p_entry_id and version = p_version and data is not null;
  if not found then
    raise exception 'version % of entry % not found', p_version, p_entry_id using errcode = 'P0002';
  end if;

  update public.content_entries set draft = v_data
    where id = p_entry_id and deleted_at is null
    returning * into v_entry;
  if not found then
    raise exception 'entry % not found or in trash', p_entry_id using errcode = 'P0002';
  end if;

  insert into public.content_versions (entry_id, version, action, source, data, note)
  select v_entry.id, coalesce(max(version), 0) + 1, 'restore', 'restore', v_data,
         'restored from version ' || p_version
    from public.content_versions where entry_id = v_entry.id;
  return v_entry;
end;
$$;

create function public.set_entry_trashed(
  p_entry_id uuid,
  p_trashed boolean,
  p_source public.change_source default 'dashboard'
) returns public.content_entries
language plpgsql set search_path = '' as $$
declare
  v_entry public.content_entries;
begin
  update public.content_entries
    set deleted_at = case when p_trashed then now() else null end
    where id = p_entry_id and (deleted_at is null) = p_trashed
    returning * into v_entry;
  if not found then
    raise exception 'entry % not found or already in that state', p_entry_id using errcode = 'P0002';
  end if;

  insert into public.content_versions (entry_id, version, action, source)
  select v_entry.id, coalesce(max(version), 0) + 1,
         case when p_trashed then 'trash' else 'untrash' end::public.change_action, p_source
    from public.content_versions where entry_id = v_entry.id;
  return v_entry;
end;
$$;

-- Retention: notifications 30 days, MCP prompt history 90 days, deployments 30 days.
-- Scheduled by the backend (Vercel Cron) or pg_cron; see docs.
create function public.purge_expired() returns void
language sql set search_path = '' as $$
  delete from public.notifications where created_at < now() - interval '30 days';
  delete from public.mcp_prompt_history where created_at < now() - interval '90 days';
  delete from public.deployments where deployed_at < now() - interval '30 days';
$$;
