import { useState } from 'react';
import { useContent } from '../api/queries';
import { DataState, Skeleton } from '../components/DataState';
import { ProjectCard } from '../components/ProjectCard';
import { ProjectDetails } from '../components/ProjectDetails';
import { Reveal } from '../components/Reveal';
import { useDictionary } from '../i18n';
import { PageMeta } from '../PageMeta';

/** The projects gallery. (Filters, sorting and Load More come next.) */
export function ProjectsPage() {
  const t = useDictionary();
  const projects = useContent('project');
  const [openId, setOpenId] = useState<string | null>(null);
  const selected = projects.data?.find((p) => p.id === openId);

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-6xl py-10">
      <PageMeta page={t.nav.projects} />
      <h1 id="page-title" className="fx-title mb-8 font-display text-3xl font-bold sm:text-4xl">
        {t.nav.projects}
      </h1>
      <DataState
        query={projects}
        isEmpty={projects.data?.length === 0}
        skeleton={
          <div className="grid gap-6 md:grid-cols-2">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        }
      >
        <ul className="grid items-stretch gap-6 md:grid-cols-2">
          {projects.data?.map((item, index) => (
            <li key={item.id}>
              <Reveal delay={Math.min(index, 3) * 0.06} className="h-full">
                <ProjectCard
                  item={item}
                  onOpen={() => {
                    setOpenId(item.id);
                  }}
                />
              </Reveal>
            </li>
          ))}
        </ul>
      </DataState>
      <ProjectDetails
        item={selected}
        open={selected !== undefined}
        onOpenChange={(open) => {
          if (!open) setOpenId(null);
        }}
      />
    </section>
  );
}
