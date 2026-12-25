import { useCallback } from 'react';
import { ApiError } from '../api/client';
import { useCompleteSession } from '../api/hooks';
import useTimerStore from '../store/timerStore';
import { showToast } from '../store/toastStore';

let sending: Promise<void> | null = null;

/**
 * Reports finished sessions to the server, which checks the elapsed time itself and pays the points.
 * A session leaves the saved list only once the server has answered for good, so points survive a lost
 * connection. Rejects while the server cannot be reached.
 */
const useSendFinished = () => {
  const { mutateAsync } = useCompleteSession();

  return useCallback(() => {
    const drop = (id: string) =>
      useTimerStore.setState((s) => ({ unsent: s.unsent.filter((other) => other !== id) }));

    const send = async () => {
      for (const id of useTimerStore.getState().unsent) {
        try {
          const { alreadyCompleted, pointsAwarded } = await mutateAsync(id);
          drop(id);
          if (alreadyCompleted) continue;
          showToast({
            message: pointsAwarded
              ? `Session complete: +${pointsAwarded} points`
              : 'Session complete',
          });
        } catch (error) {
          // Anything else (offline, signed out, server clock a little behind) can still work later.
          if (!(error instanceof ApiError && [400, 404, 409].includes(error.status))) throw error;
          drop(id);
          showToast({ message: error.message, error: true });
        }
      }
    };

    sending ??= send().finally(() => (sending = null));
    return sending;
  }, [mutateAsync]);
};

export default useSendFinished;
