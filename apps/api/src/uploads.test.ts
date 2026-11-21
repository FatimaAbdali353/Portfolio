/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call -- tests read untyped JSON response bodies */
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { json, setup, validProject } from './test-helpers';

const png = (width = 3000, height = 2000) =>
  sharp({ create: { width, height, channels: 3, background: '#3366ff' } })
    .png()
    .toBuffer();

type Harness = ReturnType<typeof setup>;

async function newProject(h: Harness): Promise<string> {
  return (await json(await h.call('POST', '/api/drafts', { type: 'project', data: validProject })))
    .id;
}
async function newCertificate(h: Harness): Promise<string> {
  const data = {
    title: { en: 'C', ar: 'ش' },
    issuer: { en: 'I', ar: 'ج' },
    issueDate: '2026-01-01',
  };
  return (await json(await h.call('POST', '/api/drafts', { type: 'certificate', data }))).id;
}

/** Steps 1 and 2 with the "browser upload" simulated by writing straight into fake storage. */
async function upload(
  h: Harness,
  body: Record<string, unknown>,
  bytes: Buffer,
  opts: { skipUpload?: boolean } = {},
) {
  const started = await h.call('POST', '/api/uploads', {
    filename: 'file.png',
    mimeType: 'image/png',
    sizeBytes: bytes.length,
    ...body,
  });
  if (started.status !== 201) return { started, done: started, id: '' };
  const data = await json(started);
  const path = (data.signedUrl as string).replace('memory://upload/', '');
  if (!opts.skipUpload) h.files.set(path, bytes);
  const done = await h.call('POST', `/api/uploads/${data.upload.id}/complete`);
  return { started, done, id: data.upload.id as string, path };
}

describe('uploads: happy path', () => {
  it('verifies the file, builds optimized previews and keeps the original private', async () => {
    const h = setup();
    const entryId = await newProject(h);
    const { started, done, path } = await upload(
      h,
      { kind: 'project_screenshot', entryId },
      await png(),
    );
    expect(started.status).toBe(201);
    expect(done.status).toBe(200);
    const rec = await json(done);
    expect(rec.status).toBe('ready');
    expect(rec.width).toBe(1600); // 3000 wide shrunk to the 1600 limit
    expect(rec.path).toBeUndefined(); // private storage path is never returned
    expect(rec.previewUrl).toContain('https://cdn.test/previews/project/');
    expect(h.files.has(path as string)).toBe(true); // original kept (private bucket)
    const preview = h.files.get(`previews/project/${entryId}/${rec.id}/preview.webp`);
    const thumb = h.files.get(`previews/project/${entryId}/${rec.id}/thumb.webp`);
    expect((await sharp(preview).metadata()).format).toBe('webp');
    expect((await sharp(thumb).metadata()).width).toBe(480);
  });

  it('strips hidden metadata (EXIF) from public previews', async () => {
    const h = setup();
    const entryId = await newProject(h);
    const withExif = await sharp({
      create: { width: 800, height: 600, channels: 3, background: '#fff' },
    })
      .jpeg()
      .withExif({ IFD0: { Copyright: 'private-owner-info' } })
      .toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();
    const { done } = await upload(
      h,
      { kind: 'project_screenshot', entryId, mimeType: 'image/jpeg' },
      withExif,
    );
    const rec = await json(done);
    const preview = h.files.get(`previews/project/${entryId}/${rec.id}/preview.webp`);
    expect((await sharp(preview).metadata()).exif).toBeUndefined();
  });

  it('visitors get public preview links for published screenshots and never the original', async () => {
    const h = setup();
    const entryId = await newProject(h);
    const { id } = await upload(h, { kind: 'project_screenshot', entryId }, await png(1000, 700));
    await h.call('PUT', `/api/drafts/${entryId}`, {
      data: { ...validProject, screenshotIds: [id] },
    });
    await h.call('POST', `/api/publish/${entryId}`);
    const res = await h.call('GET', '/api/content/project', undefined, null);
    const body = await res.text();
    const item = JSON.parse(body).items[0];
    expect(item.media).toHaveLength(1);
    expect(item.media[0].previewUrl).toContain('/preview.webp');
    expect(body).not.toContain('originals');
  });

  it('admin can open a private original only through a short-lived link', async () => {
    const h = setup();
    const entryId = await newProject(h);
    const { id } = await upload(h, { kind: 'project_screenshot', entryId }, await png(200, 100));
    expect((await h.call('GET', `/api/uploads/${id}/original`, undefined, null)).status).toBe(401);
    const link = await json(await h.call('GET', `/api/uploads/${id}/original`));
    expect(link.expiresIn).toBe(60);
    expect(link.url).toContain('signed');
  });
});

describe('uploads: certificates and PDFs', () => {
  it('accepts a PDF only as a certificate file, kept private with no public preview', async () => {
    const h = setup();
    const entryId = await newCertificate(h);
    const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n');
    const { done } = await upload(
      h,
      { kind: 'certificate_file', entryId, mimeType: 'application/pdf', filename: 'c.pdf' },
      pdf,
    );
    expect(done.status).toBe(200);
    const rec = await json(done);
    expect(rec.previewUrl).toBeNull();
    const asScreenshot = await h.call('POST', '/api/uploads', {
      kind: 'project_screenshot',
      entryId,
      filename: 'c.pdf',
      mimeType: 'application/pdf',
      sizeBytes: pdf.length,
    });
    expect(asScreenshot.status).toBe(422);
  });

  it('rejects a certificate attached to a project and vice versa', async () => {
    const h = setup();
    const projectId = await newProject(h);
    const res = await h.call('POST', '/api/uploads', {
      kind: 'certificate_image',
      entryId: projectId,
      filename: 'a.png',
      mimeType: 'image/png',
      sizeBytes: 10,
    });
    expect(res.status).toBe(422);
  });
});

describe('uploads: the CV', () => {
  const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n');
  const newCvSetting = async (h: Harness) =>
    (await json(await h.call('POST', '/api/drafts', { type: 'site_setting', data: { key: 'cv' } })))
      .id as string;
  const cv = { kind: 'cv_file', mimeType: 'application/pdf', filename: 'My CV.pdf' };

  it('gets a public copy and is handed to visitors once the setting is published', async () => {
    const h = setup();
    const entryId = await newCvSetting(h);
    const { done, id } = await upload(h, { ...cv, entryId }, pdf);
    expect(done.status).toBe(200);
    const rec = await json(done);
    expect(rec.previewUrl).toBe(`https://cdn.test/previews/cv/${entryId}/${id}.pdf`);
    expect(h.files.get(`previews/cv/${entryId}/${id}.pdf`)).toEqual(pdf);

    // Publishing without a CV chosen is refused; with one, visitors see the public address only.
    expect((await h.call('POST', `/api/publish/${entryId}`)).status).toBe(422);
    await h.call('PUT', `/api/drafts/${entryId}`, { data: { key: 'cv', uploadId: id } });
    expect((await h.call('POST', `/api/publish/${entryId}`)).status).toBe(200);
    const body = await (await h.call('GET', '/api/content/site_setting', undefined, null)).text();
    const item = JSON.parse(body).items[0];
    expect(item.media[0].previewUrl).toBe(`https://cdn.test/previews/cv/${entryId}/${id}.pdf`);
    expect(body).not.toContain('originals');
  });

  it('replacing the CV removes the old public copy', async () => {
    const h = setup();
    const entryId = await newCvSetting(h);
    const first = await upload(h, { ...cv, entryId }, pdf);
    const second = await upload(h, { ...cv, entryId, replaceId: first.id }, pdf);
    expect(second.done.status).toBe(200);
    expect(h.files.has(`previews/cv/${entryId}/${first.id}.pdf`)).toBe(false);
    expect(h.files.has(`previews/cv/${entryId}/${second.id}.pdf`)).toBe(true);
  });

  it('must be a PDF, under 5 MB, and belong to the CV setting', async () => {
    const h = setup();
    const entryId = await newCvSetting(h);
    const asImage = await h.call('POST', '/api/uploads', {
      kind: 'cv_file',
      entryId,
      filename: 'cv.png',
      mimeType: 'image/png',
      sizeBytes: 100,
    });
    expect(asImage.status).toBe(422);
    const tooBig = await h.call('POST', '/api/uploads', {
      ...cv,
      entryId,
      sizeBytes: 6 * 1024 * 1024,
    });
    expect(tooBig.status).toBe(422);
    const wrongOwner = await h.call('POST', '/api/uploads', {
      ...cv,
      entryId: await newProject(h),
      sizeBytes: pdf.length,
    });
    expect(wrongOwner.status).toBe(422);
    const notReallyPdf = await upload(h, { ...cv, entryId }, Buffer.from('not a pdf at all'));
    expect(notReallyPdf.done.status).toBe(422);
  });
});

describe('uploads: validation', () => {
  it('rejects a file that is not what it claims to be and cleans it up', async () => {
    const h = setup();
    const entryId = await newProject(h);
    const fake = Buffer.from('<html><script>alert(1)</script></html>');
    const { done, path } = await upload(h, { kind: 'project_screenshot', entryId }, fake);
    expect(done.status).toBe(422);
    expect((await json(done)).error.code).toBe('invalid_file');
    expect(h.files.has(path as string)).toBe(false); // removed from storage
    expect((await json(await h.call('GET', '/api/uploads'))).items).toHaveLength(0);
  });

  it('rejects an image with a valid header but corrupt data', async () => {
    const h = setup();
    const entryId = await newProject(h);
    const broken = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(200, 7)]);
    const { done } = await upload(h, { kind: 'project_screenshot', entryId }, broken);
    expect(done.status).toBe(422);
  });

  it('rejects oversized declarations, bad kinds and unknown entries', async () => {
    const h = setup();
    const entryId = await newProject(h);
    const big = await h.call('POST', '/api/uploads', {
      kind: 'project_screenshot',
      entryId,
      filename: 'a.png',
      mimeType: 'image/png',
      sizeBytes: 11 * 1024 * 1024,
    });
    expect(big.status).toBe(422);
    const badKind = await h.call('POST', '/api/uploads', {
      kind: 'avatar',
      entryId,
      filename: 'a.png',
      mimeType: 'image/png',
      sizeBytes: 10,
    });
    expect(badKind.status).toBe(400);
    const svg = await h.call('POST', '/api/uploads', {
      kind: 'project_screenshot',
      entryId,
      filename: 'a.svg',
      mimeType: 'image/svg+xml',
      sizeBytes: 10,
    });
    expect(svg.status).toBe(400);
    const unknown = await h.call('POST', '/api/uploads', {
      kind: 'project_screenshot',
      entryId: '00000000-0000-4000-8000-0000000000ff',
      filename: 'a.png',
      mimeType: 'image/png',
      sizeBytes: 10,
    });
    expect(unknown.status).toBe(404);
  });

  it('cannot finish an upload that was never sent to storage', async () => {
    const h = setup();
    const entryId = await newProject(h);
    const { done } = await upload(h, { kind: 'project_screenshot', entryId }, await png(50, 50), {
      skipUpload: true,
    });
    expect(done.status).toBe(409);
  });

  it('requires the administrator for every upload endpoint', async () => {
    const h = setup();
    expect((await h.call('POST', '/api/uploads', {}, null)).status).toBe(401);
    expect((await h.call('GET', '/api/uploads', undefined, 'other-token')).status).toBe(403);
    expect(
      (await h.call('DELETE', '/api/uploads/00000000-0000-4000-8000-000000000001', undefined, null))
        .status,
    ).toBe(401);
  });
});

describe('uploads: replace, reorder, delete', () => {
  it('replace keeps the position and deletes the old files', async () => {
    const h = setup();
    const entryId = await newProject(h);
    const a = await upload(h, { kind: 'project_screenshot', entryId }, await png(300, 200));
    const b = await upload(h, { kind: 'project_screenshot', entryId }, await png(310, 200));
    expect((await json(b.done)).sortOrder).toBe(1);
    const r = await upload(
      h,
      { kind: 'project_screenshot', entryId, replaceId: a.id },
      await png(320, 200),
    );
    expect(r.done.status).toBe(200);
    expect((await json(r.done)).sortOrder).toBe(0); // took the old slot
    expect(h.files.has(a.path as string)).toBe(false);
    const list = (await json(await h.call('GET', `/api/uploads?entryId=${entryId}`))).items;
    expect(list.map((u: { id: string }) => u.id)).toEqual([r.id, b.id]);
  });

  it('reorder changes the order and delete removes every file', async () => {
    const h = setup();
    const entryId = await newProject(h);
    const a = await upload(h, { kind: 'project_screenshot', entryId }, await png(300, 200));
    const b = await upload(h, { kind: 'project_screenshot', entryId }, await png(310, 200));
    await h.call('POST', '/api/uploads/reorder', { ids: [b.id, a.id] });
    const list = (await json(await h.call('GET', `/api/uploads?entryId=${entryId}`))).items;
    expect(list.map((u: { id: string }) => u.id)).toEqual([b.id, a.id]);
    expect((await h.call('DELETE', `/api/uploads/${a.id}`)).status).toBe(204);
    expect([...h.files.keys()].filter((k) => k.includes(a.id))).toEqual([]);
    expect((await h.call('DELETE', `/api/uploads/${a.id}`)).status).toBe(404);
  });
});
