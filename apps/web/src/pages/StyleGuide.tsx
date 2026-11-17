import { Button, Input, LanguageSwitcher, PaletteSwitcher, ThemeToggle } from '@portfolio/ui';
import { PALETTES, THEMES } from '@portfolio/types';
import { CursorDiagnostics } from '../effects/CursorDiagnostics';
import { PageMeta } from '../PageMeta';
import { useDictionary } from '../i18n';

const TOKENS = [
  ['background', 'bg-background'],
  ['surface', 'bg-surface'],
  ['foreground', 'bg-foreground'],
  ['muted', 'bg-muted'],
  ['primary', 'bg-primary'],
  ['secondary', 'bg-secondary'],
  ['ring', 'bg-ring'],
  ['border-strong', 'bg-border-strong'],
] as const;

function Swatches() {
  return (
    <ul className="grid grid-cols-4 gap-x-4 gap-y-3">
      {TOKENS.map(([name, cls]) => (
        <li key={name} className="text-center text-[11px] text-muted">
          <div className={`${cls} mb-1 h-10 rounded-lg border border-border`} />
          {name}
        </li>
      ))}
    </ul>
  );
}

function Sample() {
  const t = useDictionary();
  const s = t.styleguide;
  return (
    <div className="space-y-5">
      <h3 className="font-display text-3xl font-semibold">{s.sample}</h3>
      <p className="max-w-prose text-muted">{s.body}</p>
      <p dir="ltr" lang="en" className="font-mono text-sm">
        <span className="text-secondary">const</span>{' '}
        <span className="text-primary">portfolio</span> = {'{ '}
        <span className="text-muted">build</span>: <span className="text-secondary">true</span>
        {' }'};
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button>{s.primary}</Button>
        <Button variant="secondary">{s.secondary}</Button>
        <Button variant="outline">{s.outline}</Button>
        <Button variant="ghost">{s.ghost}</Button>
        <Button disabled>{s.disabled}</Button>
      </div>
      <label className="block max-w-xs text-sm">
        <span className="mb-1 block text-muted">{s.field}</span>
        <Input placeholder={s.placeholder} />
      </label>
      <div className="fx-card max-w-xs rounded-2xl p-5" tabIndex={0}>
        <h4 className="font-display text-lg font-semibold">{s.cardTitle}</h4>
        <p className="mt-1 text-sm text-muted">{s.cardBody}</p>
      </div>
    </div>
  );
}

export function StyleGuide() {
  const t = useDictionary();
  return (
    <>
      <PageMeta page={t.styleguide.title} />
      <div className="mx-auto max-w-6xl space-y-12">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-bold">{t.styleguide.title}</h1>
            <p className="text-muted">{t.styleguide.intro}</p>
          </div>
          <div className="flex items-center gap-3">
            <PaletteSwitcher labels={t.palette} />
            <ThemeToggle labels={t.theme} />
            <LanguageSwitcher labels={t.language} />
          </div>
        </header>

        <section aria-labelledby="live">
          <h2 id="live" className="mb-4 font-display text-xl font-semibold">
            {t.styleguide.typography}
          </h2>
          <Sample />
        </section>

        <section aria-labelledby="cursor" className="space-y-3">
          <h2 id="cursor" className="font-display text-xl font-semibold">
            Cursor check
          </h2>
          <CursorDiagnostics />
        </section>

        <section aria-labelledby="combos" className="space-y-6">
          <h2 id="combos" className="font-display text-xl font-semibold">
            {t.styleguide.combos}
          </h2>
          <div className="grid gap-6 lg:grid-cols-2">
            {THEMES.flatMap((theme) =>
              PALETTES.map((palette) => (
                <section
                  key={`${theme}-${palette}`}
                  data-theme={theme}
                  data-palette={palette}
                  aria-label={`${theme} ${palette}`}
                  className="space-y-4 rounded-2xl border border-border bg-background p-6 text-foreground"
                >
                  <p className="font-mono text-xs text-muted">
                    {theme} / {palette}
                  </p>
                  <Swatches />
                  <Sample />
                </section>
              )),
            )}
          </div>
        </section>

        <section
          aria-labelledby="ar"
          dir="rtl"
          lang="ar"
          className="rounded-2xl border border-border bg-surface p-6"
        >
          <h2 id="ar" className="mb-3 font-display text-xl font-semibold">
            {t.styleguide.typography} · العربية
          </h2>
          <p className="max-w-prose">{ar_sample}</p>
        </section>
      </div>
    </>
  );
}

const ar_sample =
  'نبني تجارب رقمية واضحة وجميلة، مع خطوط عربية حديثة تبقى مقروءة في الوضعين الفاتح والداكن.';
