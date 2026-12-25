import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import Pomodoro from './Pomodoro';
import App from '../../App';
import useTimerStore from '../../store/timerStore';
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

const routes = () => ({
  ...emptyAccount,
  'GET /tasks': { body: [task] },
  'POST /sessions/start': { status: 201, body: { id: 's1' } },
  'POST /sessions/:id/complete': {
    body: { alreadyCompleted: false, pointsAwarded: 10, balance: 10, streak: 0 },
  },
  'POST /sessions/:id/cancel': { body: { id: 's1', status: 'abandoned' } },
});

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  useTimerStore.setState(useTimerStore.getInitialState());
});
afterEach(() => vi.useRealTimers());

const pickTaskAndStart = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getAllByRole('combobox')[0]);
  await user.click(within(await screen.findByRole('listbox')).getByText(/Write report/));
  await user.click(screen.getByRole('button', { name: /start/i }));
};

describe('Pomodoro timer', () => {
  it('starts one server session, completes it exactly once and shows the payout, even in StrictMode', async () => {
    const api = mockApi(routes());
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProviders(
      <StrictMode>
        <App />
      </StrictMode>,
      '/pomodoro',
    );
    await screen.findByText('Work Session');

    await pickTaskAndStart(user);
    await waitFor(() => expect(api.count('POST', '/sessions/start')).toBe(1));
    expect(api.calls.find((c) => c.path === '/sessions/start')?.body).toEqual({
      taskId: 't1',
      plannedMinutes: 25,
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(25 * 60 * 1000 + 1000);
    });

    await waitFor(() => expect(api.count('POST', '/sessions/s1/complete')).toBe(1));
    expect(await screen.findByText('Session complete: +10 points')).toBeInTheDocument();
    expect(await screen.findByText('Break Time')).toBeInTheDocument();
  });

  it('cancels the server session when the timer is reset', async () => {
    const api = mockApi(routes());
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProviders(<Pomodoro />);

    await pickTaskAndStart(user);
    await waitFor(() => expect(api.count('POST', '/sessions/start')).toBe(1));
    await user.click(screen.getByRole('button', { name: /reset/i }));
    await waitFor(() => expect(api.count('POST', '/sessions/s1/cancel')).toBe(1));
    expect(api.count('POST', '/sessions/s1/complete')).toBe(0);
  });

  it('keeps Start disabled until a task is selected', async () => {
    mockApi(routes());
    renderWithProviders(<Pomodoro />);
    expect(screen.getByRole('button', { name: /start/i })).toBeDisabled();
    expect(screen.getByText('25:00')).toBeInTheDocument();
  });

  it('stops the timer and explains when the server refuses to start a session', async () => {
    mockApi({
      ...routes(),
      'POST /sessions/start': { status: 404, body: { error: 'Task not found' } },
    });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProviders(<App />, '/pomodoro');
    await screen.findByText('Work Session');
    await pickTaskAndStart(user);
    expect(await screen.findByText('Task not found')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start/i })).toBeInTheDocument();
  });

  const startInApp = async (user: ReturnType<typeof userEvent.setup>) => {
    const view = renderWithProviders(<App />, '/pomodoro');
    await screen.findByText('Work Session');
    await pickTaskAndStart(user);
    await waitFor(() => expect(useTimerStore.getState().sessionId).toBe('s1'));
    return view;
  };
  const goTo = async (user: ReturnType<typeof userEvent.setup>, name: string, heading: string) => {
    await user.click(screen.getAllByRole('button', { name })[0]);
    await screen.findByRole('heading', { name: heading });
  };
  const advance = (minutes: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(minutes * 60_000);
    });

  it('keeps running on another page and completes there', async () => {
    const api = mockApi(routes());
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await startInApp(user);

    await goTo(user, 'Tasks', 'Task List');
    await advance(10);
    await goTo(user, 'Pomodoro', 'Pomodoro Timer');
    expect(screen.getByText(/^1[45]:\d\d$/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();

    await goTo(user, 'Tasks', 'Task List');
    await advance(16);
    expect(await screen.findByText('Session complete: +10 points')).toBeInTheDocument();
    expect(api.count('POST', '/sessions/start')).toBe(1);
    expect(api.count('POST', '/sessions/s1/complete')).toBe(1);
  });

  it('comes back after a reload, even when the time ran out meanwhile', async () => {
    const api = mockApi(routes());
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { unmount } = await startInApp(user);
    unmount();
    const saved = localStorage.getItem('focus-timer')!;
    useTimerStore.setState(useTimerStore.getInitialState());
    localStorage.setItem('focus-timer', saved);
    vi.setSystemTime(Date.now() + 30 * 60_000);
    await useTimerStore.persist.rehydrate();

    renderWithProviders(<App />, '/pomodoro');
    expect(await screen.findByText('Session complete: +10 points')).toBeInTheDocument();
    expect(api.count('POST', '/sessions/s1/complete')).toBe(1);
  });

  it('closing the help does not touch the running session', async () => {
    const api = mockApi(routes());
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await startInApp(user);
    await user.click(screen.getByRole('button', { name: 'Help' }));
    await user.click(await screen.findByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    expect(api.count('POST', '/sessions/s1/cancel')).toBe(0);
  });

  it('cancels a session the server only confirms after the timer was reset', async () => {
    const api = mockApi(routes());
    renderWithProviders(<Pomodoro />);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const realFetch = globalThis.fetch;
    let release = () => {};
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (url.endsWith('/sessions/start')) await new Promise<void>((r) => (release = r));
      return realFetch(url, init);
    });
    await pickTaskAndStart(user);
    await user.click(screen.getByRole('button', { name: /reset/i }));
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
    });
    renderWithProviders(<App />, '/pomodoro');
    expect(await screen.findByText('25:00')).toBeInTheDocument();
    await advance(1);
    expect(api.count('POST', '/sessions/s9/complete')).toBe(0);
  });

  it('shows lifetime totals from the server, not a count of the loaded sessions', async () => {
    const overview = (emptyAccount['GET /stats/overview'] as { body: { focus: object } }).body;
    mockApi({
      ...routes(),
      'GET /stats/overview': {
        body: { ...overview, focus: { ...overview.focus, totalSessions: 177, totalMinutes: 4425 } },
      },
    });
    renderWithProviders(<Pomodoro />);
    expect(await screen.findByText('177')).toBeInTheDocument();
    expect(screen.getByText('4425m')).toBeInTheDocument();
  });
});
