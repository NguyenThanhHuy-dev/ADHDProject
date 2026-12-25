import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Task } from '../types';

export const DEFAULT_WORK_TIME = 25;
export const DEFAULT_BREAK_TIME = 5;
/** Tasks that are neither urgent nor important get a short session. */
const SMALL_TASK_TIME = 15;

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
  /** Finished sessions the server has not confirmed yet. */
  unsent: string[];

  begin: (userId: string | null) => void;
  pause: () => void;
  /** Stops and rewinds the current period. Returns the session to cancel on the server, if any. */
  reset: () => string | null;
  /** Ends the current period. After work the break runs by itself; after a break, work waits for Start. */
  finish: () => void;
  /** Chooses what to work on. Before a session starts, this also fits the length to the task. */
  pickTask: (task: Task) => void;
  setWorkTime: (minutes: number) => void;
  /** Also stretches or shortens a break that is already running. */
  setBreakTime: (minutes: number) => void;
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
      unsent: [],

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
        const { isWorkMode, workTime, breakTime, sessionId, endAt, unsent, run } = get();
        const seconds = (isWorkMode ? breakTime : workTime) * 60;
        set({
          isWorkMode: !isWorkMode,
          sessionId: null,
          unsent: isWorkMode && sessionId ? [...unsent, sessionId] : unsent,
          // Counted from the deadline, so a break that passed while the app was closed is over too.
          endAt: isWorkMode ? (endAt ?? Date.now()) + seconds * 1000 : null,
          remaining: seconds,
          total: seconds,
          run: run + 1,
        });
      },
      pickTask: ({ id, quadrant }) => {
        set({ selectedTask: id });
        const { isWorkMode, endAt, sessionId, workTime, setWorkTime } = get();
        if (!isWorkMode || endAt !== null || sessionId) return;
        if (quadrant === 'q4') setWorkTime(SMALL_TASK_TIME);
        else if (workTime === SMALL_TASK_TIME) setWorkTime(DEFAULT_WORK_TIME);
      },
      setWorkTime: (minutes) => {
        set({ workTime: minutes });
        if (get().isWorkMode) get().reset();
      },
      setBreakTime: (minutes) =>
        set((s) => {
          const change = minutes * 60 - s.total;
          return {
            breakTime: minutes,
            total: minutes * 60,
            remaining: Math.max(0, s.remaining + change),
            endAt: s.endAt && s.endAt + change * 1000,
          };
        }),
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
        unsent,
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
        unsent,
      }),
    },
  ),
);

const subscribe = (onChange: () => void) => {
  const id = setInterval(onChange, 250);
  const unsubscribe = useTimerStore.subscribe(onChange);
  return () => {
    clearInterval(id);
    unsubscribe();
  };
};

/** Seconds left, live. Read from the wall clock, so a throttled background tab cannot make it drift. */
export const useTimeLeft = () =>
  useSyncExternalStore(subscribe, () => timeLeft(useTimerStore.getState(), Date.now()));

export default useTimerStore;
