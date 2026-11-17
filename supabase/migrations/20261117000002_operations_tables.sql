-- Operational tables: uploads, notifications, MCP prompt history, deployments, error logs.
-- Analytics will be added in its own migration, kept separate from error logs.

create table public.uploads (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid references public.content_entries (id) on delete set null,
  kind text not null check (kind in ('project_screenshot', 'certificate_image', 'certificate_file')),
  bucket text not null check (bucket in ('originals', 'previews')),
  path text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sort_order integer not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (bucket, path)
);
create index uploads_entry_idx on public.uploads (entry_id, sort_order);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  kind text not null,                  -- e.g. deployment, mcp, draft, system
  title text not null,
  body text,
  read_at timestamptz,                 -- set automatically when opened
  created_at timestamptz not null default now()
);
create index notifications_created_idx on public.notifications (created_at desc);
create index notifications_unread_idx on public.notifications (created_at) where read_at is null;

create table public.mcp_prompt_history (
  id uuid primary key default gen_random_uuid(),
  prompt text not null,
  proposed_changes jsonb,
  decision text not null default 'pending' check (decision in ('pending', 'approved', 'rejected')),
  result jsonb,
  error text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index mcp_prompt_history_created_idx on public.mcp_prompt_history (created_at);

create table public.deployments (
  id uuid primary key default gen_random_uuid(),
  vercel_deployment_id text not null unique,
  environment text not null check (environment in ('dev', 'uat', 'main')),
  branch text not null,
  status text not null,
  commit_sha text not null,
  commit_message text not null,
  deployed_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index deployments_env_idx on public.deployments (environment, deployed_at desc);

create table public.error_logs (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  stack text,
  page text,
  context jsonb,                       -- technical context only; no personal data
  created_at timestamptz not null default now()
);
create index error_logs_created_idx on public.error_logs (created_at desc);
