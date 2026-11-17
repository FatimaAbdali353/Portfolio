import { useState } from 'react';
import { useContent } from '../api/queries';
import { CertificateCard } from '../components/CertificateCard';
import { CertificatePreview } from '../components/CertificatePreview';
import { DataState, Skeleton } from '../components/DataState';
import { Reveal } from '../components/Reveal';
import { useDictionary } from '../i18n';
import { useLocalizedString } from '../i18n/localized';
import { PageMeta } from '../PageMeta';

/** Certificates as a gallery, newest first. A card opens a preview pop-up. */
export function CertificatesPage() {
  const t = useDictionary();
  const text = useLocalizedString();
  const certificates = useContent('certificate');
  const [openId, setOpenId] = useState<string | null>(null);
  const items = [...(certificates.data ?? [])].sort(
    (a, b) => b.data.issueDate.localeCompare(a.data.issueDate) || a.sortOrder - b.sortOrder,
  );
  const selected = items.find((item) => item.id === openId);

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-6xl py-10">
      <PageMeta page={t.nav.certificates} metaKey="certificates" />
      <h1 id="page-title" className="fx-title mb-8 font-display text-3xl font-bold sm:text-4xl">
        {t.nav.certificates}
      </h1>
      <DataState
        query={certificates}
        isEmpty={items.length === 0}
        skeleton={
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        }
      >
        <ul className="grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => (
            <li key={item.id}>
              <Reveal delay={(index % 3) * 0.06} className="h-full">
                <CertificateCard
                  item={item}
                  title={text(item.data.title)}
                  onOpen={() => {
                    setOpenId(item.id);
                  }}
                />
              </Reveal>
            </li>
          ))}
        </ul>
      </DataState>
      <CertificatePreview
        item={selected}
        open={selected !== undefined}
        onOpenChange={(open) => {
          if (!open) setOpenId(null);
        }}
      />
    </section>
  );
}
