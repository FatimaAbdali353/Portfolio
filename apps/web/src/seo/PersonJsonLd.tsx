import { useContent } from '../api/queries';
import { cleanSiteUrl } from './build';

const SITE_URL = cleanSiteUrl(import.meta.env.VITE_SITE_URL as string | undefined);

export interface PersonInput {
  name: string;
  jobTitle?: string | undefined;
  description?: string | undefined;
  siteUrl?: string | undefined;
  sameAs: readonly string[];
}

/** Structured data that tells search engines who this website is about (schema.org "Person"). */
export function personJsonLd(input: PersonInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: input.name,
    ...(input.jobTitle ? { jobTitle: input.jobTitle } : {}),
    ...(input.description ? { description: input.description } : {}),
    ...(input.siteUrl ? { url: `${input.siteUrl}/`, image: `${input.siteUrl}/portrait.webp` } : {}),
    ...(input.sameAs.length > 0 ? { sameAs: [...input.sameAs] } : {}),
  };
}

/** `<` is escaped so the text can never close the script tag early. */
export const serializeJsonLd = (value: unknown): string =>
  JSON.stringify(value).replace(/</g, '\\u003c');

/** The structured data for the Home page: the owner's name, current job title, and public profiles (GitHub, LinkedIn). */
export function PersonJsonLd({
  name,
  jobTitle,
  description,
}: {
  name: string;
  jobTitle?: string | undefined;
  description?: string | undefined;
}) {
  const links = useContent('contact_link');
  const sameAs = (links.data ?? [])
    .filter((link) => link.data.kind === 'github' || link.data.kind === 'linkedin')
    .map((link) => link.data.value);
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: serializeJsonLd(
          personJsonLd({ name, jobTitle, description, siteUrl: SITE_URL, sameAs }),
        ),
      }}
    />
  );
}
