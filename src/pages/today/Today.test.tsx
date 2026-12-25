import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import App from '../../App';
import useTimerStore from '../../store/timerStore';
import useToastStore from '../../store/toastStore';
import { emptyAccount, mockApi, renderWithProviders } from '../../test/mockApi';

const task = {
  id: 't1',
  title: 'Write report',
  description: '',
  quadrant: 'q1',
  recurrence: 'none',
  steps: [],
  dueAt: null,
  completedAt: null,
  createdAt: '2030-01-01T00:00:00.000Z',
};
const second = { ...task, id: 't2', title: 'Water plants', quadrant: 'q4' };

const routes = () => ({
  ...emptyAccount,
  'GET /tasks': { body: [second, task] },
  'POST /tasks/:id/complete': { body: { ...task, pointsAwarded: 15 } },
  'POST /sessions/start': { status: 201, body: { id: 's1' } },
  'POST /sessions/:id/complete': {
    body: { alreadyCompleted: false, pointsAwarded: 10, balance: 10, streak: 0 },
  },
  'POST /sessions/:id/cancel': { body: { id: 's1', status: 'abandoned' } },
});

// These pages pull in MUI; load them here so that time does not count against a test.
beforeAll(() => Promise.all([import('../tasks/TaskList'), import('../rewards/Rewards')]), 30_000);

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  useTimerStore.setState(useTimerStore.getInitialState());
  useToastStore.setState({ toast: null });
});
afterEach(() => vi.useRealTimers());

const setup = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
type User = ReturnType<typeof setup>;

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const clock = () => screen.getByRole('timer').getAttribute('aria-label');
const advance = (minutes: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(minutes * 60_000);
  });
const openToday = async () => {
  const view = renderWithProviders(<App />, '/');
  await screen.findByRole('heading', { name: 'Write report' });
  return view;
};
const start = async (user: User) => {
  await user.click(button('Start'));
  await waitFor(() => expect(useTimerStore.getState().sessionId).toBe('s1'));
};
/** Makes the network fail for paths that contain `part`, until told otherwise. */
const cutNetwork = (part: string) => {
  const realFetch = globalThis.fetch;
  let down = true;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (down && url.includes(part)) throw new TypeError('Failed to fetch');
    return realFetch(url, init);
  });
  return () => (down = false);
};

describe('Today', () => {
  it('offers the most important task and starts it with one click', async () => {
    const api = mockApi(routes());
    const user = setup();
    await openToday();
    expect(clock()).toBe('25:00');
    await start(user);
    expect(api.calls.find((c) => c.path === '/sessions/start')?.body).toEqual({
      taskId: 't1',
      plannedMinutes: 25,
    });
    expect(button('Pause')).toHaveFocus();
  });

  it('completes the session exactly once and runs the break by itself, even in StrictMode', async () => {
    const api = mockApi(routes());
    const user = setup();
    renderWithProviders(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    await screen.findByRole('heading', { name: 'Write report' });
    await start(user);
    await advance(25.05);

    expect(await screen.findByText('Session complete: +10 points')).toBeInTheDocument();
    expect(api.count('POST', '/sessions/start')).toBe(1);
    expect(api.count('POST', '/sessions/s1/complete')).toBe(1);
    expect(screen.getByRole('heading', { name: 'Take a break' })).toBeInTheDocument();
    expect(clock()).toMatch(/^04:5\d$/);

    await user.click(screen.getByRole('radio', { name: '10' }));
    expect(clock()).toMatch(/^09:5\d$/);
    await advance(10);
    expect(button('Start')).toBeInTheDocument();
  });

  it('sets the length with one click, and a small task gets a short session', async () => {
    mockApi(routes());
    const user = setup();
    await openToday();
    await user.click(screen.getByRole('radio', { name: '45' }));
    expect(clock()).toBe('45:00');
    await user.click(button(/Water plants/));
    expect(screen.getByRole('heading', { name: 'Water plants' })).toBeInTheDocument();
    expect(clock()).toBe('15:00');
    expect(button('Start')).toHaveFocus();
  });

  it('pauses and resumes the same session', async () => {
    const api = mockApi(routes());
    const user = setup();
    await openToday();
    await start(user);
    await advance(5);
    await user.click(button('Pause'));
    const left = clock();
    await advance(5);
    expect(clock()).toBe(left);
    await user.click(button('Resume'));
    expect(button('Pause')).toBeInTheDocument();
    expect(api.count('POST', '/sessions/start')).toBe(1);
  });

  it('ends a session only after the chance to undo has passed', async () => {
    const api = mockApi(routes());
    const user = setup();
    await openToday();
    await start(user);
    await advance(5);

    await user.click(button('End session'));
    expect(clock()).toBe('25:00');
    await user.click(button('Undo'));
    expect(button('Pause')).toBeInTheDocument();
    expect(clock()).toMatch(/^(20:00|19:5\d)$/);
    expect(api.count('POST', '/sessions/s1/cancel')).toBe(0);

    await user.click(button('End session'));
    await advance(0.2);
    expect(api.count('POST', '/sessions/s1/cancel')).toBe(1);
  });

  it('finishes a task with undo, and moves on to the next one', async () => {
    const api = mockApi(routes());
    const user = setup();
    await openToday();
    await user.click(button('Finish task'));
    expect(screen.getByRole('heading', { name: 'Water plants' })).toBeInTheDocument();
    await user.click(button('Undo'));
    expect(screen.getByRole('heading', { name: 'Write report' })).toBeInTheDocument();
    await advance(0.2);
    expect(api.count('POST', '/tasks/t1/complete')).toBe(0);

    // Leaving the page sends it at once.
    await user.click(button('Finish task'));
    await user.click(screen.getByRole('link', { name: 'Rewards' }));
    await waitFor(() => expect(api.count('POST', '/tasks/t1/complete')).toBe(1));
  });

  it('with no tasks, asks for one and leaves Start ready', async () => {
    let tasks: object[] = [];
    const api = mockApi({
      ...routes(),
      'GET /tasks': () => ({ body: tasks }),
      'POST /tasks': () => {
        tasks = [task];
        return { status: 201, body: task };
      },
    });
    const user = setup();
    renderWithProviders(<App />);
    await user.type(
      await screen.findByRole('textbox', { name: 'Type a task and press Enter' }),
      'Write report{Enter}',
    );
    await waitFor(() => expect(button('Start')).toHaveFocus());
    expect(api.calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      title: 'Write report',
    });
  });

  it('stops the timer and explains when the server refuses to start a session', async () => {
    mockApi({
      ...routes(),
      'POST /sessions/start': { status: 404, body: { error: 'Task not found' } },
    });
    const user = setup();
    await openToday();
    await user.click(button('Start'));
    expect(await screen.findByText('Task not found')).toBeInTheDocument();
    expect(button('Start')).toBeInTheDocument();
    expect(clock()).toBe('25:00');
  });

  it('stays in sight on other pages and completes there', async () => {
    const api = mockApi(routes());
    const user = setup();
    await openToday();
    await start(user);
    await user.click(screen.getByRole('link', { name: 'Tasks' }));
    await screen.findByRole('heading', { name: 'Task List' });
    await advance(10);
    const status = screen.getByRole('link', { name: '15 min left' });
    expect(document.title).toBe('15 min left - ADHD Focus');
    await user.click(status);
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Tasks' }));
    await advance(16);
    expect(await screen.findByText('Session complete: +10 points')).toBeInTheDocument();
    expect(api.count('POST', '/sessions/start')).toBe(1);
    expect(api.count('POST', '/sessions/s1/complete')).toBe(1);
  });

  it('comes back after a reload, even when session and break ran out meanwhile', async () => {
    const api = mockApi(routes());
    const user = setup();
    const { unmount } = await openToday();
    await start(user);
    unmount();
    const saved = localStorage.getItem('focus-timer')!;
    useTimerStore.setState(useTimerStore.getInitialState());
    localStorage.setItem('focus-timer', saved);
    vi.setSystemTime(Date.now() + 40 * 60_000);
    await useTimerStore.persist.rehydrate();

    renderWithProviders(<App />);
    expect(await screen.findByText('Session complete: +10 points')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Start' })).toBeInTheDocument();
    expect(api.count('POST', '/sessions/s1/complete')).toBe(1);
  });

  it('keeps a finished session when the network is down, and sends it once it is back', async () => {
    const api = mockApi(routes());
    const user = setup();
    await openToday();
    await start(user);
    const restore = cutNetwork('/complete');
    await advance(25.05);
    expect(await screen.findByText(/^No connection/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('focus-timer')!).state.unsent).toEqual(['s1']);

    restore();
    act(() => void window.dispatchEvent(new Event('online')));
    expect(await screen.findByText('Session complete: +10 points')).toBeInTheDocument();
    expect(useTimerStore.getState().unsent).toEqual([]);
    expect(api.count('POST', '/sessions/s1/complete')).toBe(1);
  });

  it('settles a waiting session before it starts the next one', async () => {
    const api = mockApi(routes());
    const user = setup();
    await openToday();
    await start(user);
    const restore = cutNetwork('/complete');
    await advance(25.05);
    await user.click(button('Skip break'));
    restore();
    await user.click(button('Start'));
    await waitFor(() => expect(api.count('POST', '/sessions/start')).toBe(2));
    const paths = api.calls.filter((c) => c.method === 'POST').map((c) => c.path);
    expect(paths).toEqual(['/sessions/start', '/sessions/s1/complete', '/sessions/start']);
  });

  it('cancels a session the server only confirms after the timer was ended', async () => {
    const api = mockApi(routes());
    const user = setup();
    await openToday();
    const realFetch = globalThis.fetch;
    let release = () => {};
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (url.endsWith('/sessions/start')) await new Promise<void>((r) => (release = r));
      return realFetch(url, init);
    });
    await user.click(button('Start'));
    await user.click(button('End session'));
    release();
    await waitFor(() => expect(api.count('POST', '/sessions/s1/cancel')).toBe(1));
    expect(useTimerStore.getState().sessionId).toBeNull();
  });

  it("drops a timer that belongs to another account's session", async () => {
    const api = mockApi(routes());
    useTimerStore.setState({
      userId: 'someone-else',
      sessionId: 's9',
      endAt: Date.now() - 1000,
      unsent: ['s8'],
    });
    await openToday();
    expect(clock()).toBe('25:00');
    await advance(1);
    expect(api.calls.filter((c) => /s[89]/.test(c.path))).toEqual([]);
  });

  it('shows how much of the daily goal is left', async () => {
    mockApi({
      ...routes(),
      'GET /sessions/streak': {
        body: { currentStreak: 5, lastStreakDate: null, goalReachedToday: false, nextBonus: 60 },
      },
      'GET /stats/heatmap': {
        body: {
          timeZone: 'UTC',
          from: '2030-01-01',
          to: '2030-01-01',
          days: [{ date: '2030-01-01', minutes: 25, sessions: 1 }],
        },
      },
    });
    await openToday();
    expect(
      await screen.findByText('35 more keeps your 5 day streak and earns 60 points.'),
    ).toBeInTheDocument();
  });
});
