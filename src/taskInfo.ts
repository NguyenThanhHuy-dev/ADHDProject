import type { QuadrantId, Task } from './types';

/** `points` is what finishing pays and what missing the due date costs. The server decides; this only announces it. */
export const QUADRANTS: Record<QuadrantId, { title: string; advice: string; points: number }> = {
  q1: { title: 'Urgent & Important', advice: 'Do these first', points: 15 },
  q2: { title: 'Important, Not Urgent', advice: 'Plan time for these', points: 10 },
  q3: { title: 'Urgent, Not Important', advice: 'Keep these short', points: 5 },
  q4: { title: 'Not Urgent, Not Important', advice: 'Only if time is left', points: 1 },
};
export const QUADRANT_IDS = Object.keys(QUADRANTS) as QuadrantId[];

export const toQuadrant = (important: boolean, urgent: boolean): QuadrantId =>
  important ? (urgent ? 'q1' : 'q2') : urgent ? 'q3' : 'q4';

export const pointsText = (points: number) => `${points} point${points === 1 ? '' : 's'}`;

/** Local "YYYY-MM-DD". */
export const dayKey = (d: Date) => d.toLocaleDateString('en-CA');
export const nextDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);

/** What to do next: due today or late first, then by quadrant, then the nearest due date. */
export const byUrgency = (tasks: Task[], now: Date): Task[] => {
  const today = dayKey(now);
  // `dueDate` is a local "YYYY-MM-DDTHH:mm" string, so text order is time order.
  const rank = (t: Task) =>
    [t.dueDate && t.dueDate.slice(0, 10) <= today ? '0' : '1', t.quadrant, t.dueDate ?? '9'].join();
  return [...tasks].sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0));
};

export const isLate = ({ dueDate }: Task, now: Date) => dueDate !== null && new Date(dueDate) < now;

export const dueText = (task: Task, now: Date): string => {
  const parts: string[] = [];
  if (task.dueDate) {
    const due = new Date(task.dueDate);
    const time = due.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const day = due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const today = dayKey(due) === dayKey(now);
    if (isLate(task, now)) parts.push(`Late since ${today ? time : day}`);
    else if (today) parts.push(`Today, ${time}`);
    else if (dayKey(due) === dayKey(nextDay(now))) parts.push(`Tomorrow, ${time}`);
    else parts.push(day);
  }
  if (task.recurrence !== 'none')
    parts.push(task.recurrence === 'daily' ? 'every day' : 'every week');
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};
