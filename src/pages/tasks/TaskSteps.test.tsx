import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import useToastStore, { closeToast } from '../../store/toastStore';
import TaskSteps from './TaskSteps';
import { emptyAccount, mockApi, renderWithProviders } from '../../test/mockApi';
import type { Task } from '../../types';

const task = (steps: Task['steps'] = []): Task => ({
  id: 't1',
  title: 'Write the report',
  description: '',
  quadrant: 'q1',
  dueDate: null,
  recurrence: 'none',
  steps,
  completed: false,
  createdAt: '2030-01-01T00:00:00.000Z',
});

const steps = [
  { id: 's1', title: 'Open the template', position: 0, done: true },
  { id: 's2', title: 'Write the intro', position: 1, done: false },
];

beforeEach(() => useToastStore.setState({ toast: null }));

describe('TaskSteps', () => {
  it('removes a step once the chance to undo has passed', async () => {
    const api = mockApi({
      ...emptyAccount,
      'DELETE /tasks/:taskId/steps/:stepId': { status: 204 },
    });
    renderWithProviders(<TaskSteps task={task(steps)} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /steps 1\/2/i }));
    await user.click(screen.getByRole('button', { name: 'Remove step Write the intro' }));
    expect(screen.queryByText('Write the intro')).not.toBeInTheDocument();
    expect(api.count('DELETE', '/tasks/t1/steps/s2')).toBe(0);
    await act(closeToast);
    expect(api.count('DELETE', '/tasks/t1/steps/s2')).toBe(1);
  });

  it('shows progress and lets the user tick a step', async () => {
    const api = mockApi({
      ...emptyAccount,
      'PATCH /tasks/:taskId/steps/:stepId': { body: { ...steps[1], done: true } },
    });
    renderWithProviders(<TaskSteps task={task(steps)} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /steps 1\/2/i }));
    await user.click(await screen.findByRole('checkbox', { name: 'Write the intro' }));
    await waitFor(() => expect(api.count('PATCH', '/tasks/t1/steps/s2')).toBe(1));
    expect(api.calls.find((c) => c.method === 'PATCH')!.body).toEqual({ done: true });
  });

  it('adds a typed step', async () => {
    const api = mockApi({
      ...emptyAccount,
      'POST /tasks/:taskId/steps': { status: 201, body: [] },
    });
    renderWithProviders(<TaskSteps task={task()} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /add steps/i }));
    await user.type(
      await screen.findByRole('textbox', { name: 'Add a small step' }),
      'Open the file',
    );
    await user.click(screen.getByRole('button', { name: /^add$/i }));
    await waitFor(() => expect(api.count('POST', '/tasks/t1/steps')).toBe(1));
    expect(api.calls.find((c) => c.method === 'POST')!.body).toEqual({ titles: ['Open the file'] });
  });
});

describe('TaskSteps optimistic ticking', () => {
  it('shows the tick immediately and puts it back if the server refuses', async () => {
    mockApi({
      ...emptyAccount,
      'GET /tasks': {
        body: [
          {
            id: 't1',
            title: 'Write the report',
            description: '',
            quadrant: 'q1',
            recurrence: 'none',
            dueAt: null,
            completedAt: null,
            createdAt: '2030-01-01T00:00:00.000Z',
            steps,
          },
        ],
      },
      'PATCH /tasks/:taskId/steps/:stepId': {
        status: 500,
        body: { error: 'Internal server error' },
      },
    });
    const { default: TaskList } = await import('./TaskList');
    renderWithProviders(<TaskList />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /steps 1\/2/i }));
    const box = await screen.findByRole('checkbox', { name: 'Write the intro' });
    await user.click(box);
    // Refused by the server: the box ends up unticked again.
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Write the intro' })).not.toBeChecked(),
    );
    expect(screen.getByRole('button', { name: /steps 1\/2/i })).toBeInTheDocument();
  });
});
