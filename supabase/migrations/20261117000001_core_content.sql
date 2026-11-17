-- Core content model: one row per content item, holding its draft and published
-- versions (English + Arabic live inside the JSON), plus an append-only history.

create type public.content_type as enum (
  'project', 'certificate', 'skill_category', 'skill', 'education',
  'experience', 'about_card', 'contact_link', 'site_setting'
);

create type public.change_source as enum ('dashboard', 'mcp', 'restore', 'system');
create type public.change_action as enum ('create', 'update', 'publish', 'trash', 'untrash', 'restore');

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.content_entries (
  id uuid primary key default gen_random_uuid(),
  type public.content_type not null,
  draft jsonb,                         -- private working copy (null = no pending changes)
  published jsonb,                     -- what visitors see (null = never published)
  sort_order integer not null default 0,
  published_at timestamptz,
  deleted_at timestamptz,              -- set = in Trash
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint content_has_data check (draft is not null or published is not null),
  constraint content_is_object check (
    (draft is null or jsonb_typeof(draft) = 'object')
    and (published is null or jsonb_typeof(published) = 'object')
  )
);

create index content_entries_type_idx on public.content_entries (type, sort_order)
  where deleted_at is null;
create index content_entries_trash_idx on public.content_entries (deleted_at)
  where deleted_at is not null;

create trigger content_entries_updated_at before update on public.content_entries
  for each row execute function public.set_updated_at();

create table public.content_versions (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.content_entries (id) on delete cascade,
  version integer not null,
  action public.change_action not null,
  source public.change_source not null,
  data jsonb,                          -- snapshot of the draft/published data at that moment
  note text,
  created_at timestamptz not null default now(),
  unique (entry_id, version)
);

create index content_versions_recent_idx on public.content_versions (created_at desc);
