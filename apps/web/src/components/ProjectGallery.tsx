import type { PublicMedia } from '@portfolio/types';
import { Button, cn, usePreferences } from '@portfolio/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDictionary } from '../i18n';
import { format } from '../i18n/format';
import { LazyImage } from './LazyImage';

/**
 * Browse a project's screenshots: a large picture with previous/next buttons, a counter and a strip of thumbnails.
 * Works with the mouse, the keyboard (arrow keys; they follow the reading direction, so they flip in Arabic) and
 * by swiping on a touch screen. With one screenshot the controls disappear; with none, nothing is shown.
 */
export function ProjectGallery({ media, title }: { media: PublicMedia[]; title: string }) {
  const t = useDictionary();
  const { dir } = usePreferences();
  const [index, setIndex] = useState(0);
  const strip = useRef<HTMLUListElement>(null);
  const swipeStart = useRef<number | null>(null);
  const total = media.length;
  const current = media[Math.min(index, Math.max(total - 1, 0))];

  const go = useCallback(
    (to: number) => {
      if (total > 0) setIndex(((to % total) + total) % total); // wraps around at both ends
    },
    [total],
  );
  const alt = (position: number) =>
    format(t.projects.screenshotAlt, { n: position + 1, total, title });

  // Load the neighbors ahead of time so moving feels instant, and keep the chosen thumbnail in view.
  useEffect(() => {
    for (const offset of [1, -1]) {
      const neighbor = media[(index + offset + total) % total];
      if (neighbor && total > 1) new Image().src = neighbor.previewUrl;
    }
    strip.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [index, media, total]);

  if (!current) return null;
  const forwardKey = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const backKey = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  const several = total > 1;

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={t.projects.screenshots}
      tabIndex={several ? 0 : -1}
      className="space-y-3 rounded-2xl outline-offset-4"
      onKeyDown={(event) => {
        if (!several) return;
        if (event.key === forwardKey) go(index + 1);
        else if (event.key === backKey) go(index - 1);
        else if (event.key === 'Home') go(0);
        else if (event.key === 'End') go(total - 1);
        else return;
        event.preventDefault();
      }}
      onPointerDown={(event) => {
        swipeStart.current = event.clientX;
      }}
      onPointerUp={(event) => {
        const start = swipeStart.current;
        swipeStart.current = null;
        if (!several || start === null || Math.abs(event.clientX - start) < 50) return;
        const movedTowardEnd = event.clientX < start; // dragging left reveals the next picture in English
        go(index + ((dir === 'rtl' ? !movedTowardEnd : movedTowardEnd) ? 1 : -1));
      }}
    >
      <div className="relative overflow-hidden rounded-2xl border border-border bg-background">
        <LazyImage
          key={current.id}
          src={current.previewUrl}
          alt={alt(index)}
          priority
          fit="contain"
          className="aspect-[16/10] bg-background"
        />
        {several ? (
          <>
            <Button
              variant="secondary"
              size="icon"
              aria-label={t.projects.previous}
              onClick={() => {
                go(index - 1);
              }}
              className="absolute start-3 top-1/2 size-10 -translate-y-1/2 bg-background/80 backdrop-blur"
            >
              <ChevronLeft aria-hidden="true" className="rtl:-scale-x-100" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label={t.projects.next}
              onClick={() => {
                go(index + 1);
              }}
              className="absolute end-3 top-1/2 size-10 -translate-y-1/2 bg-background/80 backdrop-blur"
            >
              <ChevronRight aria-hidden="true" className="rtl:-scale-x-100" />
            </Button>
            <p
              aria-live="polite"
              className="absolute bottom-3 end-3 rounded-full bg-background/80 px-3 py-1 font-mono text-xs backdrop-blur"
            >
              {format(t.projects.counter, { n: index + 1, total })}
            </p>
          </>
        ) : null}
      </div>

      {several ? (
        <ul ref={strip} className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {media.map((item, position) => (
            <li key={item.id} className="shrink-0">
              <button
                type="button"
                aria-label={alt(position)}
                aria-current={position === index ? 'true' : undefined}
                onClick={() => {
                  go(position);
                }}
                className={cn(
                  'block w-24 overflow-hidden rounded-lg border-2 transition-[border-color,opacity]',
                  position === index
                    ? 'border-primary'
                    : 'border-border opacity-70 hover:opacity-100',
                )}
              >
                <LazyImage src={item.thumbUrl} alt="" className="aspect-video" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
