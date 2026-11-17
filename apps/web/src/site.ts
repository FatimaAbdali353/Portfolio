/** Placeholder identity until the owner supplies real details (editable later in the dashboard). */
export const SITE = {
  name: 'Your Name',
  get title() {
    return `${this.name} | Portfolio`;
  },
};

/** Browser title: the site title alone on Home, `Page · Site title` elsewhere. */
export function pageTitle(page?: string): string {
  return page ? `${page} · ${SITE.title}` : SITE.title;
}
