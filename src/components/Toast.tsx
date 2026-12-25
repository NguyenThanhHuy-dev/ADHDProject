import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import useToastStore, { closeToast, undoToast } from '../store/toastStore';

const VISIBLE_MS = 8000;

/** One message at a time. It waits while the pointer or the keyboard is on it. */
const Toast = () => {
  const toast = useToastStore((s) => s.toast);
  const [held, setHeld] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    if (!toast || toast.error || held) return;
    const id = setTimeout(() => void closeToast(), VISIBLE_MS);
    return () => clearTimeout(id);
  }, [toast, held]);

  // Leaving the page or closing the tab ends the chance to undo, so nothing waiting gets lost.
  useEffect(() => {
    const flush = () => {
      if (useToastStore.getState().toast?.commit) void closeToast();
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [pathname]);

  return (
    <div role={toast?.error ? 'alert' : 'status'}>
      {toast && (
        <div
          className="toast"
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          {toast.message}
          <button
            className="link"
            type="button"
            onClick={() => {
              setHeld(false);
              if (toast.undo) undoToast();
              else void closeToast();
            }}
          >
            {toast.undo ? 'Undo' : 'Close'}
          </button>
        </div>
      )}
    </div>
  );
};

export default Toast;
