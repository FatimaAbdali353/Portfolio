/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-argument -- tests read untyped JSON response bodies */
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { json, setup, validProject } from './test-helpers';

const SECRET = 'x'.repeat(40);

async function publishProject(h: ReturnType<typeof setup>) {
  const { id } = await json(
    await h.call('POST', '/api/drafts', { type: 'project', data: validProject }),
  );
  await h.call('POST', `/api/publish/${id}`);
  return id as string;
}

describe('notifications', () => {
  it('requires the administrator', async () => {
    const h = setup();
    expect((await h.call('GET', '/api/notifications', undefined, null)).status).toBe(401);
    expect(
      (await h.call('GET', '/api/notifications/unread-count', undefined, 'other-token')).status,
    ).toBe(403);
    expect(
      (
        await h.call(
          'POST',
          '/api/notifications/00000000-0000-4000-8000-000000000001/open',
          undefined,
          null,
        )
      ).status,
    ).toBe(401);
  });

  it('creates a notification when something is published, newest first, with an unread count', async () => {
    const h = setup();
    expect((await json(await h.call('GET', '/api/notifications/unread-count'))).count).toBe(0);
    await publishProject(h);
    const second = await publishProject(h);
    expect(second).toBeTruthy();
    const list = await json(await h.call('GET', '/api/notifications'));
    expect(list.items).toHaveLength(2);
    expect(list.unread).toBe(2);
    expect(list.items[0].title).toBe('Published project: Site');
    expect(list.items[0].createdAt > list.items[1].createdAt).toBe(true);
    expect(list.items[0].readAt).toBeNull();
  });

  it('opening marks it read once; re-opening does not change it', async () => {
    const h = setup();
    await publishProject(h);
    const [first] = (await json(await h.call('GET', '/api/notifications'))).items;
    const opened = await json(await h.call('POST', `/api/notifications/${first.id}/open`));
    expect(opened.readAt).not.toBeNull();
    expect((await json(await h.call('GET', '/api/notifications/unread-count'))).count).toBe(0);
    h.clock.now = new Date(h.clock.now.getTime() + 60_000);
    const again = await json(await h.call('POST', `/api/notifications/${first.id}/open`));
    expect(again.readAt).toBe(opened.readAt);
    expect(
      (await h.call('POST', '/api/notifications/00000000-0000-4000-8000-0000000000ff/open')).status,
    ).toBe(404);
  });

  it('has no way to delete or clear notifications', async () => {
    const h = setup();
    await publishProject(h);
    const [first] = (await json(await h.call('GET', '/api/notifications'))).items;
    expect((await h.call('DELETE', `/api/notifications/${first.id}`)).status).toBe(404);
    expect((await h.call('DELETE', '/api/notifications')).status).toBe(404);
    expect((await json(await h.call('GET', '/api/notifications'))).items).toHaveLength(1);
  });

  it('pages through older notifications', async () => {
    const h = setup();
    for (let i = 0; i < 3; i++) await publishProject(h);
    const page1 = await json(await h.call('GET', '/api/notifications?limit=2'));
    expect(page1.items).toHaveLength(2);
    expect(page1.nextBefore).toBeTruthy();
    const page2 = await json(
      await h.call(
        'GET',
        `/api/notifications?limit=2&before=${encodeURIComponent(page1.nextBefore)}`,
      ),
    );
    expect(page2.items).toHaveLength(1);
    expect(page2.nextBefore).toBeNull();
    expect((await h.call('GET', '/api/notifications?limit=0')).status).toBe(400);
    expect((await h.call('GET', '/api/notifications?before=yesterday')).status).toBe(400);
  });

  it('notifies about permanent deletion and rejected uploads', async () => {
    const h = setup();
    const id = await publishProject(h);
    const started = await json(
      await h.call('POST', '/api/uploads', {
        kind: 'project_screenshot',
        entryId: id,
        filename: 'bad.png',
        mimeType: 'image/png',
        sizeBytes: 20,
      }),
    );
    h.files.set(
      (started.signedUrl as string).replace('memory://upload/', ''),
      Buffer.from('not an image at all!'),
    );
    await h.call('POST', `/api/uploads/${started.upload.id}/complete`);
    await h.call('DELETE', `/api/drafts/${id}`);
    await h.call('DELETE', `/api/trash/${id}`);
    const titles = (await json(await h.call('GET', '/api/notifications'))).items.map(
      (n: { title: string }) => n.title,
    );
    expect(titles).toEqual(
      expect.arrayContaining(['An upload was rejected', 'Permanently deleted project: Site']),
    );
  });
});

describe('scheduled cleanup', () => {
  it('is disabled until a secret is configured', async () => {
    const h = setup();
    expect((await h.call('GET', '/api/cron/purge', undefined, null)).status).toBe(503);
  });

  it('rejects wrong or missing credentials', async () => {
    const h = setup({ cronSecret: SECRET });
    expect((await h.call('GET', '/api/cron/purge', undefined, null)).status).toBe(401);
    expect((await h.call('GET', '/api/cron/purge', undefined, 'wrong')).status).toBe(401);
    expect((await h.call('GET', '/api/cron/purge', undefined, 'admin-token')).status).toBe(401); // admin token is not the cron secret
  });

  it('deletes notifications after 30 days and abandoned uploads after 24 hours', async () => {
    const h = setup({ cronSecret: SECRET });
    const id = await publishProject(h);
    const img = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } })
      .png()
      .toBuffer();
    const started = await json(
      await h.call('POST', '/api/uploads', {
        kind: 'project_screenshot',
        entryId: id,
        filename: 'a.png',
        mimeType: 'image/png',
        sizeBytes: img.length,
      }),
    );
    const path = (started.signedUrl as string).replace('memory://upload/', '');
    h.files.set(path, img); // sent to storage, but never finished with /complete

    const early = await json(await h.call('GET', '/api/cron/purge', undefined, SECRET));
    expect(early).toEqual({ purged: true, staleUploadsRemoved: 0 }); // still fresh
    expect((await json(await h.call('GET', '/api/notifications'))).items).toHaveLength(1);

    h.clock.now = new Date(h.clock.now.getTime() + 31 * 24 * 3600 * 1000);
    const late = await json(await h.call('GET', '/api/cron/purge', undefined, SECRET));
    expect(late.staleUploadsRemoved).toBe(1);
    expect(h.files.has(path)).toBe(false);
    expect((await json(await h.call('GET', '/api/notifications'))).items).toHaveLength(0);
  });
});
