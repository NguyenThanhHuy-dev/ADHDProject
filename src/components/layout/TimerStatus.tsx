import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import useTimerStore, { useTimeLeft } from '../../store/timerStore';

/** Keeps the timer in sight away from Today: in the header and in the browser tab. Whole minutes, so it stays calm. */
const TimerStatus = ({ page, onToday }: { page?: string; onToday: boolean }) => {
  const minutes = Math.ceil(useTimeLeft() / 60);
  const running = useTimerStore((s) => s.endAt !== null);
  const paused = useTimerStore((s) => s.endAt === null && s.sessionId !== null);
  const isWorkMode = useTimerStore((s) => s.isWorkMode);

  const text = paused ? 'Paused' : `${minutes} min ${isWorkMode ? 'left' : 'break'}`;
  const active = running || paused;

  useEffect(() => {
    document.title = [active ? text : page, 'ADHD Focus'].filter(Boolean).join(' - ');
    return () => {
      document.title = 'ADHD Focus';
    };
  }, [active, text, page]);

  if (!active || onToday) return null;
  return (
    <Link className="timer-link" to="/">
      {text}
    </Link>
  );
};

export default TimerStatus;
