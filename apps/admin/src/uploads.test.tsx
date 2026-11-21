// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { uploadTransport, validateFile } from './api/uploads';
import { clearSession } from './auth/session';
import { fakeApi, renderAdmin, signIn, stubMatchMedia } from './test-utils';

const L = (en: string, ar = '') => ({ en, ar });
let api: ReturnType<typeof fakeApi>;
const put = vi.fn<(url: string, file: Blob, onProgress: (n: number) => void) => Promise<void>>();
const original = uploadTransport.put;

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  stubMatchMedia();
  api = fakeApi();
  vi.stubGlobal('fetch', api.fetch);
  put.mockReset();
  put.mockImplementation((_url, _file, onProgress) => {
    onProgress(0.5);
    return Promise.resolve();
  });
  uploadTransport.put = put;
  signIn();
});
afterEach(() => {
  cleanup();
  clearSession();
  uploadTransport.put = original;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const project = (over: Record<string, unknown> = {}) => ({
  title: L('Site', 'موقع'),
  shortDescription: L('S', 'ق'),
  description: L('L', 'ط'),
  status: 'completed',
  categories: [],
  technologies: [],
  features: [],
  role: L(''),
  challenges: L(''),
  githubUrl: 'https://github.com/x/y',
  liveDemoUrl: 'https://example.com',
  featured: false,
  screenshotIds: [],
  ...over,
});
const png = (name = 'shot.png') => new File(['x'], name, { type: 'image/png' });
const chooseScreenshots = async (...files: File[]) => {
  const input = (await screen.findByText('Add screenshots'))
    .closest('div')
    ?.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files } });
};
/** Seeds a finished screenshot that already belongs to the project. */
function seedShot(entryId: string, name: string) {
  const id = crypto.randomUUID();
  api.uploads.set(id, {
    id,
    entryId,
    kind: 'project_screenshot',
    status: 'ready',
    mimeType: 'image/png',
    sizeBytes: 10,
    width: 1600,
    height: 900,
    sortOrder: 0,
    originalFilename: name,
    createdAt: 'x',
    previewUrl: `https://cdn.test/${id}/preview.webp`,
    thumbUrl: `https://cdn.test/${id}/thumb.webp`,
    replacesId: null,
  });
  return id;
}
const shotNames = () =>
  screen
    .getAllByRole('listitem')
    .map((li) => li.textContent)
    .filter((t) => /^\d+\./.test(t.trim()) || /\d\.\s/.test(t));

describe('validateFile', () => {
  it('accepts pictures and refuses everything else with a plain reason', () => {
    expect(validateFile({ type: 'image/png', size: 100 }, 'project_screenshot')).toBeNull();
    expect(validateFile({ type: 'image/gif', size: 100 }, 'project_screenshot')).toMatch(
      /PNG, JPEG or WebP/,
    );
    expect(validateFile({ type: 'image/svg+xml', size: 100 }, 'certificate_image')).toMatch(
      /PNG, JPEG or WebP/,
    );
    expect(validateFile({ type: 'application/pdf', size: 100 }, 'project_screenshot')).toMatch(
      /original certificate file/,
    );
    expect(validateFile({ type: 'application/pdf', size: 100 }, 'certificate_file')).toBeNull();
    expect(validateFile({ type: 'image/png', size: 0 }, 'project_screenshot')).toMatch(/empty/);
    expect(
      validateFile({ type: 'image/png', size: 11 * 1024 * 1024 }, 'project_screenshot'),
    ).toMatch(/10 MB/);
    expect(
      validateFile({ type: 'application/pdf', size: 16 * 1024 * 1024 }, 'certificate_file'),
    ).toMatch(/15 MB/);
  });
});

describe('the CV file', () => {
  const pdf = (name = 'My CV.pdf') => new File(['%PDF-1.7'], name, { type: 'application/pdf' });

  it('only takes a PDF of up to 5 MB', () => {
    expect(validateFile({ type: 'application/pdf', size: 100 }, 'cv_file')).toBeNull();
    expect(validateFile({ type: 'image/png', size: 100 }, 'cv_file')).toMatch(/must be a PDF/);
    expect(validateFile({ type: 'application/pdf', size: 0 }, 'cv_file')).toMatch(/empty/);
    expect(validateFile({ type: 'application/pdf', size: 6 * 1024 * 1024 }, 'cv_file')).toMatch(
      /5 MB/,
    );
  });

  it('asks for the draft to be saved first, then saves the chosen file as the CV', async () => {
    renderAdmin('/settings/cv');
    expect(await screen.findByText(/Press “Save draft” first/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);
    const input = (await screen.findByText('Choose your CV'))
      .closest('div')
      ?.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [pdf()] } });
    expect(await screen.findByText('My CV.pdf')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => {
      const saved = api.calls
        .filter((c) => c.method === 'PUT' && c.path.startsWith('/api/drafts/'))
        .at(-1);
      const uploadId = (saved?.body as { data: { uploadId: string } }).data.uploadId;
      expect(api.uploads.get(uploadId)?.kind).toBe('cv_file');
    });
  });
});

describe('project screenshots', () => {
  it('asks for the draft to be saved first when the project is new', async () => {
    renderAdmin('/content/projects/new');
    expect(
      await screen.findByText(/Save the draft first\. Then you can add screenshots/),
    ).toBeTruthy();
  });

  it('uploads several screenshots in the three steps and adds them to the project in order', async () => {
    const entry = api.add('project', project());
    renderAdmin(`/content/projects/${entry.id}`);
    await chooseScreenshots(png('first.png'), png('second.png'));
    await screen.findByAltText('Screenshot 2');
    expect(put).toHaveBeenCalledTimes(2);
    expect(put.mock.calls[0]?.[0]).toMatch(/^memory:\/\/upload\//);
    const steps = api.calls
      .filter((c) => c.path.startsWith('/api/uploads'))
      .map((c) => `${c.method} ${c.path.replace(/[0-9a-f-]{36}/, ':id')}`);
    expect(steps).toEqual(
      expect.arrayContaining(['POST /api/uploads', 'POST /api/uploads/:id/complete']),
    );
    expect(screen.getByText('You have unsaved changes.')).toBeTruthy(); // the list is part of the draft
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);
    const saved = api.calls
      .filter((c) => c.method === 'PUT' && c.path.startsWith('/api/drafts/'))
      .at(-1);
    const idsSaved = (saved?.body as { data: { screenshotIds: string[] } }).data.screenshotIds;
    expect(idsSaved).toHaveLength(2);
    const names = [...api.uploads.values()]
      .filter((u) => idsSaved.includes(u.id))
      .map((u) => u.originalFilename);
    expect(names).toEqual(['first.png', 'second.png']);
  });

  it('refuses a wrong file type or a too-large file before sending anything', async () => {
    const entry = api.add('project', project());
    renderAdmin(`/content/projects/${entry.id}`);
    const big = png('huge.png');
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    await chooseScreenshots(new File(['x'], 'anim.gif', { type: 'image/gif' }), big);
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.map((a) => a.textContent).join(' ')).toMatch(/PNG, JPEG or WebP/);
    expect(alerts.map((a) => a.textContent).join(' ')).toMatch(/10 MB/);
    expect(api.calls.some((c) => c.method === 'POST' && c.path === '/api/uploads')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss message for anim.gif' }));
    expect(screen.queryByText('anim.gif')).toBeNull();
  });

  it("shows the server's reason when the real file is not what it claims, and adds nothing", async () => {
    const entry = api.add('project', project());
    renderAdmin(`/content/projects/${entry.id}`);
    await chooseScreenshots(png('bad-file.png'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/not the type it claims to be/);
    expect(screen.queryByAltText('Screenshot 1')).toBeNull();
    expect(screen.queryByText('You have unsaved changes.')).toBeNull();
  });

  it('cleans up and explains when sending the file to storage fails', async () => {
    put.mockRejectedValueOnce(
      new Error('The upload could not reach the server. Check your connection.'),
    );
    const entry = api.add('project', project());
    renderAdmin(`/content/projects/${entry.id}`);
    await chooseScreenshots(png());
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not reach the server/);
    await waitFor(() => {
      expect(
        api.calls.some((c) => c.method === 'DELETE' && c.path.startsWith('/api/uploads/')),
      ).toBe(true);
    });
    expect(api.uploads.size).toBe(0);
  });

  it('puts screenshots in a new order with the move buttons', async () => {
    const entry = api.add('project', project());
    const [a, b, c] = [
      seedShot(entry.id, 'a.png'),
      seedShot(entry.id, 'b.png'),
      seedShot(entry.id, 'c.png'),
    ];
    entry.draft = { ...(entry.draft ?? {}), screenshotIds: [a, b, c] };
    renderAdmin(`/content/projects/${entry.id}`);
    await screen.findByAltText('Screenshot 3');
    expect(
      screen.getByRole('button', { name: 'Move screenshot 1 earlier' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(
      screen.getByRole('button', { name: 'Move screenshot 3 later' }).hasAttribute('disabled'),
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Move screenshot 3 earlier' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);
    const saved = api.calls
      .filter((call) => call.method === 'PUT' && call.path.startsWith('/api/drafts/'))
      .at(-1);
    expect((saved?.body as { data: { screenshotIds: string[] } }).data.screenshotIds).toEqual([
      a,
      c,
      b,
    ]);
    expect(shotNames().length).toBeGreaterThan(0);
  });

  it('removes a screenshot only after confirming, deleting its files', async () => {
    const entry = api.add('project', project());
    const [a, b] = [seedShot(entry.id, 'a.png'), seedShot(entry.id, 'b.png')];
    entry.draft = { ...(entry.draft ?? {}), screenshotIds: [a, b] };
    renderAdmin(`/content/projects/${entry.id}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove screenshot 1' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/permanently deleted/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.uploads.has(a)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Remove screenshot 1' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete screenshot' }),
    );
    await waitFor(() => {
      expect(api.uploads.has(a)).toBe(false);
    });
    expect(api.uploads.has(b)).toBe(true);
    await waitFor(() => {
      expect(screen.queryByAltText('Screenshot 2')).toBeNull();
    });
  });

  it('replaces a screenshot and keeps its place in the order', async () => {
    const entry = api.add('project', project());
    const [a, b] = [seedShot(entry.id, 'a.png'), seedShot(entry.id, 'b.png')];
    entry.draft = { ...(entry.draft ?? {}), screenshotIds: [a, b] };
    renderAdmin(`/content/projects/${entry.id}`);
    const label = (await screen.findByText('Replace screenshot 1')).closest('label') as HTMLElement;
    fireEvent.change(label.querySelector('input') as HTMLInputElement, {
      target: { files: [png('new-a.png')] },
    });
    await waitFor(() => {
      expect(api.uploads.has(a)).toBe(false);
    }); // the server removed the old one
    fireEvent.click(await screen.findByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);
    const replaceCall = api.calls.find((c) => c.method === 'POST' && c.path === '/api/uploads');
    expect((replaceCall?.body as { replaceId: string }).replaceId).toBe(a);
    const saved = api.calls
      .filter((call) => call.method === 'PUT' && call.path.startsWith('/api/drafts/'))
      .at(-1);
    const ids = (saved?.body as { data: { screenshotIds: string[] } }).data.screenshotIds;
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(b);
    expect(ids[0]).not.toBe(a);
  });

  it('opens the private original through a short-lived link', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const entry = api.add('project', project());
    const a = seedShot(entry.id, 'a.png');
    entry.draft = { ...(entry.draft ?? {}), screenshotIds: [a] };
    renderAdmin(`/content/projects/${entry.id}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Open original of screenshot 1' }));
    await waitFor(() => {
      expect(open).toHaveBeenCalledWith(
        `https://signed.test/${a}`,
        '_blank',
        'noopener,noreferrer',
      );
    });
  });

  it('shows a missing file as such, and it can still be removed from the list', async () => {
    const entry = api.add('project', project());
    entry.draft = { ...(entry.draft ?? {}), screenshotIds: [crypto.randomUUID()] };
    renderAdmin(`/content/projects/${entry.id}`);
    expect(await screen.findByText('This file is missing')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove screenshot 1' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete screenshot' }),
    );
    await waitFor(() => {
      expect(screen.queryByText('This file is missing')).toBeNull();
    });
    expect(api.calls.some((c) => c.method === 'DELETE' && c.path.startsWith('/api/uploads/'))).toBe(
      false,
    ); // nothing to delete
  });

  it('has no automated accessibility violations with screenshots on the page', async () => {
    const entry = api.add('project', project());
    const a = seedShot(entry.id, 'a.png');
    entry.draft = { ...(entry.draft ?? {}), screenshotIds: [a] };
    const { container } = renderAdmin(`/content/projects/${entry.id}`);
    await screen.findByAltText('Screenshot 1');
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});

describe('certificate files', () => {
  const certificate = () => ({
    title: L('Cert', 'ش'),
    issuer: L('Issuer', 'ج'),
    issueDate: '2025-01-01',
  });
  const seedImage = (
    entryId: string,
    kind: 'certificate_image' | 'certificate_file',
    name: string,
    mime = 'image/png',
  ) => {
    const id = crypto.randomUUID();
    api.uploads.set(id, {
      id,
      entryId,
      kind,
      status: 'ready',
      mimeType: mime,
      sizeBytes: 2048,
      width: mime === 'application/pdf' ? null : 800,
      height: mime === 'application/pdf' ? null : 600,
      sortOrder: 0,
      originalFilename: name,
      createdAt: 'x',
      previewUrl: mime === 'application/pdf' ? null : `https://cdn.test/${id}/preview.webp`,
      thumbUrl: mime === 'application/pdf' ? null : `https://cdn.test/${id}/thumb.webp`,
      replacesId: null,
    });
    return id;
  };

  it('asks for the draft to be saved first when the certificate is new', async () => {
    renderAdmin('/content/certificates/new');
    expect(
      await screen.findByText(/Save the draft first\. Then you can add the certificate image/),
    ).toBeTruthy();
  });

  it("adds the picture visitors see and saves its id as the certificate's upload", async () => {
    const entry = api.add('certificate', certificate());
    renderAdmin(`/content/certificates/${entry.id}`);
    const input = (await screen.findByText('Choose certificate image'))
      .closest('div')
      ?.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [png('cert.png')] } });
    await screen.findByAltText('Certificate preview');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);
    const saved = api.calls
      .filter((c) => c.method === 'PUT' && c.path.startsWith('/api/drafts/'))
      .at(-1);
    const uploadId = (saved?.body as { data: { uploadId: string } }).data.uploadId;
    expect(api.uploads.get(uploadId)?.kind).toBe('certificate_image');
  });

  it('refuses a PDF in the picture slot but accepts it as the private original', async () => {
    const entry = api.add('certificate', certificate());
    renderAdmin(`/content/certificates/${entry.id}`);
    const image = (await screen.findByText('Choose certificate image'))
      .closest('div')
      ?.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(image, {
      target: { files: [new File(['%PDF'], 'wrong-slot.pdf', { type: 'application/pdf' })] },
    });
    expect((await screen.findAllByRole('alert'))[0]?.textContent).toMatch(
      /original certificate file/,
    );

    const original = screen
      .getByText('Add original file')
      .closest('div')
      ?.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(original, {
      target: { files: [new File(['%PDF'], 'c.pdf', { type: 'application/pdf' })] },
    });
    expect(await screen.findByText('c.pdf')).toBeTruthy(); // only the accepted file is listed
    expect(screen.getByText(/Visitors never see or download it/)).toBeTruthy();
    const uploaded = [...api.uploads.values()].find((u) => u.kind === 'certificate_file');
    expect(uploaded?.mimeType).toBe('application/pdf');
  });

  it('removes the picture after confirming and clears it from the certificate', async () => {
    const entry = api.add('certificate', certificate());
    const imageId = seedImage(entry.id, 'certificate_image', 'cert.png');
    entry.draft = { ...(entry.draft ?? {}), uploadId: imageId };
    renderAdmin(`/content/certificates/${entry.id}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove the certificate image' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete file' }),
    );
    await waitFor(() => {
      expect(api.uploads.has(imageId)).toBe(false);
    });
    expect(await screen.findByText('Choose certificate image')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);
    const saved = api.calls
      .filter((c) => c.method === 'PUT' && c.path.startsWith('/api/drafts/'))
      .at(-1);
    expect((saved?.body as { data: Record<string, unknown> }).data['uploadId']).toBeUndefined();
  });

  it('replaces the picture, lists and opens the private original, and deletes it after confirming', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const entry = api.add('certificate', certificate());
    const imageId = seedImage(entry.id, 'certificate_image', 'cert.png');
    const pdfId = seedImage(entry.id, 'certificate_file', 'scan.pdf', 'application/pdf');
    entry.draft = { ...(entry.draft ?? {}), uploadId: imageId };
    renderAdmin(`/content/certificates/${entry.id}`);

    const replace = (await screen.findByText('Replace the certificate image')).closest(
      'label',
    ) as HTMLElement;
    fireEvent.change(replace.querySelector('input') as HTMLInputElement, {
      target: { files: [png('new.png')] },
    });
    await waitFor(() => {
      expect(api.uploads.has(imageId)).toBe(false);
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Open scan.pdf' }));
    await waitFor(() => {
      expect(open).toHaveBeenCalledWith(
        `https://signed.test/${pdfId}`,
        '_blank',
        'noopener,noreferrer',
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Delete scan.pdf' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete file' }),
    );
    await waitFor(() => {
      expect(api.uploads.has(pdfId)).toBe(false);
    });
  });
});
