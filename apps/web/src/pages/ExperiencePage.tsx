import { useContent } from '../api/queries';
import { DataState, Skeleton } from '../components/DataState';
import { ExperienceCard } from '../components/ExperienceCard';
import { newestFirst } from '../components/experienceMeta';
import { Reveal } from '../components/Reveal';
import { useDictionary } from '../i18n';
import { PageMeta } from '../PageMeta';

/** A vertical timeline, newest first. Each experience is a milestone on the line, with a glowing node. */
export function ExperiencePage() {
  const t = useDictionary();
  const experience = useContent('experience');
  const items = [...(experience.data ?? [])].sort((a, b) => newestFirst(a.data, b.data));

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-4xl py-10">
      <PageMeta page={t.nav.experience} />
      <h1 id="page-title" className="fx-title mb-10 font-display text-3xl font-bold sm:text-4xl">
        {t.nav.experience}
      </h1>
      <DataState
        query={experience}
        isEmpty={items.length === 0}
        skeleton={<Skeleton className="h-72" />}
      >
        <ol className="relative space-y-8">
          {/* The line, at the start edge (left in English, right in Arabic). */}
          <span
            aria-hidden="true"
            className="absolute inset-y-2 start-[0.6rem] w-px bg-gradient-to-b from-primary/70 via-secondary/50 to-transparent"
          />
          {items.map((item, index) => (
            <li key={item.id} className="relative ps-10 sm:ps-12">
              <span
                aria-hidden="true"
                className="fx-ring absolute start-0 top-9 size-[1.35rem]"
                style={{ boxShadow: '0 0 12px rgb(var(--glow) / var(--glow-a))' }}
              >
                <span className="block size-full rounded-full bg-background" />
              </span>
              <Reveal delay={Math.min(index, 3) * 0.06}>
                <ExperienceCard item={item} />
              </Reveal>
            </li>
          ))}
        </ol>
      </DataState>
    </section>
  );
}
