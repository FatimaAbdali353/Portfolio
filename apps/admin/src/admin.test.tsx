// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { clearSession } from './auth/session';
import { fakeApi, renderAdmin, signIn, stubMatchMedia } from './test-utils';

const L = (en: string, ar = '') => ({ en, ar });
let api: ReturnType<typeof fakeApi>;

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  stubMatchMedia();
  api = fakeApi();
  vi.stubGlobal('fetch', api.fetch);
});
afterEach(() => {
  cleanup();
  clearSession();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const firstEnglish = async () => (await screen.findAllByLabelText('English'))[0] as HTMLElement;

const project = (over: Record<string, unknown> = {}) => ({
  title: L('Site', 'موقع'),
  shortDescription: L('Short', 'قصير'),
  description: L('Long', 'طويل'),
  status: 'completed',
  categories: ['Web'],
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

describe('signing in', () => {
  it('sends a signed-out visitor to the sign-in page', async () => {
    renderAdmin('/content/projects');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  });

  it('signs in with the right password and lands on the dashboard, sending the token with later requests', async () => {
    renderAdmin('/');
    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'me@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'right-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeTruthy();
    await waitFor(() => {
      expect(api.calls.some((c) => c.path === '/api/drafts' && c.auth === 'Bearer tok')).toBe(true);
    });
  });

  it('shows one plain message for a wrong password', async () => {
    renderAdmin('/login');
    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'me@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Incorrect email or password.');
  });

  it('offers a password reset that never says whether the email exists', async () => {
    renderAdmin('/login');
    fireEvent.click(await screen.findByRole('button', { name: 'Forgot your password?' }));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'anyone@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByText(/If that email belongs to the administrator/)).toBeTruthy();
  });

  it('keeps a stored sign-in across a reload and signs out with the Sign out button', async () => {
    signIn();
    renderAdmin('/');
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Sign out/ }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(sessionStorage.getItem('portfolio:admin-session')).toBeNull();
    // The session is ended on the server too, with the token that was valid at that moment.
    expect(
      api.calls.some(
        (c) => c.method === 'POST' && c.path === '/api/auth/logout' && c.auth === 'Bearer tok',
      ),
    ).toBe(true);
  });

  it('signs out after a quiet period and explains why', async () => {
    signIn();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderAdmin('/', { idleLimitMs: 5000 });
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5100);
    });
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(screen.getByText(/signed out after a long time/)).toBeTruthy();
    expect(api.calls.some((c) => c.path === '/api/auth/logout' && c.auth === 'Bearer tok')).toBe(
      true,
    );
  });

  it('activity keeps the sign-in alive', async () => {
    signIn();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderAdmin('/', { idleLimitMs: 5000 });
    await screen.findByRole('heading', { name: 'Dashboard' });
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3000);
      });
      fireEvent.keyDown(window, { key: 'a' });
    }
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
  });

  it('signs out when the server says the token is no longer valid', async () => {
    signIn();
    api.fetch.mockImplementationOnce(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            error: { code: 'unauthorized', message: 'Session is invalid or expired' },
          }),
          { status: 401 },
        ),
      ),
    );
    renderAdmin('/');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(screen.getByText(/sign-in ran out/)).toBeTruthy();
    expect(api.calls.some((c) => c.path === '/api/auth/logout')).toBe(false); // the server already refused it: nothing to end
  });

  it('has no automated accessibility violations on the sign-in page', async () => {
    const { container } = renderAdmin('/login');
    await screen.findByRole('heading', { name: 'Sign in' });
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});

describe('dashboard', () => {
  it('counts items and lists what needs attention', async () => {
    signIn();
    api.add('project', project(), { published: true });
    api.add('project', project({ title: L('Draft one', '') }));
    renderAdmin('/');
    const attention = await screen.findByRole('heading', { name: 'Needs attention' });
    const list = attention.parentElement as HTMLElement;
    expect(await within(list).findByText(/Draft one/)).toBeTruthy();
    expect(within(list).queryByText('Site')).toBeNull(); // fully published and translated: nothing to do
    expect(within(list).getByText('Draft')).toBeTruthy();
  });
});

describe('content list', () => {
  it('shows each item with its state and number of missing translations', async () => {
    signIn();
    api.add('project', project(), { published: true });
    api.add('project', project({ title: L('Only English', '') }));
    renderAdmin('/content/projects');
    const table = await screen.findByRole('table', { name: 'Projects' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(table).getByText('Published')).toBeTruthy();
    expect(within(table).getByText('Draft')).toBeTruthy();
    expect(within(table).getByText('1 missing')).toBeTruthy();
    expect(within(table).getByText('Complete')).toBeTruthy();
  });

  it('shows a friendly empty state with a way to add the first item', async () => {
    signIn();
    renderAdmin('/content/certificates');
    expect(await screen.findByText(/Nothing here yet/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /New certificate/ }).getAttribute('href')).toBe(
      '/content/certificates/new',
    );
  });

  it('moves an item to the Trash only after confirming', async () => {
    signIn();
    api.add('project', project(), { published: true });
    renderAdmin('/content/projects');
    fireEvent.click(await screen.findByRole('button', { name: 'Move Site to Trash' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(api.calls.some((c) => c.method === 'DELETE')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Move Site to Trash' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Move to Trash' }),
    );
    expect(await screen.findByText(/Nothing here yet/)).toBeTruthy();
    expect(api.calls.some((c) => c.method === 'DELETE')).toBe(true);
  });

  it('looks up the category name for skills', async () => {
    signIn();
    const category = api.add(
      'skill_category',
      { name: L('Languages', 'اللغات') },
      { published: true },
    );
    api.add('skill', { name: 'C#', icon: 'csharp', categoryId: category.id }, { published: true });
    renderAdmin('/content/skills');
    expect(await screen.findByText('Languages')).toBeTruthy();
  });
});

describe('editing', () => {
  it('creates a draft from an incomplete form, then publishes and shows the problems the server finds', async () => {
    signIn();
    const { router } = renderAdmin('/content/projects/new');
    fireEvent.change(await firstEnglish(), {
      target: { value: 'My project' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(/Draft saved/)).toBeTruthy();
    const post = api.calls.find((c) => c.method === 'POST' && c.path === '/api/drafts');
    expect((post?.body as { type: string }).type).toBe('project');
    await waitFor(() => {
      expect(router.state.location.pathname).toMatch(/^\/content\/projects\/[0-9a-f-]{36}$/);
    }); // now editing the saved item

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Fix these problems before publishing');
    expect(alert.textContent).toContain('githubUrl'); // the missing link is named
    expect(document.querySelector('[data-field-error="githubUrl"]')).not.toBeNull(); // and shown beside the field
  });

  it('publishes a complete item and shows the Published state', async () => {
    signIn();
    const entry = api.add('project', project());
    renderAdmin(`/content/projects/${entry.id}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    expect(await screen.findByText(/Published\. Visitors see/)).toBeTruthy();
    expect(screen.getAllByText('Published').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Publish' }).hasAttribute('disabled')).toBe(true); // nothing left to publish
  });

  it('keeps fields the form does not show (screenshots) when saving', async () => {
    signIn();
    const shot = crypto.randomUUID();
    const entry = api.add('project', project({ screenshotIds: [shot] }), { published: true });
    renderAdmin(`/content/projects/${entry.id}`);
    fireEvent.change(await firstEnglish(), {
      target: { value: 'Renamed' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);
    const put = api.calls.find((c) => c.method === 'PUT');
    expect((put?.body as { data: { screenshotIds: string[] } }).data.screenshotIds).toEqual([shot]);
  });

  it('warns while only one language is filled in', async () => {
    signIn();
    renderAdmin('/content/projects/new');
    fireEvent.change(await firstEnglish(), {
      target: { value: 'Hello' },
    });
    expect(document.querySelector('[data-missing-translation]')?.textContent).toContain(
      'Arabic is still empty',
    );
  });

  it('writes the Arabic box right-to-left', async () => {
    signIn();
    renderAdmin('/content/projects/new');
    const arabic = (await screen.findAllByLabelText('Arabic'))[0] as HTMLElement;
    expect(arabic.getAttribute('dir')).toBe('rtl');
    expect(arabic.getAttribute('lang')).toBe('ar');
  });

  it('asks before leaving with unsaved changes', async () => {
    signIn();
    renderAdmin('/content/projects/new');
    fireEvent.change(await firstEnglish(), {
      target: { value: 'x' },
    });
    expect(screen.getByText('You have unsaved changes.')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: /Back to projects/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Leave without saving?')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Leave' }));
    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeTruthy();
  });

  it('adds and removes technology and feature rows', async () => {
    signIn();
    renderAdmin('/content/projects/new');
    fireEvent.click(await screen.findByRole('button', { name: /Add technology/ }));
    fireEvent.change(screen.getByLabelText('Technology 1 name'), { target: { value: 'React' } });
    fireEvent.change(screen.getByLabelText('Technology 1 logo'), { target: { value: 'react' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);
    const post = api.calls.find((c) => c.method === 'POST' && c.path === '/api/drafts');
    expect((post?.body as { data: { technologies: unknown } }).data.technologies).toEqual([
      { name: 'React', icon: 'react' },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove technology 1' }));
    expect(screen.queryByLabelText('Technology 1 name')).toBeNull();
  });

  it('moves the item to the Trash from its page', async () => {
    signIn();
    const entry = api.add('project', project(), { published: true });
    renderAdmin(`/content/projects/${entry.id}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Move to Trash' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Move to Trash' }),
    );
    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeTruthy();
    expect(api.store.get(entry.id)?.deletedAt).not.toBeNull();
  });

  it('says so when the item does not exist, and for an unknown section', async () => {
    signIn();
    renderAdmin('/content/projects/00000000-0000-4000-8000-000000000000');
    expect((await screen.findByRole('alert')).textContent).toContain('not found');
    cleanup();
    renderAdmin('/content/nonsense');
    expect((await screen.findByRole('alert')).textContent).toContain('no such section');
  });

  it('has no automated accessibility violations on an edit page', async () => {
    signIn();
    const entry = api.add('project', project());
    const { container } = renderAdmin(`/content/projects/${entry.id}`);
    await screen.findByRole('button', { name: 'Publish' });
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});

describe('settings', () => {
  it('lists every setting, and creates one that does not exist yet from its own page', async () => {
    signIn();
    api.add(
      'site_setting',
      { key: 'display_name', value: L('Fatima Hasan', 'فاطمة حسن') },
      { published: true },
    );
    renderAdmin('/settings');
    expect(await screen.findByRole('link', { name: /Display name/ })).toBeTruthy();
    expect(screen.getAllByText('Not set').length).toBe(8);
    cleanup();

    renderAdmin('/settings/hero_titles');
    expect(await screen.findByRole('heading', { name: 'Rotating job titles' })).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText('English')[0] as HTMLElement, {
      target: { value: 'Developer' },
    });
    fireEvent.change(screen.getAllByLabelText('Arabic')[0] as HTMLElement, {
      target: { value: 'مطورة' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save and publish' }));
    expect(await screen.findByText(/Published\./)).toBeTruthy();
    const created = [...api.store.values()].find(
      (e) => e.type === 'site_setting' && (e.published ?? {})['key'] === 'hero_titles',
    );
    expect(created?.published).toEqual({
      key: 'hero_titles',
      values: [{ en: 'Developer', ar: 'مطورة' }],
    });
  });

  it('does not offer the Trash for a setting', async () => {
    signIn();
    const entry = api.add(
      'site_setting',
      { key: 'tagline', value: L('Hi', 'مرحبا') },
      { published: true },
    );
    renderAdmin('/settings/tagline');
    await screen.findByRole('heading', { name: 'Tagline' });
    expect(entry.id).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Move to Trash' })).toBeNull();
  });
});

describe('trash', () => {
  it('restores an item', async () => {
    signIn();
    const entry = api.add('project', project(), { published: true, trashed: true });
    renderAdmin('/trash');
    fireEvent.click(await screen.findByRole('button', { name: 'Restore Site' }));
    expect(await screen.findByText('The Trash is empty.')).toBeTruthy();
    expect(api.store.get(entry.id)?.deletedAt).toBeNull();
  });

  it('deletes forever only after confirming', async () => {
    signIn();
    const entry = api.add('project', project(), { published: true, trashed: true });
    renderAdmin('/trash');
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Site forever' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/cannot be undone/)).toBeTruthy();
    expect(api.store.has(entry.id)).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete forever' }));
    expect(await screen.findByText('The Trash is empty.')).toBeTruthy();
    expect(api.store.has(entry.id)).toBe(false);
  });
});

describe('navigation', () => {
  it('shows the side menu with every section and an unknown address page', async () => {
    signIn();
    renderAdmin('/nowhere');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
    const nav = screen.getAllByRole('navigation', { name: 'Main' })[0] as HTMLElement;
    for (const name of [
      'Dashboard',
      'Projects',
      'Experience',
      'Education',
      'Certificates',
      'Skills',
      'Skill categories',
      'About cards',
      'Contact links',
      'Settings',
      'Analytics',
      'AI assistant',
      'Deployments',
      'Notifications',
      'Website errors',
      'Trash',
    ]) {
      expect(within(nav).getByRole('link', { name })).toBeTruthy();
    }
  });
});
