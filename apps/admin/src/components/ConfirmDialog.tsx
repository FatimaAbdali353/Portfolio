import * as Dialog from '@radix-ui/react-dialog';
import { Button, Input } from '@portfolio/ui';
import { useState } from 'react';

/** A small yes/no pop-up (focus stays inside, Esc cancels). Use it before anything that is hard to undo. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onCancel,
  busy = false,
  typeToConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  /** For dangerous actions: the exact word that must be typed before the button works. */
  typeToConfirm?: string;
}) {
  const [typed, setTyped] = useState('');
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setTyped('');
          onCancel();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-background/80 backdrop-blur-sm" />
        <Dialog.Content className="fx-card fixed inset-x-0 top-1/2 z-[100] mx-auto w-[min(92vw,28rem)] -translate-y-1/2 space-y-4 rounded-3xl p-6 outline-none">
          <Dialog.Title className="font-display text-xl font-bold">{title}</Dialog.Title>
          <Dialog.Description className="text-muted">{description}</Dialog.Description>
          {typeToConfirm ? (
            <div className="space-y-1.5">
              <label htmlFor="type-to-confirm" className="block text-sm font-medium">
                Type {typeToConfirm} to continue
              </label>
              <Input
                id="type-to-confirm"
                autoComplete="off"
                value={typed}
                onChange={(event) => {
                  setTyped(event.target.value);
                }}
              />
            </div>
          ) : null}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setTyped('');
                onConfirm();
              }}
              disabled={busy || (typeToConfirm !== undefined && typed !== typeToConfirm)}
            >
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
