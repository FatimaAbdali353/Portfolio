import { describe, expect, it } from 'vitest';
import { TYPES } from './config';
import { buildPayload } from './payload';

describe('saving a project', () => {
  const fields = TYPES.project.fields({});

  it('no longer has a Live demo field on the form, and a new project does not start with one', () => {
    expect(fields.map((f) => f.name)).not.toContain('liveDemoUrl');
    expect(TYPES.project.blank()).not.toHaveProperty('liveDemoUrl');
    expect(fields.map((f) => f.name)).toContain('githubUrl');
  });

  it('removes the old Live demo link from a project that still has one', () => {
    const saved = buildPayload(fields, {
      githubUrl: ' https://github.com/x/y ',
      liveDemoUrl: 'https://example.com',
    });
    expect(saved).not.toHaveProperty('liveDemoUrl');
    expect(saved['githubUrl']).toBe('https://github.com/x/y');
  });
});
