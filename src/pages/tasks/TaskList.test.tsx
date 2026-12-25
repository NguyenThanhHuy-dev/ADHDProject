import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Toast from '../../components/Toast';
import useTimerStore from '../../store/timerStore';
import useToastStore, { closeToast } from '../../store/toastStore';
import TaskList from './TaskList';
import { emptyAccount, mockApi, renderWithProviders } from '../../test/mockApi';

const task = (over: object = {}) => ({
  id: 't1',
  title: 'Write report',
  description: 'Draft',
  quadrant: 'q1',
  recurrence: 'none',
  steps: [],
  dueAt: null,
  completedAt: null,
  createdAt: '2030-01-01T00:00:00.000Z',
  ...over,
});

const page = (
  <>
    <TaskList />
    <Toast />
  </>
);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
/** Opens the full form and types a title. */
const newTask = async (title: string) => {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /with a due date/ }));
  const form = within(screen.getByRole('dialog', { name: 'New task' }));
  await user.type(form.getByRole('textbox', { name: 'Title' }), title);
  return { user, form };
};

beforeEach(() => {
  useToastStore.setState({ toast: null });
  useTimerStore.setState(useTimerStore.getInitialState());
});

describe('TaskList', () => {
  it('lists tasks under their quadrant', async () => {
    mockApi({
      ...emptyAccount,
      'GET /tasks': { body: [task(), task({ id: 't2', title: 'Tidy desk', quadrant: 'q4' })] },
    });
    renderWithProviders(page);
    const first = await screen.findByRole('region', { name: 'Urgent & Important' });
    expect(within(first).getByText('Write report')).toBeInTheDocument();
    const last = screen.getByRole('region', { name: 'Not Urgent, Not Important' });
    expect(within(last).getByText('Tidy desk')).toBeInTheDocument();
  });

  it('adds a task from one field, in the chosen quadrant, without a due date', async () => {
    const api = mockApi({ ...emptyAccount, 'POST /tasks': { status: 201, body: task() } });
    renderWithProviders(page);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('checkbox', { name: 'Important' }));
    await user.type(screen.getByRole('textbox', { name: 'Add a task' }), 'Plan sprint{Enter}');
    expect(await screen.findByText('Added to Important, Not Urgent')).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === 'POST')!.body).toMatchObject({
      title: 'Plan sprint',
      quadrant: 'q2',
      dueAt: null,
    });
    expect(screen.getByRole('textbox', { name: 'Add a task' })).toHaveValue('');
  });

  it('sends due date, repeat and priority from the full form', async () => {
    const api = mockApi({ ...emptyAccount, 'POST /tasks': { status: 201, body: task() } });
    renderWithProviders(page);
    const { user, form } = await newTask('Water plants');
    await user.click(form.getByRole('checkbox', { name: 'Urgent' }));
    await user.click(form.getByRole('radio', { name: 'Tomorrow' }));
    expect(form.getByText('If it is late, you lose 5 points.')).toBeInTheDocument();
    await user.click(form.getByRole('radio', { name: 'Every week' }));
    await user.click(form.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.count('POST', '/tasks')).toBe(1));

    const body = api.calls.find((c) => c.method === 'POST')!.body as Record<string, string>;
    expect(body).toMatchObject({ title: 'Water plants', quadrant: 'q3', recurrence: 'weekly' });
    const now = new Date();
    const endOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 23, 59);
    expect(body.dueAt).toBe(endOfTomorrow.toISOString());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it("keeps the form open and shows the server's message when saving fails", async () => {
    mockApi({
      ...emptyAccount,
      'POST /tasks': { status: 400, body: { error: 'Due date is in the past' } },
    });
    renderWithProviders(page);
    const { user, form } = await newTask('Too late');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Due date is in the past')).toBeInTheDocument();
    expect(form.getByRole('textbox', { name: 'Title' })).toHaveValue('Too late');
  });

  it('edits a task without touching the due date it already had', async () => {
    const dueAt = '2020-01-01T10:00:00.000Z';
    const api = mockApi({
      ...emptyAccount,
      'GET /tasks': { body: [task({ dueAt })] },
      'PATCH /tasks/:id': { body: task() },
    });
    renderWithProviders(page);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit Write report' }));
    const form = within(screen.getByRole('dialog', { name: 'Edit task' }));
    await user.click(form.getByRole('checkbox', { name: 'Urgent' }));
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved in Important, Not Urgent')).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === 'PATCH')!.body).toMatchObject({
      title: 'Write report',
      description: 'Draft',
      quadrant: 'q2',
      dueAt,
    });
  });

  it('finishes a task once the chance to undo has passed', async () => {
    const api = mockApi({
      ...emptyAccount,
      'GET /tasks': { body: [task()] },
      'POST /tasks/:id/complete': { body: { ...task(), pointsAwarded: 15 } },
    });
    renderWithProviders(page);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Finish Write report' }));
    expect(screen.getByText('Task finished: +15 points')).toBeInTheDocument();
    expect(screen.queryByText('Write report')).not.toBeInTheDocument();
    expect(api.count('POST', '/tasks/t1/complete')).toBe(0);
    await act(closeToast);
    expect(api.count('POST', '/tasks/t1/complete')).toBe(1);
  });

  it('brings a deleted task back with Undo and never tells the server', async () => {
    const api = mockApi({
      ...emptyAccount,
      'GET /tasks': { body: [task()] },
      'DELETE /tasks/:id': { status: 204 },
    });
    renderWithProviders(page);
    const user = userEvent.setup();
    const remove = async () => {
      await user.click(await screen.findByRole('button', { name: 'Edit Write report' }));
      await user.click(button('Delete task'));
      expect(screen.queryByText('Write report')).not.toBeInTheDocument();
    };
    await remove();
    await user.click(button('Undo'));
    expect(screen.getByText('Write report')).toBeInTheDocument();
    expect(api.count('DELETE', '/tasks/t1')).toBe(0);

    await remove();
    await act(closeToast);
    expect(api.count('DELETE', '/tasks/t1')).toBe(1);
  });

  it('puts a task back and says why when the server refuses', async () => {
    mockApi({
      ...emptyAccount,
      'GET /tasks': { body: [task()] },
      'POST /tasks/:id/complete': { status: 500, body: { error: 'Internal server error' } },
    });
    renderWithProviders(page);
    await userEvent.setup().click(await screen.findByRole('button', { name: /^Finish/ }));
    await act(closeToast);
    expect(await screen.findByText('Internal server error')).toBeInTheDocument();
    expect(screen.getByText('Write report')).toBeInTheDocument();
  });

  it('chooses a task for the timer', async () => {
    mockApi({ ...emptyAccount, 'GET /tasks': { body: [task({ quadrant: 'q4' })] } });
    renderWithProviders(page);
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Focus on Write report' }));
    expect(useTimerStore.getState()).toMatchObject({ selectedTask: 't1', workTime: 15 });
  });

  it('flags a late task and labels a repeating one', async () => {
    mockApi({
      ...emptyAccount,
      'GET /tasks': {
        body: [
          task({ dueAt: '2020-01-01T10:00:00.000Z' }),
          task({ id: 't2', title: 'Walk', recurrence: 'daily' }),
        ],
      },
    });
    renderWithProviders(page);
    expect(await screen.findByText(/^Late since/)).toBeInTheDocument();
    expect(screen.getByText('Every day')).toBeInTheDocument();
  });
});
