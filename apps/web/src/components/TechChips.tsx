import { useDictionary } from '../i18n';
import { techIcon } from './techIcons';

/**
 * Technology chips: outlined pills with the technology's logo and name. Names stay left-to-right in Arabic so
 * code-like names (C#, .NET) read correctly.
 */
export function TechChips({
  technologies,
}: {
  technologies: readonly { name: string; icon?: string | undefined }[];
}) {
  const t = useDictionary();
  if (technologies.length === 0) return null;
  return (
    <ul aria-label={t.projects.technologies} className="flex flex-wrap gap-2.5">
      {technologies.map((tech) => {
        const Icon = techIcon(tech.icon);
        return (
          <li
            key={tech.name}
            dir="ltr"
            className="inline-flex items-center gap-2 rounded-full border border-border-strong px-3 py-1 font-mono text-[0.8125rem]"
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {tech.name}
          </li>
        );
      })}
    </ul>
  );
}
