/** The built-in CV, used until a CV is published from the dashboard (Settings > CV). */
export const CV_FILE = '/Fatima_Hasan_CV.pdf';

/** The file name the CV gets on the visitor's computer. */
export const CV_DOWNLOAD_NAME = 'Fatima_Hasan_CV.pdf';

/**
 * Where the Download CV buttons point: the CV published from the dashboard, or the built-in one. The `download` query makes
 * storage send it as a download with the proper name (the HTML `download` attribute is ignored for another address).
 */
export function cvHref(published: string | undefined): string {
  if (!published) return CV_FILE;
  const url = new URL(published);
  url.searchParams.set('download', CV_DOWNLOAD_NAME);
  return url.toString();
}
