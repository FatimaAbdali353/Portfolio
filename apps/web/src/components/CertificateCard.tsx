import { Button, usePreferences } from '@portfolio/ui';
import { Award } from 'lucide-react';
import type { PublicItem } from '../api/client';
import { useDictionary } from '../i18n';
import { formatMonthYear } from '../i18n/dates';
import { LocalizedText } from '../i18n/localized';
import { LazyImage } from './LazyImage';

/** A certificate card: a small picture (when there is one), title, issuer, date, and a button that opens the preview. */
export function CertificateCard({
  item,
  title,
  onOpen,
}: {
  item: PublicItem<'certificate'>;
  title: string;
  onOpen: () => void;
}) {
  const t = useDictionary();
  const { locale } = usePreferences();
  const { data } = item;
  const image = item.media[0];
  return (
    <article className="fx-card fx-scan flex h-full flex-col gap-4 rounded-3xl p-5 sm:p-6">
      {image ? (
        <LazyImage
          src={image.thumbUrl}
          alt=""
          width={image.width}
          height={image.height}
          className="rounded-2xl border border-border"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-border bg-background"
        >
          <span className="fx-ring">
            <span className="flex size-14 items-center justify-center rounded-full bg-background">
              <Award className="size-6" />
            </span>
          </span>
        </div>
      )}
      <div className="min-w-0 space-y-1">
        <h3 className="font-display text-lg font-semibold leading-snug">
          <LocalizedText value={data.title} />
        </h3>
        <p className="text-[0.9rem] text-muted">
          <LocalizedText value={data.issuer} />
        </p>
        <p dir="auto" className="font-mono text-[0.8125rem] text-muted">
          {formatMonthYear(data.issueDate, locale)}
        </p>
      </div>
      <Button
        onClick={onOpen}
        aria-label={`${t.certificates.viewCertificate}: ${title}`}
        className="mt-auto h-11 w-full rounded-xl"
      >
        {t.certificates.viewCertificate}
      </Button>
    </article>
  );
}
