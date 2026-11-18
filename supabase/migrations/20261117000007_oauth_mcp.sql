-- Sign-in for AI assistants (MCP, OAuth 2.1 with PKCE). Tokens and codes are stored only as SHA-256 hashes.

create table public.oauth_clients (
  client_id uuid primary key default gen_random_uuid(),
  client_name text not null check (char_length(client_name) between 1 and 100),
  redirect_uris text[] not null check (cardinality(redirect_uris) between 1 and 5),
  created_at timestamptz not null default now()
);

create table public.oauth_codes (
  code_hash text primary key,
  client_id uuid not null references public.oauth_clients (client_id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  scope text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.oauth_tokens (
  token_hash text primary key,
  kind text not null check (kind in ('access', 'refresh')),
  client_id uuid not null references public.oauth_clients (client_id) on delete cascade,
  scope text not null,
  code_hash text,                       -- which authorization code this came from (to revoke everything if the code is replayed)
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index oauth_tokens_client_idx on public.oauth_tokens (client_id);
create index oauth_tokens_code_idx on public.oauth_tokens (code_hash);

alter table public.oauth_clients enable row level security;
alter table public.oauth_codes enable row level security;
alter table public.oauth_tokens enable row level security;
-- No policies: only the backend (service role) can touch these tables.
revoke all on public.oauth_clients, public.oauth_codes, public.oauth_tokens from anon, authenticated;
grant all on public.oauth_clients, public.oauth_codes, public.oauth_tokens to service_role;

-- Retention: also remove codes and tokens that expired or were revoked more than a day ago.
create or replace function public.purge_expired() returns void
language sql set search_path = '' as $$
  delete from public.notifications where created_at < now() - interval '30 days';
  delete from public.mcp_prompt_history where created_at < now() - interval '90 days';
  delete from public.deployments where deployed_at < now() - interval '30 days';
  delete from public.oauth_codes where expires_at < now() - interval '1 day';
  delete from public.oauth_tokens
    where expires_at < now() - interval '1 day' or revoked_at < now() - interval '1 day';
$$;
