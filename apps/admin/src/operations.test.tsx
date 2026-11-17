// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { readRecoveryToken } from './auth/ResetPasswordPage';
import { clearSession } from './auth/session';
import { navigation } from './lib/navigate';
import { changedFields } from './content/history';
import { fakeApi, renderAdmin, signIn, stubMatchMedia } from './test-utils';

const L = (en: string, ar = '') => ({ en, ar });
let api: ReturnType<typeof fakeApi>;

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  stubMatchMedia();
  api = fakeApi();
  vi.stubGlobal('fetch', api.fetch);
  signIn();
});
afterEach(() => {
  cleanup();
  clearSession();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const project = (title: string, over: Record<string, unknown> = {}) => ({
  title: L(title, title),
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
const firstEnglish = async () => (await screen.findAllByLabelText('English'))[0] as HTMLElement;

describe('changedFields', () => {
  it('names the fields that differ between two versions', () => {
    expect(
      changedFields({ a: 1, b: { x: 1 }, c: 'same' }, { a: 2, b: { x: 1 }, c: 'same', d: 1 }),
    ).toEqual(['a', 'd']);
    expect(changedFields(null, { a: 1, b: 2 })).toEqual(['a', 'b']);
    expect(changedFields({ a: 1 }, null)).toEqual([]);
  });
});

describe('history and restore', () => {
  it('lists the versions newest first with what changed, and restores one as a new draft after confirming', async () => {
    const entry = api.add('project', project('First title'), { published: true });
    renderAdmin(`/content/projects/${entry.id}`);
    fireEvent.change(await firstEnglish(), { target: { value: 'Second title' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);

    fireEvent.click(screen.getByText('History'));
    const items = await screen.findAllByRole('listitem');
    const versions = items.filter((li) => /^Version \d/.test(li.textContent));
    expect(versions[0]?.textContent).toMatch(/Version 2 · Saved as draft/);
    expect(versions[0]?.textContent).toMatch(/Changed: title/);
    expect(versions[1]?.textContent).toMatch(/Version 1 · Created/);

    fireEvent.click(screen.getByRole('button', { name: 'Restore version 1' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/does not change until you publish/)).toBeTruthy();
    expect(api.calls.some((c) => c.path.endsWith('/restore'))).toBe(false); // nothing happens before confirming
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore as draft' }));

    expect(await screen.findByText(/Version 1 is now your draft/)).toBeTruthy();
    expect(((await firstEnglish()) as HTMLInputElement).value).toBe('First title');
    expect(entry.published).not.toBeNull(); // the published copy was never touched
    expect((entry.published as { title: { en: string } }).title.en).toBe('First title');
    expect(screen.queryByText('You have unsaved changes.')).toBeNull(); // the restored draft is already saved
  });

  it('has no history panel for an item that has not been saved yet', async () => {
    renderAdmin('/content/projects/new');
    await screen.findByRole('heading', { name: 'New project' });
    expect(screen.queryByText('History')).toBeNull();
  });
});

describe('reordering', () => {
  it('moves an item down and saves the new order for the website', async () => {
    const [a, b, c] = ['Alpha', 'Beta', 'Gamma'].map((n) =>
      api.add('project', project(n), { published: true }),
    );
    renderAdmin('/content/projects');
    await screen.findByRole('table');
    expect(screen.getByText(/shows these in this order/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Move Alpha up' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(screen.getByRole('button', { name: 'Move Gamma down' }).hasAttribute('disabled')).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    await waitFor(() => {
      const order = screen.getAllByRole('rowheader').map((th) => th.textContent);
      expect(order[0]).toMatch(/Beta/);
      expect(order[1]).toMatch(/Alpha/);
    });
    const call = api.calls.find((x) => x.path === '/api/reorder');
    expect((call?.body as { ids: string[] }).ids).toEqual([b?.id, a?.id, c?.id]);
  });

  it("is offered only where the website uses the owner's order", async () => {
    api.add(
      'experience',
      {
        role: L('R', 'ر'),
        organization: L('O', 'م'),
        startDate: '2025-01-01',
        responsibilities: L(''),
        achievements: L(''),
        description: L(''),
      },
      { published: true },
    );
    renderAdmin('/content/experience');
    await screen.findByRole('table');
    expect(screen.queryByRole('button', { name: /Move R up/ })).toBeNull();
    expect(screen.queryByText(/shows these in this order/)).toBeNull();
  });

  it('says so when the new order cannot be saved', async () => {
    ['Alpha', 'Beta'].forEach((n) => api.add('project', project(n), { published: true }));
    renderAdmin('/content/projects');
    await screen.findByRole('table');
    api.fetch.mockImplementationOnce(() =>
      Promise.resolve(
        new Response(JSON.stringify({ error: { code: 'x', message: 'x' } }), { status: 500 }),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    expect((await screen.findByText(/Could not save the new order/)).getAttribute('role')).toBe(
      'alert',
    );
  });
});

describe('notifications', () => {
  it('shows the unread count on the bell and lists notifications, marking one read when opened', async () => {
    api.addNotification({
      title: 'Published project: Site',
      kind: 'draft',
      body: 'More details here',
    });
    api.addNotification({
      title: 'An upload was rejected',
      kind: 'system',
      readAt: '2026-01-02T00:00:00Z',
    });
    renderAdmin('/notifications');
    expect(await screen.findByText('Published project: Site')).toBeTruthy();
    expect(
      (await screen.findByRole('link', { name: 'Notifications, 1 unread' })).getAttribute('href'),
    ).toBe('/notifications');
    expect(screen.getByText('(unread)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Published project: Site/ }));
    expect(await screen.findByText('More details here')).toBeTruthy();
    await waitFor(() => {
      expect(api.notifications[0]?.readAt).not.toBeNull();
    });
    await waitFor(() => {
      expect(screen.queryByRole('link', { name: /unread/ })).toBeNull(); // the number on the bell is gone
    });
  });

  it('loads older notifications in steps', async () => {
    for (let i = 1; i <= 31; i++) api.addNotification({ title: `Note ${String(i)}`, readAt: 'x' });
    renderAdmin('/notifications');
    await screen.findByText('Note 31');
    expect(screen.queryByText('Note 1')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show older' }));
    expect(await screen.findByText('Note 1')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Show older' })).toBeNull();
  });

  it('shows a friendly empty state', async () => {
    renderAdmin('/notifications');
    expect(await screen.findByText(/Nothing new/)).toBeTruthy();
  });
});

describe('website errors', () => {
  it('lists errors with the page and technical details, newest first', async () => {
    api.addError({ message: 'Old problem', page: '/about' });
    api.addError({ message: 'New problem', page: '/projects', stack: 'Error: x\n at y' });
    renderAdmin('/errors');
    const first = await screen.findByText('New problem');
    expect(first.closest('li')?.textContent).toMatch(/\/projects/);
    expect(within(screen.getByRole('main')).getAllByRole('listitem')[0]?.textContent).toMatch(
      /New problem/,
    );
    expect(screen.getByText('Technical details')).toBeTruthy();
  });

  it('clears everything only after confirming', async () => {
    api.addError({ message: 'Problem' });
    renderAdmin('/errors');
    fireEvent.click(await screen.findByRole('button', { name: 'Clear all' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.calls.some((c) => c.method === 'DELETE' && c.path === '/api/errors')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Clear all' }),
    );
    expect(await screen.findByText(/No errors have been reported/)).toBeTruthy();
  });

  it('has no automated accessibility violations', async () => {
    api.addError({ message: 'Problem', page: '/x', stack: 's' });
    const { container } = renderAdmin('/errors');
    await screen.findByText('Problem');
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});

describe('maintenance mode', () => {
  it('is listed with the other settings and asks before turning the website off, then publishes', async () => {
    renderAdmin('/settings/maintenance');
    expect(await screen.findByRole('heading', { name: 'Maintenance mode' })).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: /Show the maintenance page/ }));
    fireEvent.change(screen.getAllByLabelText('English')[0] as HTMLElement, {
      target: { value: 'Back soon' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save and publish' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/instead of your website/)).toBeTruthy();
    expect(api.calls.some((c) => c.path.startsWith('/api/publish/'))).toBe(false); // nothing is public yet
    fireEvent.click(within(dialog).getByRole('button', { name: 'Turn on and publish' }));
    expect(await screen.findByText(/Published\./)).toBeTruthy();
    const created = [...api.store.values()].find(
      (e) => (e.published ?? {})['key'] === 'maintenance',
    );
    expect(created?.published).toMatchObject({
      key: 'maintenance',
      enabled: true,
      value: { en: 'Back soon' },
    });
  });

  it('does not ask when turning it off', async () => {
    api.add(
      'site_setting',
      { key: 'maintenance', enabled: true, value: L('Back soon') },
      { published: true },
    );
    renderAdmin('/settings/maintenance');
    fireEvent.click(await screen.findByRole('checkbox', { name: /Show the maintenance page/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save and publish' }));
    expect(await screen.findByText(/Published\./)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows a warning on the dashboard while it is on', async () => {
    api.add(
      'site_setting',
      { key: 'maintenance', enabled: true, value: L('') },
      { published: true },
    );
    renderAdmin('/');
    expect(await screen.findByText(/Maintenance mode is on/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Turn it off' }).getAttribute('href')).toBe(
      '/settings/maintenance',
    );
  });

  it('shows no warning while it is off', async () => {
    api.add('site_setting', { key: 'maintenance', enabled: false }, { published: true });
    renderAdmin('/');
    await screen.findByRole('heading', { name: 'Dashboard' });
    expect(screen.queryByText(/Maintenance mode is on/)).toBeNull();
  });
});

describe('new password page', () => {
  it('reads the token from the reset link and ignores everything else', () => {
    expect(readRecoveryToken('#access_token=abc&refresh_token=r&type=recovery')).toEqual({
      token: 'abc',
      failed: false,
    });
    expect(readRecoveryToken('#access_token=abc&type=signup')).toEqual({
      token: null,
      failed: false,
    });
    expect(readRecoveryToken('#error=access_denied&error_description=expired')).toEqual({
      token: null,
      failed: true,
    });
    expect(readRecoveryToken('')).toEqual({ token: null, failed: false });
  });

  it('removes the token from the address bar, checks the passwords, and changes the password', async () => {
    window.history.replaceState(
      null,
      '',
      '/reset-password#access_token=recovery-token&type=recovery',
    );
    renderAdmin('/reset-password');
    expect(window.location.hash).toBe('');
    const field = await screen.findByLabelText('New password', { selector: 'input' });
    fireEvent.change(field, { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/at least 12/);
    fireEvent.change(field, { target: { value: 'a-long-new-password' } });
    fireEvent.change(screen.getByLabelText('Type it again'), {
      target: { value: 'different-password!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/not the same/);
    expect(api.calls.some((c) => c.path === '/api/auth/update-password')).toBe(false);
    fireEvent.change(screen.getByLabelText('Type it again'), {
      target: { value: 'a-long-new-password' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByText(/Your password was changed/)).toBeTruthy();
    const call = api.calls.find((c) => c.path === '/api/auth/update-password');
    expect(call?.body).toEqual({ accessToken: 'recovery-token', password: 'a-long-new-password' });
    expect(call?.auth).toBeNull(); // sent without any dashboard sign-in
    expect(screen.getByRole('link', { name: 'Go to sign in' }).getAttribute('href')).toBe('/login');
  });

  it('explains an expired link and a refused password', async () => {
    window.history.replaceState(null, '', '/reset-password#access_token=old-token&type=recovery');
    renderAdmin('/reset-password');
    fireEvent.change(await screen.findByLabelText('New password', { selector: 'input' }), {
      target: { value: 'a-long-new-password' },
    });
    fireEvent.change(screen.getByLabelText('Type it again'), {
      target: { value: 'a-long-new-password' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/invalid or has expired/);
  });

  it('shows what to do when the page is opened without a link', async () => {
    renderAdmin('/reset-password');
    expect((await screen.findByRole('alert')).textContent).toMatch(/Open this page from the link/);
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toBeTruthy();
  });

  it('has no automated accessibility violations', async () => {
    window.history.replaceState(
      null,
      '',
      '/reset-password#access_token=recovery-token&type=recovery',
    );
    const { container } = renderAdmin('/reset-password');
    await screen.findByLabelText('New password', { selector: 'input' });
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});

describe('deployments', () => {
  const sha = (c: string) => c.repeat(40);

  it('lists production versions, marks the live one and offers rollback only for other good versions', async () => {
    const live = api.addDeployment({
      commitMessage: 'Live version',
      commitSha: sha('1'),
      vercelDeploymentId: 'dpl_live',
    });
    api.addDeployment({ commitMessage: 'Older good', commitSha: sha('2') });
    api.addDeployment({ commitMessage: 'Broken build', commitSha: sha('3'), status: 'ERROR' });
    api.addDeployment({
      commitMessage: 'Dev only',
      commitSha: sha('4'),
      environment: 'dev',
      branch: 'dev',
    });
    api.vercel.production = live.vercelDeploymentId;
    renderAdmin('/deployments');
    const table = await screen.findByRole('table', { name: 'Production versions' });
    expect(within(table).getByText('Serving visitors now')).toBeTruthy();
    expect(within(table).getByText('Failed')).toBeTruthy();
    expect(within(table).queryByText('Dev only')).toBeNull();
    expect(within(table).getAllByRole('button', { name: /Roll back to version/ })).toHaveLength(1);
    expect(
      within(table).getByRole('button', { name: 'Roll back to version 2222222' }),
    ).toBeTruthy();
  });

  it('switches environment and never offers rollback outside production', async () => {
    api.addDeployment({ commitMessage: 'Dev build', environment: 'dev', branch: 'dev' });
    renderAdmin('/deployments');
    fireEvent.click(await screen.findByRole('button', { name: 'Development' }));
    expect(await screen.findByText('Dev build')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Roll back/ })).toBeNull();
  });

  it('rolls production back only after the word ROLLBACK is typed', async () => {
    const live = api.addDeployment({ commitMessage: 'Live version', commitSha: sha('1') });
    const old = api.addDeployment({ commitMessage: 'Older good', commitSha: sha('2') });
    api.vercel.production = live.vercelDeploymentId;
    renderAdmin('/deployments');
    fireEvent.click(await screen.findByRole('button', { name: 'Roll back to version 2222222' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Your content .* is not changed/)).toBeTruthy();
    const confirm = within(dialog).getByRole('button', { name: 'Roll back production' });
    expect(confirm.hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(dialog).getByLabelText(/Type ROLLBACK/), {
      target: { value: 'rollback' },
    });
    expect(confirm.hasAttribute('disabled')).toBe(true); // capitals matter
    fireEvent.change(within(dialog).getByLabelText(/Type ROLLBACK/), {
      target: { value: 'ROLLBACK' },
    });
    expect(api.vercel.rollbacks).toEqual([]);
    fireEvent.click(confirm);
    expect(await screen.findByText(/Production now serves version 2222222/)).toBeTruthy();
    expect(api.vercel.rollbacks).toEqual([old.vercelDeploymentId]);
    expect(await screen.findByText('Serving visitors now')).toBeTruthy();
  });

  it('does nothing when the confirmation is cancelled', async () => {
    api.addDeployment({ commitSha: sha('1') });
    api.addDeployment({ commitSha: sha('2') });
    renderAdmin('/deployments');
    fireEvent.click(
      (await screen.findAllByRole('button', { name: /Roll back to version/ }))[0] as HTMLElement,
    );
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }),
    );
    expect(api.vercel.rollbacks).toEqual([]);
  });

  it('refreshes from Vercel, and explains clearly when the connection is not set up', async () => {
    renderAdmin('/deployments');
    fireEvent.click(await screen.findByRole('button', { name: /Refresh from Vercel/ }));
    expect(await screen.findByText(/Updated from Vercel/)).toBeTruthy();
    expect(api.vercel.synced).toBe(1);
    api.vercel.configured = false;
    fireEvent.click(screen.getByRole('button', { name: /Refresh from Vercel/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /Vercel connection is not set up/,
    );
  });

  it('shows a friendly empty state and has no accessibility violations', async () => {
    api.addDeployment({ commitMessage: 'Live version' });
    const { container } = renderAdmin('/deployments');
    await screen.findByText('Live version');
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    cleanup();
    renderAdmin('/deployments');
    fireEvent.click(await screen.findByRole('button', { name: 'Testing (UAT)' }));
    expect(await screen.findByText(/No versions yet/)).toBeTruthy();
  });
});

describe('AI assistant', () => {
  it('shows the address to connect, and waiting suggestions with what they would change', async () => {
    api.addProposal({ summary: 'Add a Cloud category' });
    renderAdmin('/assistant');
    expect(await screen.findByText('http://localhost:8787/mcp')).toBeTruthy();
    expect(screen.getByText(/can never publish, delete or upload/)).toBeTruthy();
    const waiting = (await screen.findByRole('heading', { name: 'Add a Cloud category' })).closest(
      'li',
    ) as HTMLElement;
    expect(within(waiting).getByText(/Add skill category/)).toBeTruthy();
    expect(within(waiting).getByText('Show the data')).toBeTruthy();
  });

  it('approves as drafts only, with links to what was saved, and nothing is published', async () => {
    api.addProposal({ summary: 'Add a Cloud category' });
    renderAdmin('/assistant');
    fireEvent.click(await screen.findByRole('button', { name: 'Approve: Add a Cloud category' }));
    expect(
      await screen.findByText(/1 draft\(s\) saved\. They are not public until you publish them/),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Open the skill category' }).getAttribute('href'),
    ).toMatch(/^\/content\/skill-categories\//);
    expect(await screen.findByText(/No suggestions are waiting/)).toBeTruthy();
    expect(await screen.findByText('Approved')).toBeTruthy();
  });

  it('rejects without changing anything', async () => {
    api.addProposal({ summary: 'Not wanted' });
    renderAdmin('/assistant');
    fireEvent.click(await screen.findByRole('button', { name: 'Reject: Not wanted' }));
    expect(await screen.findByText(/Rejected\. Nothing was changed/)).toBeTruthy();
    expect(await screen.findByText('Rejected')).toBeTruthy();
  });

  it('explains plainly when a suggestion can no longer be applied', async () => {
    api.assistant.failApprove = true;
    api.addProposal({ summary: 'Stale' });
    renderAdmin('/assistant');
    fireEvent.click(await screen.findByRole('button', { name: 'Approve: Stale' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /can no longer be applied.*There is no item/,
    );
    expect(screen.getByRole('heading', { name: 'Stale' })).toBeTruthy(); // still waiting, so it can be rejected
  });

  it('lists connected applications and disconnects one only after confirming', async () => {
    const connection = api.addConnection({
      clientName: 'Claude',
      lastUsedAt: '2026-11-17T10:00:00Z',
    });
    renderAdmin('/assistant');
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect Claude' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/stops working immediately/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(
      api.calls.some((c) => c.method === 'DELETE' && c.path.includes(connection.clientId)),
    ).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect Claude' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Disconnect' }),
    );
    expect(await screen.findByText(/No application is connected/)).toBeTruthy();
  });

  it('shows a waiting-suggestions notice on the dashboard', async () => {
    api.addProposal({ summary: 'One' });
    api.addProposal({ summary: 'Two' });
    renderAdmin('/');
    expect(await screen.findByText(/2 AI suggestions waiting for you/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Review them' }).getAttribute('href')).toBe(
      '/assistant',
    );
  });

  it('has no automated accessibility violations', async () => {
    api.addProposal({ summary: 'Add a Cloud category' });
    api.addConnection();
    const { container } = renderAdmin('/assistant');
    await screen.findByRole('heading', { name: 'Add a Cloud category' });
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});

describe('approving a new AI application', () => {
  const link = (extra = '') =>
    `/authorize?client_id=c1&redirect_uri=${encodeURIComponent('https://claude.ai/cb')}&code_challenge=${'x'.repeat(43)}&state=s1${extra}`;

  it('says who is asking, where the browser returns, what it can do, and what it can never do', async () => {
    api.oauthClients.set('c1', { clientName: 'Claude', redirectHosts: ['claude.ai'] });
    renderAdmin(link());
    expect(await screen.findByRole('heading', { name: 'Connect Claude?' })).toBeTruthy();
    expect(screen.getByText('claude.ai')).toBeTruthy();
    expect(screen.getByText(/Read your projects/)).toBeTruthy();
    expect(screen.getByText(/Nothing is saved until you approve each suggestion/)).toBeTruthy();
    expect(
      screen.getByText(/never publish, delete, upload files or see your password/),
    ).toBeTruthy();
    expect(screen.getByText(/Only approve this if you just started/)).toBeTruthy();
  });

  it('sends the answer and returns the browser to the application', async () => {
    const go = vi.spyOn(navigation, 'goTo').mockImplementation(() => undefined);
    api.oauthClients.set('c1', { clientName: 'Claude', redirectHosts: ['claude.ai'] });
    renderAdmin(link('&scope=content%3Aread'));
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() => {
      expect(go).toHaveBeenCalledWith('https://claude.ai/cb?code=one-time-code&state=s1');
    });
    expect(api.assistant.lastAuthorize).toMatchObject({
      client_id: 'c1',
      scope: 'content:read',
      approve: true,
      state: 's1',
    });
  });

  it('can be denied', async () => {
    const go = vi.spyOn(navigation, 'goTo').mockImplementation(() => undefined);
    api.oauthClients.set('c1', { clientName: 'Claude', redirectHosts: ['claude.ai'] });
    renderAdmin(link());
    fireEvent.click(await screen.findByRole('button', { name: 'Deny' }));
    await waitFor(() => {
      expect(go).toHaveBeenCalledWith('https://claude.ai/cb?error=access_denied&state=s1');
    });
  });

  it('refuses an unknown application or an incomplete link, approving nothing', async () => {
    renderAdmin(link());
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /not valid.*Nothing was approved/,
    );
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    cleanup();
    renderAdmin('/authorize?client_id=c1');
    expect((await screen.findByRole('alert')).textContent).toMatch(/request is incomplete/);
  });

  it('asks a signed-out owner to sign in first and then comes back with the same request', async () => {
    sessionStorage.clear();
    api.oauthClients.set('c1', { clientName: 'Claude', redirectHosts: ['claude.ai'] });
    renderAdmin(link());
    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'me@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'right-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Connect Claude?' })).toBeTruthy();
  });
});

describe('analytics', () => {
  const summary = {
    total: 120,
    perDay: [
      { date: '2026-03-08', count: 20 },
      { date: '2026-03-09', count: 0 },
      { date: '2026-03-10', count: 100 },
    ],
    topPages: [
      { path: '/projects', count: 70 },
      { path: '/about', count: 50 },
    ],
    referrers: [{ host: 'google.com', count: 60 }],
    locales: [
      { locale: 'en', count: 80 },
      { locale: 'ar', count: 40 },
    ],
    devices: [
      { device: 'mobile', count: 90 },
      { device: 'desktop', count: 30 },
    ],
  };

  it('shows totals, the busiest page, and breakdowns with percentages, in plain words', async () => {
    api.analyticsData.current = summary;
    renderAdmin('/analytics');
    expect(await screen.findByText('120')).toBeTruthy();
    expect(screen.getByText('Most viewed page').nextElementSibling?.textContent).toBe('Projects');
    const pages = screen.getByRole('region', { name: 'Top pages' });
    expect(within(pages).getByText('Projects')).toBeTruthy();
    expect(within(pages).getByText('70 · 58%')).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Language' })).getByText('Arabic'),
    ).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Device' })).getByText('Phone')).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Where visitors come from' })).getByText(
        'google.com',
      ),
    ).toBeTruthy();
    expect(screen.getByText(/no cookies, no IP addresses/)).toBeTruthy();
  });

  it('describes the chart for screen readers and offers the same numbers as a table', async () => {
    api.analyticsData.current = summary;
    renderAdmin('/analytics');
    const chart = await screen.findByRole('img', {
      name: /Views per day over 30 days: 120 in total, up to 100 on the busiest day/,
    });
    expect(chart).toBeTruthy();
    fireEvent.click(screen.getByText('Show the numbers as a table'));
    const table = screen.getByRole('table', { name: 'Views per day' });
    expect(within(table).getAllByRole('row')).toHaveLength(4);
  });

  it('changes the time range', async () => {
    api.analyticsData.current = summary;
    renderAdmin('/analytics');
    await screen.findByText('120');
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    await waitFor(() => {
      expect(api.calls.some((c) => c.path === '/api/analytics' && c.body === undefined)).toBe(true);
    });
    expect(screen.getByRole('button', { name: '7 days' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('says plainly when there are no visits yet', async () => {
    renderAdmin('/analytics');
    expect(await screen.findByText(/No visits in this time range yet/)).toBeTruthy();
  });

  it('has no automated accessibility violations', async () => {
    api.analyticsData.current = summary;
    const { container } = renderAdmin('/analytics');
    await screen.findByText('120');
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
