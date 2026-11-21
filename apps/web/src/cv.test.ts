import { describe, expect, it } from 'vitest';
import { CV_FILE, cvHref } from './cv';

describe('where the Download CV buttons point', () => {
  it('uses the built-in CV until one is published from the dashboard', () => {
    expect(cvHref(undefined)).toBe(CV_FILE);
  });

  it('uses the published CV and asks storage to send it as a download with the right name', () => {
    expect(cvHref('https://cdn.example/previews/cv/e1/u1.pdf')).toBe(
      'https://cdn.example/previews/cv/e1/u1.pdf?download=Fatima_Hasan_CV.pdf',
    );
  });
});
