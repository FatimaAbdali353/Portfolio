import type { LucideIcon } from 'lucide-react';
import { Briefcase, GraduationCap, HandHeart, Laptop, Wrench } from 'lucide-react';

type ExperienceType =
  'employment' | 'internship' | 'volunteering' | 'freelance' | 'academic' | 'practical';

const ICONS: Record<ExperienceType, LucideIcon> = {
  employment: Briefcase,
  internship: Briefcase,
  volunteering: HandHeart,
  freelance: Laptop,
  academic: GraduationCap,
  practical: Wrench,
};

/** The circular badge icon for an experience; a briefcase when no type was chosen. */
export function experienceIcon(type: ExperienceType | undefined): LucideIcon {
  return type ? ICONS[type] : Briefcase;
}

/** Newest first: by start date, then by end date (a role still going counts as the latest). */
export function newestFirst<T extends { startDate: string; endDate?: string | undefined }>(
  a: T,
  b: T,
): number {
  return (
    b.startDate.localeCompare(a.startDate) ||
    (b.endDate ?? '9999').localeCompare(a.endDate ?? '9999')
  );
}
