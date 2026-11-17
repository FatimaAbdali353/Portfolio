import { cn } from '@portfolio/ui';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useContent } from '../api/queries';
import { DataState, Skeleton } from '../components/DataState';
import { Reveal } from '../components/Reveal';
import { techIcon } from '../components/techIcons';
import { useDictionary } from '../i18n';
import { LocalizedText } from '../i18n/localized';
import { PageMeta } from '../PageMeta';

/** Skills: a category list at the start edge and a grid of logos. No percentages or levels (spec): a skill is either listed or it is not. */
export function SkillsPage() {
  const t = useDictionary();
  const categories = useContent('skill_category');
  const skills = useContent('skill');
  const [chosen, setChosen] = useState<string | null>(null);

  const ordered = [...(categories.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  const groups = ordered
    .map((category) => ({
      category,
      skills: (skills.data ?? [])
        .filter((skill) => skill.data.categoryId === category.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    }))
    .filter((group) => group.skills.length > 0);
  const shown = chosen ? groups.filter((group) => group.category.id === chosen) : groups;
  const query = categories.isError ? categories : skills;

  const choose = (id: string | null, label: ReactNode) => (
    <li key={id ?? 'all'}>
      <button
        type="button"
        aria-pressed={chosen === id}
        onClick={() => {
          setChosen(id);
        }}
        className={cn(
          'w-full rounded-xl border-2 px-4 py-2 text-start text-sm font-medium',
          chosen === id ? 'fx-neon' : 'fx-lit fx-lit-border text-foreground',
        )}
      >
        {label}
      </button>
    </li>
  );

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-6xl py-10">
      <PageMeta page={t.nav.skills} metaKey="skills" />
      <h1 id="page-title" className="fx-title mb-8 font-display text-3xl font-bold sm:text-4xl">
        {t.nav.skills}
      </h1>
      <DataState
        query={{
          isPending: categories.isPending || skills.isPending,
          isError: categories.isError || skills.isError,
          refetch: () => query.refetch(),
        }}
        isEmpty={groups.length === 0}
        skeleton={<Skeleton className="h-72" />}
      >
        <div className="grid gap-8 lg:grid-cols-[14rem_1fr]">
          <nav aria-label={t.skills.categories}>
            <ul className="flex flex-wrap gap-2 lg:flex-col">
              {choose(null, t.skills.all)}
              {groups.map(({ category }) =>
                choose(category.id, <LocalizedText value={category.data.name} />),
              )}
            </ul>
          </nav>
          <div className="space-y-10">
            {shown.map(({ category, skills: list }) => (
              <section key={category.id} aria-labelledby={`cat-${category.id}`}>
                <h2
                  id={`cat-${category.id}`}
                  className="mb-4 font-display text-lg font-semibold text-foreground"
                >
                  <LocalizedText value={category.data.name} />
                </h2>
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
                  {list.map((skill, index) => {
                    const Icon = techIcon(skill.data.icon);
                    return (
                      <li key={skill.id}>
                        <Reveal delay={Math.min(index, 5) * 0.04} className="h-full">
                          <div
                            dir="ltr"
                            className="fx-card flex h-full flex-col items-center gap-3 rounded-2xl p-5 text-center"
                          >
                            <Icon aria-hidden="true" className="size-9 text-primary" />
                            <span className="font-mono text-[0.8125rem]">{skill.data.name}</span>
                          </div>
                        </Reveal>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </DataState>
    </section>
  );
}
