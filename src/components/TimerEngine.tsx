import { useEffect } from 'react';
import { ApiError } from '../api/client';
import { useMe } from '../api/hooks';
import useSoundStore from '../store/soundStore';
import useTimerStore, { timeLeft } from '../store/timerStore';
import { showToast } from '../store/toastStore';
import useSendFinished from './useSendFinished';

const RETRY_MS = 20_000;

/** Finishes the focus timer whichever page is open. Mounted once, in Layout. */
const TimerEngine = () => {
  const { data: user } = useMe();
  const sendFinished = useSendFinished();
  const running = useTimerStore((s) => s.endAt !== null);
  const waiting = useTimerStore((s) => s.unsent.length > 0);
  const owner = useTimerStore((s) => s.userId);
  const foreign = owner !== null && user != null && owner !== user.id;

  useEffect(() => {
    if (foreign) useTimerStore.setState(useTimerStore.getInitialState());
  }, [foreign]);

  // Another tab changed the timer: follow it.
  useEffect(() => {
    const follow = (e: StorageEvent) => {
      if (e.key === useTimerStore.persist.getOptions().name) void useTimerStore.persist.rehydrate();
    };
    window.addEventListener('storage', follow);
    return () => window.removeEventListener('storage', follow);
  }, []);

  useEffect(() => {
    if (!running || foreign) return;
    const id = setInterval(() => {
      const state = useTimerStore.getState();
      if (state.endAt === null || timeLeft(state, Date.now()) > 0) return;
      state.finish();
      useSoundStore.getState().playSound(state.isWorkMode ? 'complete' : 'notification');
    }, 250);
    return () => clearInterval(id);
  }, [running, foreign]);

  useEffect(() => {
    if (!waiting || foreign) return;
    const retry = () => sendFinished().catch(() => {});
    sendFinished().catch((error: unknown) => {
      if (!(error instanceof ApiError))
        showToast({
          message: 'No connection. Your session is saved and counts once you are back online.',
          error: true,
        });
    });
    const id = setInterval(retry, RETRY_MS);
    window.addEventListener('online', retry);
    return () => {
      clearInterval(id);
      window.removeEventListener('online', retry);
    };
  }, [waiting, foreign, sendFinished]);

  return null;
};

export default TimerEngine;
