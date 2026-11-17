/** Built-in identity, used until the published settings load (the dashboard edits the real ones). */
export const SITE = {
  name: 'Fatima Hasan',
  get title() {
    return `${this.name} | Portfolio`;
  },
};

/** Browser title: the site title alone on Home, `Page · Site title` elsewhere. */
export function pageTitle(page?: string, name: string = SITE.name, word = 'Portfolio'): string {
  const title = `${name} | ${word}`;
  return page ? `${page} · ${title}` : title;
}
