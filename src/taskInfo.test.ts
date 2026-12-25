import type { Task } from './types';
import { byUrgency, dueText } from './taskInfo';

const now = new Date('2030-01-10T12:00');
const task = (id: string, quadrant: Task['quadrant'], dueDate: string | null = null): Task => ({
  id,
  title: id,
  description: '',
  quadrant,
  dueDate,
  recurrence: 'none',
  steps: [],
  completed: false,
  createdAt: '',
});

it('puts late and due-today tasks first, then goes by quadrant and nearest due date', () => {
  const tasks = [
    task('small', 'q4'),
    task('important', 'q1'),
    task('important, due soon', 'q1', '2030-01-12T09:00'),
    task('due today', 'q3', '2030-01-10T18:00'),
    task('late', 'q3', '2030-01-09T18:00'),
  ];
  expect(byUrgency(tasks, now).map((t) => t.id)).toEqual([
    'late',
    'due today',
    'important, due soon',
    'important',
    'small',
  ]);
});

it('says when a task is due in plain words', () => {
  expect(dueText(task('a', 'q1', '2030-01-10T11:00'), now)).toMatch(/^Late since /);
  expect(dueText(task('a', 'q1', '2030-01-10T18:00'), now)).toMatch(/^Today, /);
  expect(dueText(task('a', 'q1', '2030-01-11T09:00'), now)).toMatch(/^Tomorrow, /);
  expect(dueText({ ...task('a', 'q1'), recurrence: 'daily' }, now)).toBe('Every day');
  expect(dueText({ ...task('a', 'q1', '2030-01-11T09:00'), recurrence: 'weekly' }, now)).toMatch(
    /^Tomorrow, .*, every week$/,
  );
  expect(dueText(task('a', 'q1'), now)).toBe('');
});
