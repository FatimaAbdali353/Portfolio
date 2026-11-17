-- Defense in depth: every table has RLS enabled and NO policies for anon/authenticated,
-- so the browser-facing roles can read or write nothing directly. All access goes through
-- the backend API using the service role (which bypasses RLS).

alter table public.content_entries enable row level security;
alter table public.content_versions enable row level security;
alter table public.uploads enable row level security;
alter table public.notifications enable row level security;
alter table public.mcp_prompt_history enable row level security;
alter table public.deployments enable row level security;
alter table public.error_logs enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant all on all tables in schema public to service_role;

-- Future objects stay locked down by default.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
