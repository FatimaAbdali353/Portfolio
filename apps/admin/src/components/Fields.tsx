import type { Localized } from '@portfolio/types';
import { TECH_ICON_KEYS } from '@portfolio/types';
import { Button, Input, Textarea, cn } from '@portfolio/ui';
import { Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { useEntries } from '../api/hooks';
import type { Field } from '../content/config';
import { describeEntry } from '../content/describe';

const selectClass =
  'fx-field h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-foreground';

const asLocalized = (value: unknown): Localized => {
  const v = (value ?? {}) as Partial<Localized>;
  return { en: typeof v.en === 'string' ? v.en : '', ar: typeof v.ar === 'string' ? v.ar : '' };
};
const asString = (value: unknown): string => (typeof value === 'string' ? value : '');

/** Label, help text and the server's problems for one field. Single inputs use a <label>, groups use a <fieldset>. */
function Shell({
  field,
  errors,
  group,
  children,
  htmlFor,
}: {
  field: Field;
  errors: string[];
  group?: boolean;
  htmlFor?: string;
  children: ReactNode;
}) {
  const helpId = useId();
  const errorId = useId();
  const describedBy = [field.help ? helpId : '', errors.length ? errorId : '']
    .filter(Boolean)
    .join(' ');
  const body = (
    <>
      {field.help ? (
        <p id={helpId} className="text-sm text-muted">
          {field.help}
        </p>
      ) : null}
      <div aria-describedby={describedBy || undefined} className="space-y-2">
        {children}
      </div>
      {errors.length ? (
        <ul
          id={errorId}
          className="space-y-0.5 text-sm text-red-500 dark:text-red-400"
          data-field-error={field.name}
        >
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </>
  );
  return group ? (
    <fieldset className="space-y-2">
      <legend className={cn('mb-1 text-sm font-medium', field.kind === 'checkbox' && 'sr-only')}>
        {field.label}
      </legend>
      {body}
    </fieldset>
  ) : (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="block text-sm font-medium">
        {field.label}
      </label>
      {body}
    </div>
  );
}

function LocalizedInput({
  id,
  value,
  onChange,
  rows,
}: {
  id: string;
  value: Localized;
  onChange: (value: Localized) => void;
  rows?: number | undefined;
}) {
  const multiline = rows !== undefined && rows > 1;
  const missing = (value.en.trim() === '') !== (value.ar.trim() === '');
  const pane = (lang: 'en' | 'ar', label: string) => {
    const props = {
      id: `${id}-${lang}`,
      value: value[lang],
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      'aria-label': label,
      onChange: (event: { target: { value: string } }) => {
        onChange({ ...value, [lang]: event.target.value });
      },
    } as const;
    return (
      <div className="space-y-1">
        <span className="text-xs font-medium text-muted" aria-hidden="true">
          {label}
        </span>
        {multiline ? <Textarea rows={rows} {...props} /> : <Input {...props} />}
      </div>
    );
  };
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        {pane('en', 'English')}
        {pane('ar', 'Arabic')}
      </div>
      {missing ? (
        <p
          role="note"
          data-missing-translation
          className="text-sm text-amber-600 dark:text-amber-400"
        >
          {value.en.trim() === '' ? 'English' : 'Arabic'} is still empty. Visitors will see a "not
          available" note in that language.
        </p>
      ) : null}
    </>
  );
}

function TagsInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const [raw, setRaw] = useState(value.join(', '));
  return (
    <Input
      id={id}
      value={raw}
      onChange={(event) => {
        setRaw(event.target.value);
        onChange(
          event.target.value
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
        );
      }}
    />
  );
}

function ReferenceSelect({
  id,
  field,
  value,
  onChange,
}: {
  id: string;
  field: Extract<Field, { kind: 'reference' }>;
  value: string;
  onChange: (value: string) => void;
}) {
  const entries = useEntries(field.refType);
  return (
    <select
      id={id}
      className={selectClass}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    >
      <option value="">Choose…</option>
      {entries.data?.map((entry) => (
        <option key={entry.id} value={entry.id}>
          {describeEntry(entry).title}
        </option>
      ))}
    </select>
  );
}

/** Renders one field of the edit form according to its description in content/config.ts. */
export function FieldRenderer({
  field,
  value,
  onChange,
  errors = [],
}: {
  field: Field;
  value: unknown;
  onChange: (value: unknown) => void;
  errors?: string[];
}) {
  const id = useId();
  switch (field.kind) {
    case 'text':
    case 'url':
      return (
        <Shell field={field} errors={errors} htmlFor={id}>
          <Input
            id={id}
            type={field.kind === 'url' ? 'url' : 'text'}
            value={asString(value)}
            onChange={(e) => {
              onChange(e.target.value);
            }}
            {...(field.kind === 'text' && field.placeholder
              ? { placeholder: field.placeholder }
              : {})}
          />
        </Shell>
      );
    case 'date':
    case 'month':
      return (
        <Shell field={field} errors={errors} htmlFor={id}>
          <Input
            id={id}
            type={field.kind}
            value={asString(value)}
            onChange={(e) => {
              onChange(e.target.value);
            }}
            className="max-w-xs"
          />
        </Shell>
      );
    case 'select':
      return (
        <Shell field={field} errors={errors} htmlFor={id}>
          <select
            id={id}
            className={cn(selectClass, 'max-w-xs')}
            value={asString(value)}
            onChange={(e) => {
              onChange(e.target.value);
            }}
          >
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Shell>
      );
    case 'checkbox':
      return (
        <Shell field={field} errors={errors} group>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={value === true}
              onChange={(e) => {
                onChange(e.target.checked);
              }}
              className="size-4 accent-[var(--primary)]"
            />
            {field.label}
          </label>
        </Shell>
      );
    case 'tags':
      return (
        <Shell field={field} errors={errors} htmlFor={id}>
          <TagsInput
            id={id}
            value={Array.isArray(value) ? (value as string[]) : []}
            onChange={onChange}
          />
        </Shell>
      );
    case 'localized':
      return (
        <Shell field={field} errors={errors} group>
          <LocalizedInput
            id={id}
            value={asLocalized(value)}
            rows={field.rows}
            onChange={onChange}
          />
        </Shell>
      );
    case 'localizedList': {
      const rows = Array.isArray(value) ? (value as unknown[]).map(asLocalized) : [];
      return (
        <Shell field={field} errors={errors} group>
          <ul className="space-y-3">
            {rows.map((row, index) => (
              <li key={index} className="flex items-start gap-2">
                <div className="flex-1 space-y-2">
                  <LocalizedInput
                    id={`${id}-${String(index)}`}
                    value={row}
                    onChange={(next) => {
                      onChange(rows.map((r, i) => (i === index ? next : r)));
                    }}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${field.label} row ${String(index + 1)}`}
                  onClick={() => {
                    onChange(rows.filter((_, i) => i !== index));
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              onChange([...rows, { en: '', ar: '' }]);
            }}
          >
            <Plus aria-hidden="true" className="size-4" /> Add row
          </Button>
        </Shell>
      );
    }
    case 'technologies': {
      const rows = (Array.isArray(value) ? (value as { name?: string; icon?: string }[]) : []).map(
        (row) => ({ name: row.name ?? '', icon: row.icon ?? '' }),
      );
      return (
        <Shell field={field} errors={errors} group>
          <ul className="space-y-2">
            {rows.map((row, index) => (
              <li key={index} className="flex flex-wrap items-center gap-2">
                <Input
                  aria-label={`Technology ${String(index + 1)} name`}
                  value={row.name}
                  className="min-w-40 flex-1"
                  onChange={(e) => {
                    onChange(
                      rows.map((r, i) => (i === index ? { ...r, name: e.target.value } : r)),
                    );
                  }}
                />
                <select
                  aria-label={`Technology ${String(index + 1)} logo`}
                  className={cn(selectClass, 'w-44')}
                  value={row.icon}
                  onChange={(e) => {
                    onChange(
                      rows.map((r, i) => (i === index ? { ...r, icon: e.target.value } : r)),
                    );
                  }}
                >
                  <option value="">No logo</option>
                  {TECH_ICON_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {key}
                    </option>
                  ))}
                </select>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove technology ${String(index + 1)}`}
                  onClick={() => {
                    onChange(rows.filter((_, i) => i !== index));
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              onChange([...rows, { name: '', icon: '' }]);
            }}
          >
            <Plus aria-hidden="true" className="size-4" /> Add technology
          </Button>
        </Shell>
      );
    }
    case 'reference':
      return (
        <Shell field={field} errors={errors} htmlFor={id}>
          <ReferenceSelect id={id} field={field} value={asString(value)} onChange={onChange} />
        </Shell>
      );
  }
}
