import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const DEFAULT_WORK_TIME = 25;
export const DEFAULT_BREAK_TIME = 5;

export interface TimerToast {
  severity: 'success' | 'error';
  message: string;
}

interface TimerState {
  /** Who the timer belongs to, so another account on this browser never inherits it. */
  userId: string | null;
  /** The server-side session behind the timer; null while idle, before the server answers or on a break. */
  sessionId: string | null;
  selectedTask: string;
  isWorkMode: boolean;
  /** Minutes. */
  workTime: number;
  breakTime: number;
  /** Wall-clock deadline in ms while running, null while paused or idle. */
  endAt: number | null;
  /** Seconds left when the timer last stopped, and the length of the whole period. */
  remaining: number;
  total: number;
  /** Changes with every start and reset, so a late server answer cannot attach to a newer run. */
  run: number;
  toast: TimerToast | null;

  begin: (userId: string | null) => void;
  pause: () => void;
  /** Stops and rewinds the current period. Returns the session to cancel on the server, if any. */
  reset: () => string | null;
  /** Ends the current period and prepares the next one. Returns the session to complete, if any. */
  finish: () => string | null;
}

const secondsLeft = (endAt: number, now: number) => Math.max(0, Math.ceil((endAt - now) / 1000));

export const timeLeft = (s: Pick<TimerState, 'endAt' | 'remaining'>, now: number) =>
  s.endAt === null ? s.remaining : Math.min(s.remaining, secondsLeft(s.endAt, now));

// Kept outside the page and saved, so changing page or reloading never loses a running session.
const useTimerStore = create<TimerState>()(
  persist(
    (set, get) => ({
      userId: null,
      sessionId: null,
      selectedTask: '',
      isWorkMode: true,
      workTime: DEFAULT_WORK_TIME,
      breakTime: DEFAULT_BREAK_TIME,
      endAt: null,
      remaining: DEFAULT_WORK_TIME * 60,
      total: DEFAULT_WORK_TIME * 60,
      run: 0,
      toast: null,

      begin: (userId) =>
        set((s) => ({ userId, endAt: Date.now() + s.remaining * 1000, run: s.run + 1 })),
      pause: () => set((s) => ({ endAt: null, remaining: timeLeft(s, Date.now()) })),
      reset: () => {
        const { sessionId, isWorkMode, workTime, breakTime, run } = get();
        const seconds = (isWorkMode ? workTime : breakTime) * 60;
        set({ sessionId: null, endAt: null, remaining: seconds, total: seconds, run: run + 1 });
        return sessionId;
      },
      finish: () => {
        const { sessionId, isWorkMode } = get();
        set({ isWorkMode: !isWorkMode });
        get().reset();
        return sessionId;
      },
    }),
    {
      name: 'focus-timer',
      partialize: ({
        userId,
        sessionId,
        selectedTask,
        isWorkMode,
        workTime,
        breakTime,
        endAt,
        remaining,
        total,
      }) => ({
        userId,
        sessionId,
        selectedTask,
        isWorkMode,
        workTime,
        breakTime,
        endAt,
        remaining,
        total,
      }),
    },
  ),
);

export default useTimerStore;
