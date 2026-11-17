import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '@portfolio/ui';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useDictionary } from '../i18n';

/**
 * An accessible pop-up. Radix handles the hard parts: focus stays inside, Esc and a click outside close it,
 * the page behind stops scrolling, and screen readers hear the title. The close button sits at the end edge
 * (right in English, left in Arabic).
 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const t = useDictionary();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fx-overlay fixed inset-0 z-[90] bg-background/80 backdrop-blur-sm" />
        <Dialog.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className="fx-dialog fx-card fixed inset-x-0 top-1/2 z-[100] mx-auto max-h-[88dvh] w-[min(92vw,56rem)] -translate-y-1/2 overflow-y-auto rounded-3xl p-5 outline-none sm:p-8"
        >
          <Dialog.Title className="pe-12 font-display text-xl font-bold sm:text-2xl">
            {title}
          </Dialog.Title>
          {description ? (
            <Dialog.Description className="mt-1 text-muted">{description}</Dialog.Description>
          ) : null}
          <div className="mt-5">{children}</div>
          <Dialog.Close asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.content.close}
              className="absolute end-3 top-3"
            >
              <X aria-hidden="true" />
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
