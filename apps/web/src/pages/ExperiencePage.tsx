import { useContent } from '../api/queries';
import { DataState, Skeleton } from '../components/DataState';
import { ExperienceCard } from '../components/ExperienceCard';
import { newestFirst } from '../components/experienceMeta';
import { Timeline } from '../components/Timeline';
import { useDictionary } from '../i18n';
import { PageMeta } from '../PageMeta';

/** A vertical timeline, newest first. Each experience is a milestone on the line, with a glowing node. */
export function ExperiencePage() {
  const t = useDictionary();
  const experience = useContent('experience');
  const items = [...(experience.data ?? [])].sort((a, b) => newestFirst(a.data, b.data));

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-4xl py-10">
      <PageMeta page={t.nav.experience} metaKey="experience" />
      <h1 id="page-title" className="fx-title mb-10 font-display text-3xl font-bold sm:text-4xl">
        {t.nav.experience}
      </h1>
      <DataState
        query={experience}
        isEmpty={items.length === 0}
        skeleton={<Skeleton className="h-72" />}
      >
        <Timeline items={items}>{(item) => <ExperienceCard item={item} />}</Timeline>
      </DataState>
    </section>
  );
}
