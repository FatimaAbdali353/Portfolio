-- The owner can replace the downloadable CV from the dashboard (Settings > CV).
-- 1) A new kind of upload, 2) the public bucket may now hold PDFs (the CV is public, certificates' PDFs stay private).
alter table public.uploads drop constraint uploads_kind_check;
alter table public.uploads
  add constraint uploads_kind_check
  check (kind in ('project_screenshot', 'certificate_image', 'certificate_file', 'cv_file'));

update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
where id = 'previews';
