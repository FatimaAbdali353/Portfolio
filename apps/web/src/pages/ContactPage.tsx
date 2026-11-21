import type { LucideIcon } from 'lucide-react';
import { FileDown, Mail, Phone } from 'lucide-react';
import { useState } from 'react';
import type { IconType } from 'react-icons';
import { FaGithub, FaLinkedin } from 'react-icons/fa';
import { useContent } from '../api/queries';
import type { PublicItem } from '../api/client';
import { DataState, Skeleton } from '../components/DataState';
import { Reveal } from '../components/Reveal';
import { useDictionary } from '../i18n';
import { LocalizedText } from '../i18n/localized';
import { useSiteSettings } from '../api/siteSettings';
import { CV_DOWNLOAD_NAME, cvHref } from '../cv';
import { PageMeta } from '../PageMeta';

type Kind = PublicItem<'contact_link'>['data']['kind'];
const ICONS: Record<Kind, LucideIcon | IconType> = {
  github: FaGithub,
  linkedin: FaLinkedin,
  email: Mail,
  phone: Phone,
};
/** Fixed order on the page, whatever order they were created in. */
const ORDER: readonly Kind[] = ['email', 'linkedin', 'github', 'phone'];

/** "https://github.com/me" is shown as "github.com/me". */
function shortUrl(value: string): string {
  return value.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}

function ContactCard({ item }: { item: PublicItem<'contact_link'> }) {
  const t = useDictionary();
  const [phoneShown, setPhoneShown] = useState(false);
  const { kind, value } = item.data;
  const Icon = ICONS[kind];
  const external = kind === 'github' || kind === 'linkedin';

  const body = (
    <>
      <span aria-hidden="true" className="fx-ring shrink-0">
        <span className="flex size-12 items-center justify-center rounded-full bg-background text-foreground">
          <Icon className="size-5" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg font-semibold">
          <LocalizedText value={item.data.label} />
        </span>
        <span dir="ltr" className="block truncate text-start font-mono text-[0.8125rem] text-muted">
          {kind === 'phone'
            ? phoneShown
              ? value
              : '••• •••• ••••'
            : kind === 'email'
              ? value
              : shortUrl(value)}
        </span>
      </span>
    </>
  );
  const shell = 'fx-card fx-scan flex h-full items-center gap-4 rounded-3xl p-5 sm:p-6';

  if (kind === 'phone') {
    // The number is not in the page until the visitor asks for it, so scrapers do not collect it.
    return phoneShown ? (
      <a href={`tel:${value.replace(/[^+\d]/g, '')}`} className={shell}>
        {body}
      </a>
    ) : (
      <button
        type="button"
        onClick={() => {
          setPhoneShown(true);
        }}
        aria-label={t.contact.showPhone}
        className={`${shell} w-full text-start`}
      >
        {body}
        <span className="shrink-0 rounded-full border border-border-strong px-3 py-1 text-xs font-medium">
          {t.contact.showPhone}
        </span>
      </button>
    );
  }
  return (
    <a
      href={kind === 'email' ? `mailto:${value}` : value}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={shell}
    >
      {body}
      {external ? <span className="sr-only"> ({t.contact.opensInNewTab})</span> : null}
    </a>
  );
}

/** Download the CV: the same look as the channel cards. */
function CvCard() {
  const t = useDictionary();
  const { cvUrl } = useSiteSettings();
  return (
    <a
      href={cvHref(cvUrl)}
      download={CV_DOWNLOAD_NAME}
      className="fx-card fx-scan flex items-center gap-4 rounded-3xl p-5 sm:p-6"
    >
      <span aria-hidden="true" className="fx-ring shrink-0">
        <span className="flex size-12 items-center justify-center rounded-full bg-background text-foreground">
          <FileDown className="size-5" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg font-semibold">{t.about.downloadCv}</span>
        <span className="block text-[0.8125rem] text-muted">{t.contact.cvHint}</span>
      </span>
    </a>
  );
}

/** Contact: one icon card per channel, then the CV download. The phone number stays hidden until "Show phone number" is used. */
export function ContactPage() {
  const t = useDictionary();
  const links = useContent('contact_link');
  const items = ORDER.flatMap((kind) => (links.data ?? []).filter((l) => l.data.kind === kind));

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-4xl py-10">
      <PageMeta page={t.nav.contact} metaKey="contact" />
      <h1 id="page-title" className="fx-title mb-3 font-display text-3xl font-bold sm:text-4xl">
        {t.nav.contact}
      </h1>
      <p className="mb-8 text-muted">{t.contact.intro}</p>
      <DataState
        query={links}
        isEmpty={items.length === 0}
        skeleton={<Skeleton className="h-40" />}
      >
        <ul className="grid gap-5 sm:grid-cols-2">
          {items.map((item, index) => (
            <li key={item.id}>
              <Reveal delay={(index % 2) * 0.06} className="h-full">
                <ContactCard item={item} />
              </Reveal>
            </li>
          ))}
        </ul>
      </DataState>
      <Reveal delay={0.12} className="mt-5">
        <CvCard />
      </Reveal>
    </section>
  );
}
