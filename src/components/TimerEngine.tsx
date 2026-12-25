import { useEffect, useRef } from 'react';
import { Alert, Snackbar } from '@mui/material';
import { useCompleteSession, useMe } from '../api/hooks';
import useSoundStore from '../store/soundStore';
import useTimerStore, { timeLeft } from '../store/timerStore';

/** Finishes the focus timer whichever page is open, and shows its messages. Mounted once, in Layout. */
const TimerEngine = () => {
  const { data: user } = useMe();
  const completeSession = useCompleteSession();
  const playSound = useSoundStore((state) => state.playSound);
  const running = useTimerStore((s) => s.endAt !== null);
  const owner = useTimerStore((s) => s.userId);
  const toast = useTimerStore((s) => s.toast);
  const foreign = owner !== null && user != null && owner !== user.id;
  const closeToast = () => useTimerStore.setState({ toast: null });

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

  const handleTimerComplete = () => {
    const wasWork = useTimerStore.getState().isWorkMode;
    const id = useTimerStore.getState().finish();
    playSound(wasWork ? 'complete' : 'notification');
    if (!id) return;
    // The server checks the elapsed time itself, records the session and pays the points.
    completeSession.mutate(id, {
      onSuccess: ({ pointsAwarded }) =>
        useTimerStore.setState({
          toast: {
            severity: 'success',
            message: pointsAwarded
              ? `Session complete: +${pointsAwarded} points`
              : 'Session complete',
          },
        }),
      onError: ({ message }) => useTimerStore.setState({ toast: { severity: 'error', message } }),
    });
  };

  const onCompleteRef = useRef(handleTimerComplete);
  useEffect(() => {
    onCompleteRef.current = handleTimerComplete;
  });

  useEffect(() => {
    if (!running || foreign) return;
    const id = setInterval(() => {
      const state = useTimerStore.getState();
      if (state.endAt !== null && timeLeft(state, Date.now()) === 0) onCompleteRef.current();
    }, 250);
    return () => clearInterval(id);
  }, [running, foreign]);

  return (
    <Snackbar
      open={toast !== null}
      autoHideDuration={5000}
      onClose={closeToast}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      <Alert severity={toast?.severity ?? 'success'} onClose={closeToast} variant="filled">
        {toast?.message}
      </Alert>
    </Snackbar>
  );
};

export default TimerEngine;
