-- Two-step uploads: the browser sends the file straight to private storage with a one-time
-- link, then the API verifies it and builds public previews. A row stays 'pending' until verified.

alter table public.uploads
  add column status text not null default 'ready' check (status in ('pending', 'ready')),
  add column preview_path text,            -- optimized large copy in the public 'previews' bucket
  add column thumb_path text,              -- small thumbnail in the public 'previews' bucket
  add column width integer,
  add column height integer,
  add column original_filename text,
  add column replaces_id uuid references public.uploads (id) on delete set null;

create index uploads_pending_idx on public.uploads (created_at) where status = 'pending';
