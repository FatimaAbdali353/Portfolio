import { cn } from '@portfolio/ui';
import type { LucideIcon } from 'lucide-react';
import { Code, Heart, Lightbulb, Target } from 'lucide-react';
import type { PublicItem } from '../api/client';
import { LocalizedText } from '../i18n/localized';

type Kind = PublicItem<'about_card'>['data']['kind'];

/** The four card kinds, in the order they appear on the About page. */
export const ABOUT_KINDS: readonly Kind[] = ['technologies', 'interests', 'goals', 'fun_facts'];

const ICONS: Record<Kind, LucideIcon> = {
  technologies: Code,
  interests: Heart,
  goals: Target,
  fun_facts: Lightbulb,
};

/** One short info card (technologies, interests, goals or fun facts) with a gradient icon badge. */
export function AboutCard({
  item,
  className,
}: {
  item: PublicItem<'about_card'>;
  className?: string;
}) {
  const Icon = ICONS[item.data.kind];
  return (
    <article
      className={cn('fx-card fx-scan flex h-full flex-col gap-3 rounded-3xl p-5 sm:p-6', className)}
    >
      <header className="flex items-center gap-3">
        <span aria-hidden="true" className="fx-ring shrink-0">
          <span className="flex size-10 items-center justify-center rounded-full bg-background text-foreground">
            <Icon className="size-[1.125rem]" />
          </span>
        </span>
        <h3 className="font-display text-lg font-semibold leading-snug">
          <LocalizedText value={item.data.title} />
        </h3>
      </header>
      <p className="whitespace-pre-line text-[0.95rem] leading-relaxed text-foreground/90">
        <LocalizedText value={item.data.body} />
      </p>
    </article>
  );
}
