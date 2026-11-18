import { Button, usePreferences } from '@portfolio/ui';
import { ExternalLink } from 'lucide-react';
import type { PublicItem } from '../api/client';
import { useDictionary } from '../i18n';
import { format } from '../i18n/format';
import { formatMonthYear } from '../i18n/dates';
import { LocalizedText, useLocalizedString } from '../i18n/localized';
import { LazyImage } from './LazyImage';
import { Modal } from './Modal';

/**
 * The certificate in a pop-up: the large preview picture, who issued it and when, and a Verify button only when the
 * owner gave a verification link. There is deliberately no download of the original file.
 */
export function CertificatePreview({
  item,
  open,
  onOpenChange,
}: {
  item: PublicItem<'certificate'> | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useDictionary();
  const { locale } = usePreferences();
  const text = useLocalizedString();
  if (!item) return null;
  const { data } = item;
  const title = text(data.title) || t.content.notTranslated;
  const image = item.media[0];
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title}>
      <div className="space-y-6">
        {image ? (
          <LazyImage
            src={image.previewUrl}
            alt={format(t.certificates.preview, { title })}
            width={image.width}
            height={image.height}
            fit="contain"
            priority
            className="rounded-2xl border border-border"
          />
        ) : (
          <p className="text-muted">{t.certificates.noImage}</p>
        )}
        <dl className="grid gap-4 text-[0.95rem] sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted">{t.certificates.issuedBy}</dt>
            <dd className="font-medium">
              <LocalizedText value={data.issuer} />
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted">{t.certificates.issued}</dt>
            <dd dir="auto" className="font-medium">
              {formatMonthYear(data.issueDate, locale)}
            </dd>
          </div>
          {data.credentialId ? (
            <div>
              <dt className="text-sm text-muted">{t.certificates.credentialId}</dt>
              <dd dir="ltr" className="font-mono text-[0.9rem]">
                {data.credentialId}
              </dd>
            </div>
          ) : null}
        </dl>
        {data.verificationUrl ? (
          <Button asChild variant="outline">
            <a href={data.verificationUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden="true" className="size-4 rtl:-scale-x-100" />
              {t.certificates.verify}
              <span className="sr-only"> ({t.certificates.opensInNewTab})</span>
            </a>
          </Button>
        ) : null}
      </div>
    </Modal>
  );
}
