import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from './cn';

const field =
  'fx-field w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-foreground placeholder:text-muted disabled:opacity-50';

/** Text field. The border warms on hover and glows while focused (see .fx-field in theme.css). */
export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(field, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(field, 'min-h-28', className)} {...props} />;
}
