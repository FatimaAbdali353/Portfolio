/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument -- tests read untyped JSON response bodies */
import { SITE_SETTING_KEYS, publishSchemas } from '@portfolio/types';
import { describe, expect, it } from 'vitest';
import { json, setup, t, validProject } from './test-helpers';

const draft = async (call: ReturnType<typeof setup>['call'], title: string) =>
  json(
    await call('POST', '/api/drafts', {
      type: 'project',
      data: { ...validProject, title: t(title, title) },
    }),
  );

describe('reordering', () => {
  it('puts items in the given order, and the public list follows it', async () => {
    const { call } = setup();
    const [a, b, c] = [await draft(call, 'A'), await draft(call, 'B'), await draft(call, 'C')];
    for (const x of [a, b, c]) await call('POST', `/api/publish/${x.id}`);
    const res = await call('POST', '/api/reorder', { ids: [c.id, a.id, b.id] });
    expect(res.status).toBe(200);
    const list = await json(await call('GET', '/api/content/project', undefined, null));
    expect(
      (list.items as { data: { title: { en: string } } }[]).map((i) => i.data.title.en).sort(),
    ).toEqual(['A', 'B', 'C']);
    const admin = await json(await call('GET', '/api/drafts?type=project'));
    const bySort = [...admin.items].sort(
      (x: { sortOrder: number }, y: { sortOrder: number }) => x.sortOrder - y.sortOrder,
    );
    expect(bySort.map((i: { id: string }) => i.id)).toEqual([c.id, a.id, b.id]);
  });

  it('needs the administrator', async () => {
    const { call } = setup();
    const a = await draft(call, 'A');
    expect((await call('POST', '/api/reorder', { ids: [a.id] }, null)).status).toBe(401);
    expect((await call('POST', '/api/reorder', { ids: [a.id] }, 'other-token')).status).toBe(403);
  });

  it('refuses unknown items, repeated items, items of different kinds, and bad input', async () => {
    const { call } = setup();
    const a = await draft(call, 'A');
    const cert = await json(
      await call('POST', '/api/drafts', { type: 'skill_category', data: { name: t('X', 'س') } }),
    );
    expect(
      (await call('POST', '/api/reorder', { ids: ['00000000-0000-4000-8000-0000000000ff'] }))
        .status,
    ).toBe(404);
    expect((await call('POST', '/api/reorder', { ids: [a.id, a.id] })).status).toBe(400);
    expect((await call('POST', '/api/reorder', { ids: [a.id, cert.id] })).status).toBe(422);
    expect((await call('POST', '/api/reorder', { ids: [] })).status).toBe(400);
    expect((await call('POST', '/api/reorder', { ids: ['nope'] })).status).toBe(400);
  });

  it('does not accept items in the Trash', async () => {
    const { call } = setup();
    const a = await draft(call, 'A');
    await call('DELETE', `/api/drafts/${a.id}`);
    expect((await call('POST', '/api/reorder', { ids: [a.id] })).status).toBe(404);
  });
});

describe('website error list', () => {
  it('shows reported errors to the administrator only, newest first', async () => {
    const { call } = setup();
    await call('POST', '/api/errors', { message: 'first', page: '/projects?x=1' }, null);
    await call('POST', '/api/errors', { message: 'second', stack: 'at x' }, null);
    expect((await call('GET', '/api/errors', undefined, null)).status).toBe(401);
    expect((await call('GET', '/api/errors', undefined, 'other-token')).status).toBe(403);
    const list = await json(await call('GET', '/api/errors'));
    expect((list.items as { message: string }[]).map((e) => e.message)).toEqual([
      'second',
      'first',
    ]);
    expect(list.items[1].page).toBe('/projects'); // the query string was never stored
    expect(list.items[0].stack).toBe('at x');
    expect(Object.keys(list.items[0]).sort()).toEqual([
      'createdAt',
      'id',
      'message',
      'page',
      'stack',
    ]);
  });

  it('respects the limit and rejects a bad one', async () => {
    const { call } = setup();
    for (const m of ['a', 'b', 'c']) await call('POST', '/api/errors', { message: m }, null);
    expect((await json(await call('GET', '/api/errors?limit=2'))).items).toHaveLength(2);
    expect((await call('GET', '/api/errors?limit=0')).status).toBe(400);
  });

  it('can be cleared, but only by the administrator', async () => {
    const { call } = setup();
    await call('POST', '/api/errors', { message: 'a' }, null);
    expect((await call('DELETE', '/api/errors', undefined, null)).status).toBe(401);
    expect((await call('DELETE', '/api/errors')).status).toBe(204);
    expect((await json(await call('GET', '/api/errors'))).items).toEqual([]);
  });

  it('keeps reporting open to the website while reading stays closed', async () => {
    const { call } = setup();
    expect((await call('POST', '/api/errors', { message: 'x' }, null)).status).toBe(202);
  });
});

describe('setting a new password', () => {
  const ok = { accessToken: 'recovery-token', password: 'a-long-new-password' };

  it('changes the password with a valid recovery token and records a notification', async () => {
    const { call } = setup();
    const res = await call('POST', '/api/auth/update-password', ok, null);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const notes = await json(await call('GET', '/api/notifications'));
    expect(notes.items[0].title).toMatch(/password was changed/);
  });

  it("refuses a token that is not the administrator's, with the same answer as an invalid one", async () => {
    const { call } = setup();
    const other = await call(
      'POST',
      '/api/auth/update-password',
      { ...ok, accessToken: 'other-token' },
      null,
    );
    const garbage = await call(
      'POST',
      '/api/auth/update-password',
      { ...ok, accessToken: 'garbage' },
      null,
    );
    expect(other.status).toBe(401);
    expect(garbage.status).toBe(401);
    expect(await other.json()).toEqual(await garbage.json());
  });

  it('refuses short passwords before asking anyone', async () => {
    const { call } = setup();
    const res = await call('POST', '/api/auth/update-password', { ...ok, password: 'short' }, null);
    expect(res.status).toBe(400);
  });

  it('says so plainly when the password provider refuses the password', async () => {
    const { call } = setup();
    const res = await call(
      'POST',
      '/api/auth/update-password',
      { ...ok, password: 'weak-password-1234' },
      null,
    );
    expect(res.status).toBe(422);
    expect((await json(res)).error.code).toBe('password_refused');
  });

  it('is rate limited', async () => {
    const { call } = setup();
    let last = 200;
    for (let i = 0; i < 7; i++)
      last = (
        await call('POST', '/api/auth/update-password', { ...ok, accessToken: 'garbage' }, null)
      ).status;
    expect(last).toBe(429);
  });
});

describe('maintenance setting', () => {
  const parse = (data: unknown) => publishSchemas.site_setting.safeParse(data);

  it('is one of the known settings', () => {
    expect(SITE_SETTING_KEYS).toContain('maintenance');
  });
  it('needs an on/off choice and may carry a message in both languages', () => {
    expect(
      parse({ key: 'maintenance', enabled: true, value: t('Back soon', 'نعود قريبًا') }).success,
    ).toBe(true);
    expect(parse({ key: 'maintenance', enabled: false }).success).toBe(true);
    expect(parse({ key: 'maintenance' }).success).toBe(false);
    expect(parse({ key: 'maintenance', enabled: 'yes' }).success).toBe(false);
  });
  it('does not change the rules of the other settings', () => {
    expect(parse({ key: 'tagline' }).success).toBe(false);
    expect(parse({ key: 'tagline', value: t('Hi', 'مرحبا') }).success).toBe(true);
    expect(parse({ key: 'hero_titles', values: [] }).success).toBe(false);
  });
  it('is served publicly once published, like any setting', async () => {
    const { call } = setup();
    const created = await json(
      await call('POST', '/api/drafts', {
        type: 'site_setting',
        data: { key: 'maintenance', enabled: true, value: t('Back soon', 'قريبًا') },
      }),
    );
    expect((await call('POST', `/api/publish/${created.id}`)).status).toBe(200);
    const list = await json(await call('GET', '/api/content/site_setting', undefined, null));
    expect(list.items[0].data).toMatchObject({ key: 'maintenance', enabled: true });
  });
});
