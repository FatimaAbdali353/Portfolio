/** Built-in identity, used until the published settings load (the dashboard edits the real ones). */
export const SITE = {
  name: 'Fatima Hasan',
  get title() {
    return `${this.name} | Portfolio`;
  },
};

/** Browser title: the site title alone on Home, `Page · Site title` elsewhere. */
export function pageTitle(page?: string, name: string = SITE.name): string {
  const title = `${name} | Portfolio`;
  return page ? `${page} · ${title}` : title;
}
