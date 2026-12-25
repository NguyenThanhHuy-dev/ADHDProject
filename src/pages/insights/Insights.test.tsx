import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Insights from './Insights';
import { emptyAccount, mockApi, renderWithProviders } from '../../test/mockApi';

describe('Insights', () => {
  it('shows the numbers, the golden hour and one calendar cell per day', async () => {
    mockApi({
      ...emptyAccount,
      'GET /stats/heatmap': {
        body: {
          timeZone: 'UTC',
          from: '2030-06-10',
          to: '2030-06-16',
          days: [
            { date: '2030-06-10', minutes: 0, sessions: 0 },
            { date: '2030-06-11', minutes: 25, sessions: 1 },
            { date: '2030-06-12', minutes: 70, sessions: 2 },
            { date: '2030-06-13', minutes: 130, sessions: 4 },
            { date: '2030-06-14', minutes: 0, sessions: 0 },
            { date: '2030-06-15', minutes: 0, sessions: 0 },
            { date: '2030-06-16', minutes: 0, sessions: 0 },
          ],
        },
      },
      'GET /stats/hours': {
        body: { timeZone: 'UTC', hours: [{ hour: 9, minutes: 90 }], bestHour: 9 },
      },
      'GET /stats/overview': {
        body: {
          timeZone: 'UTC',
          tasks: {
            done: 3,
            open: 1,
            completionRate: 75,
            byQuadrant: [{ quadrant: 'q1', done: 3, open: 1 }],
          },
          focus: {
            totalMinutes: 225,
            totalSessions: 7,
            activeDays: 3,
            avgMinutesPerActiveDay: 75,
            bestDay: { day: '2030-06-13', minutes: 130 },
            longestStreakDays: 2,
          },
        },
      },
    });
    const { container } = renderWithProviders(<Insights />);

    expect(
      await screen.findByRole('heading', { name: /You focus best around 09:00/ }),
    ).toBeInTheDocument();
    // The last seven days and all time are the same 225 minutes here; days off count as zero.
    expect(screen.getByRole('heading', { name: '3 h 45 min of focus' })).toBeInTheDocument();
    expect(screen.getByText('3 h 45 min')).toBeInTheDocument();
    expect(screen.getByText('2 days')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Urgent & Important' })).toHaveValue(3);
    expect(screen.getByText('3 of 4')).toBeInTheDocument();

    const levels = [...container.querySelectorAll('[data-level]')].map((el) =>
      el.getAttribute('data-level'),
    );
    expect(levels).toEqual(['0', '1', '3', '4', '0', '0', '0']);

    const calendar = screen.getByRole('slider', { name: /Focus by day/ });
    expect(calendar).toHaveAttribute('aria-valuetext', 'Sun, Jun 16: 0 min, 0 sessions');
    calendar.focus();
    await userEvent.setup().keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    expect(calendar).toHaveAttribute('aria-valuetext', 'Thu, Jun 13: 2 h 10 min, 4 sessions');
  });

  it('explains what to do when there is no data yet', async () => {
    mockApi(emptyAccount);
    renderWithProviders(<Insights />);
    expect(await screen.findByRole('link', { name: 'Start on Today' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add your first task' })).toBeInTheDocument();
  });

  it('says so and offers a retry when the numbers cannot be loaded, instead of showing zeros', async () => {
    mockApi({ ...emptyAccount, 'GET /stats/hours': { status: 400, body: { error: 'Broken' } } });
    renderWithProviders(<Insights />);
    expect(await screen.findByText('Broken')).toBeInTheDocument();
    mockApi(emptyAccount);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Insights' })).toBeInTheDocument();
  });
});
