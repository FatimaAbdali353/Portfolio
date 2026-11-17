import type { ContentType } from '@portfolio/types';
import { Button } from '@portfolio/ui';
import { useState } from 'react';
import { useContent } from '../api/queries';
import { DataState } from '../components/DataState';
import { LazyImage } from '../components/LazyImage';
import { Modal } from '../components/Modal';
import { Reveal } from '../components/Reveal';
import { LocalizedText } from '../i18n/localized';

const TYPES: ContentType[] = [
  'project',
  'experience',
  'skill',
  'skill_category',
  'certificate',
  'education',
  'about_card',
  'contact_link',
  'site_setting',
];

function Count({ type }: { type: ContentType }) {
  const query = useContent(type);
  return (
    <li className="flex items-center justify-between gap-4 border-b border-border py-1.5">
      <span className="font-mono text-sm">{type}</span>
      <span>{query.isPending ? '…' : query.isError ? 'error' : query.data.length}</span>
    </li>
  );
}

/** Review page (development only): shows that content loads, in both languages, with every state handled. */
export function ContentCheck() {
  const projects = useContent('project');
  const experience = useContent('experience');
  const [open, setOpen] = useState<string | null>(null);
  const selected = projects.data?.find((p) => p.id === open);

  return (
    <div className="mx-auto max-w-5xl space-y-12">
      <title>Content check</title>
      <h1 className="font-display text-4xl font-bold">Content check</h1>

      <section aria-labelledby="counts" className="space-y-3">
        <h2 id="counts" className="font-display text-xl font-semibold">
          Published items
        </h2>
        <ul className="max-w-sm">
          {TYPES.map((type) => (
            <Count key={type} type={type} />
          ))}
        </ul>
      </section>

      <section aria-labelledby="projects" className="space-y-4">
        <h2 id="projects" className="font-display text-xl font-semibold">
          Projects (open one for the pop-up)
        </h2>
        <DataState query={projects} isEmpty={projects.data?.length === 0}>
          <ul className="grid gap-5 sm:grid-cols-2">
            {projects.data?.map((p, index) => (
              <li key={p.id}>
                <Reveal delay={index * 0.05}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(p.id);
                    }}
                    className="fx-card w-full overflow-hidden rounded-2xl text-start"
                  >
                    {p.media[0] ? (
                      <LazyImage
                        src={p.media[0].thumbUrl}
                        alt=""
                        width={p.media[0].width}
                        height={p.media[0].height}
                        className="aspect-video"
                      />
                    ) : null}
                    <div className="space-y-1 p-4">
                      <h3 className="font-display text-lg font-semibold">
                        <LocalizedText value={p.data.title} />
                      </h3>
                      <p className="text-sm text-muted">
                        <LocalizedText value={p.data.shortDescription} />
                      </p>
                    </div>
                  </button>
                </Reveal>
              </li>
            ))}
          </ul>
        </DataState>
      </section>

      <section aria-labelledby="experience" className="space-y-4">
        <h2 id="experience" className="font-display text-xl font-semibold">
          Experience
        </h2>
        <DataState query={experience} isEmpty={experience.data?.length === 0}>
          <ul className="space-y-3">
            {experience.data?.map((e) => (
              <li key={e.id} className="fx-card rounded-2xl p-4">
                <p className="font-semibold">
                  <LocalizedText value={e.data.role} /> ·{' '}
                  <LocalizedText value={e.data.organization} />
                </p>
                <p className="text-sm text-muted">
                  {e.data.startDate} → {e.data.endDate ?? '…'}
                </p>
              </li>
            ))}
          </ul>
        </DataState>
      </section>

      <Modal
        open={selected !== undefined}
        onOpenChange={(next) => {
          if (!next) setOpen(null);
        }}
        title={selected ? selected.data.title.en || selected.data.title.ar : ''}
      >
        {selected ? (
          <div className="space-y-4">
            {selected.media[0] ? (
              <LazyImage
                src={selected.media[0].previewUrl}
                alt=""
                width={selected.media[0].width}
                height={selected.media[0].height}
                className="rounded-2xl"
                priority
              />
            ) : null}
            <p>
              <LocalizedText value={selected.data.description} />
            </p>
            <Button asChild>
              <a href={selected.data.githubUrl} target="_blank" rel="noreferrer">
                GitHub
              </a>
            </Button>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
