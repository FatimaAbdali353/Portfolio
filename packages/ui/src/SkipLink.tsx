import { cn } from './cn';

/** First focusable element on every page: lets keyboard users jump past the navigation. */
export function SkipLink({ label, targetId = 'main' }: { label: string; targetId?: string }) {
  return (
    <a
      href={`#${targetId}`}
      className={cn(
        'sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100]',
        'focus:rounded-full focus:bg-primary focus:px-5 focus:py-3 focus:font-medium focus:text-primary-foreground',
      )}
    >
      {label}
    </a>
  );
}
