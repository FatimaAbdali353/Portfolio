import { Button } from '@portfolio/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '../api/queries';
import { DataState, Skeleton } from '../components/DataState';
import { ProjectCard } from '../components/ProjectCard';
import { ProjectDetails } from '../components/ProjectDetails';
import { ProjectFilters } from '../components/ProjectFilters';
import type { SortMode } from '../components/projectList';
import {
  filterByCategory,
  PAGE_SIZE,
  projectCategories,
  sortProjects,
} from '../components/projectList';
import { Reveal } from '../components/Reveal';
import { useDictionary } from '../i18n';
import { format } from '../i18n/format';
import { PageMeta } from '../PageMeta';

/** The projects gallery: category filter, sorting, and "Load more" in steps of six. */
export function ProjectsPage() {
  const t = useDictionary();
  const projects = useContent('project');
  const [openId, setOpenId] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [sort, setSort] = useState<SortMode>('featured');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const list = useRef<HTMLUListElement>(null);
  const focusFrom = useRef<number | null>(null);

  const all = projects.data;
  const categories = useMemo(() => projectCategories(all ?? []), [all]);
  const shown = useMemo(
    () => sortProjects(filterByCategory(all ?? [], category), sort),
    [all, category, sort],
  );
  const page = shown.slice(0, visible);
  const selected = all?.find((p) => p.id === openId);

  // After "Load more", keyboard and screen-reader users land on the first new card instead of being left behind.
  useEffect(() => {
    if (focusFrom.current === null) return;
    const first = list.current?.children[focusFrom.current]?.querySelector('button');
    focusFrom.current = null;
    first?.focus();
  }, [visible]);

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-6xl py-10">
      <PageMeta page={t.nav.projects} metaKey="projects" />
      <h1 id="page-title" className="fx-title mb-8 font-display text-3xl font-bold sm:text-4xl">
        {t.nav.projects}
      </h1>
      <DataState
        query={projects}
        isEmpty={all?.length === 0}
        skeleton={
          <div className="grid gap-6 md:grid-cols-2">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        }
      >
        <ProjectFilters
          categories={categories}
          category={category}
          onCategory={(next) => {
            setCategory(next);
            setVisible(PAGE_SIZE);
          }}
          sort={sort}
          onSort={(next) => {
            setSort(next);
            setVisible(PAGE_SIZE);
          }}
        />
        {shown.length === 0 ? (
          <p className="py-10 text-center text-muted">{t.projects.noMatches}</p>
        ) : (
          <ul ref={list} className="grid items-stretch gap-6 md:grid-cols-2">
            {page.map((item, index) => (
              <li key={item.id}>
                <Reveal delay={((index % PAGE_SIZE) % 2) * 0.06} className="h-full">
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
        )}
        <p role="status" className="mt-8 text-center text-sm text-muted">
          {shown.length > 0
            ? format(t.projects.showing, { shown: page.length, total: shown.length })
            : ''}
        </p>
        {page.length < shown.length ? (
          <div className="mt-4 flex justify-center">
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                focusFrom.current = page.length;
                setVisible((count) => count + PAGE_SIZE);
              }}
            >
              {t.projects.loadMore}
            </Button>
          </div>
        ) : null}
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
