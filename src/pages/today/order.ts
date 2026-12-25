import type { QuadrantId, Task } from '../../types';

/** What finishing a task pays. The server decides; this only announces it. */
export const TASK_POINTS: Record<QuadrantId, number> = { q1: 15, q2: 10, q3: 5, q4: 1 };

const dayKey = (d: Date) => d.toLocaleDateString('en-CA');

/** What to do next: due today or late first, then by quadrant, then the nearest due date. */
export const byUrgency = (tasks: Task[], now: Date): Task[] => {
  const today = dayKey(now);
  // `dueDate` is a local "YYYY-MM-DDTHH:mm" string, so text order is time order.
  const rank = (t: Task) =>
    [t.dueDate && t.dueDate.slice(0, 10) <= today ? '0' : '1', t.quadrant, t.dueDate ?? '9'].join();
  return [...tasks].sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0));
};

export const dueText = ({ dueDate, recurrence }: Task, now: Date): string => {
  if (!dueDate)
    return recurrence === 'none' ? '' : `Every ${recurrence === 'daily' ? 'day' : 'week'}`;
  const due = new Date(dueDate);
  const time = due.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (due < now) return 'Late';
  if (dayKey(due) === dayKey(now)) return `Today, ${time}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (dayKey(due) === dayKey(tomorrow)) return `Tomorrow, ${time}`;
  return due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
