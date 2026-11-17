-- Private originals never get a public URL; only generated previews are public.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('originals', 'originals', false, 15728640,
   array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('previews', 'previews', true, 5242880,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
-- No storage.objects policies for anon/authenticated: uploads/downloads are mediated by the API.
