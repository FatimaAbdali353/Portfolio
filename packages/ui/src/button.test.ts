import { describe, expect, it } from 'vitest';
import { buttonVariants } from './Button';

describe('button sizes', () => {
  it('have a minimum height, never a fixed one, so a label that has to wrap makes the button taller instead of spilling out of it', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const classes = buttonVariants({ size }).split(' ');
      expect(classes.some((c) => /^min-h-\d/.test(c))).toBe(true);
      expect(classes.some((c) => /^h-\d/.test(c))).toBe(false);
    }
  });
});
