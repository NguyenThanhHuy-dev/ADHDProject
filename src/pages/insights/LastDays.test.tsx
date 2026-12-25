import { screen } from '@testing-library/react';
import LastDays from './LastDays';
import { emptyAccount, mockApi, renderWithProviders } from '../../test/mockApi';

it('adds up the last seven calendar days, days without focus included', async () => {
  const minutes = [60, 0, 0, 30, 0, 0, 15];
  mockApi({
    ...emptyAccount,
    'GET /stats/heatmap': {
      body: {
        timeZone: 'UTC',
        from: '2030-01-01',
        to: '2030-01-07',
        days: minutes.map((m, i) => ({ date: `2030-01-0${i + 1}`, minutes: m, sessions: 1 })),
      },
    },
  });
  renderWithProviders(<LastDays />);
  expect(await screen.findByText('Focus in the last 7 days: 1.8h')).toBeInTheDocument();
});
