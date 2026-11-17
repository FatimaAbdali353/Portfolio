import { cn } from '@portfolio/ui';
import { Upload } from 'lucide-react';
import { useId, useRef, useState } from 'react';

/** A drop area that also works as a normal "choose files" button (keyboard and screen-reader friendly). */
export function FileDrop({
  label,
  hint,
  accept,
  multiple = false,
  disabled = false,
  onFiles,
}: {
  label: string;
  hint: string;
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (list: FileList | null) => {
    const files = list ? [...list] : [];
    if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1));
  };
  return (
    <div
      onDragOver={(event) => {
        if (disabled) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => {
        setOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        if (!disabled) take(event.dataTransfer.files);
      }}
      className={cn(
        'rounded-2xl border-2 border-dashed border-border-strong p-5 text-center transition-colors',
        over && 'border-primary bg-surface',
        disabled && 'opacity-60',
      )}
    >
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          take(event.target.files);
          event.target.value = ''; // choosing the same file again must work
        }}
      />
      <label
        htmlFor={id}
        className={cn(
          'fx-lit fx-lit-border inline-flex cursor-pointer items-center gap-2 rounded-full border-2 bg-surface px-5 py-2 text-sm font-medium',
          disabled && 'pointer-events-none',
        )}
      >
        <Upload aria-hidden="true" className="size-4" />
        {label}
      </label>
      <p className="mt-2 text-sm text-muted">{hint}</p>
    </div>
  );
}
