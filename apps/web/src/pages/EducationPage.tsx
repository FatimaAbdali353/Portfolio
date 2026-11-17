import { useContent } from '../api/queries';
import { DataState, Skeleton } from '../components/DataState';
import { EducationCard } from '../components/EducationCard';
import { Timeline } from '../components/Timeline';
import { newestFirst } from '../components/experienceMeta';
import { useDictionary } from '../i18n';
import { PageMeta } from '../PageMeta';

/** Education as a timeline, newest first (same style as Experience). */
export function EducationPage() {
  const t = useDictionary();
  const education = useContent('education');
  const items = [...(education.data ?? [])].sort((a, b) => newestFirst(a.data, b.data));

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-4xl py-10">
      <PageMeta page={t.nav.education} metaKey="education" />
      <h1 id="page-title" className="fx-title mb-10 font-display text-3xl font-bold sm:text-4xl">
        {t.nav.education}
      </h1>
      <DataState
        query={education}
        isEmpty={items.length === 0}
        skeleton={<Skeleton className="h-72" />}
      >
        <Timeline items={items}>{(item) => <EducationCard item={item} />}</Timeline>
      </DataState>
    </section>
  );
}
