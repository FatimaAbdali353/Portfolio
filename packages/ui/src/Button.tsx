import { Slot } from '@radix-ui/react-slot';
import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

/** The neon-outline look (glow, lift, breathing edge) lives in theme.css so it follows palette, theme, direction and reduced motion. */
export const buttonVariants = cva(
  'fx-lift inline-flex items-center justify-center gap-2 rounded-full font-medium disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'fx-neon',
        outline: 'fx-neon fx-neon-2',
        secondary: 'fx-lit fx-lit-border bg-surface text-foreground',
        ghost: 'fx-lit text-foreground',
      },
      size: {
        // min-h (not h): one line looks exactly as before, but a label that has to wrap grows the button instead of spilling out of it.
        sm: 'min-h-9 px-4 py-1.5 text-[0.8125rem]',
        md: 'min-h-11 px-6 py-2 text-sm',
        lg: 'min-h-12 px-8 py-2.5 text-base',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. a router link) with button styling. */
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      {...(asChild ? {} : { type: type ?? 'button' })}
      {...props}
    />
  );
}
