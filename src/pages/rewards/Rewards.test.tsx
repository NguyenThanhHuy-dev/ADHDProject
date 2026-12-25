import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Rewards from './Rewards';
import { emptyAccount, mockApi, renderWithProviders } from '../../test/mockApi';

const cup = { id: 3, name: 'Cup', description: 'A cup', rarity: 'rare', image: 'C' };
const crown = { id: 7, name: 'Crown', description: 'A crown', rarity: 'legendary', image: 'K' };

const routes = (balance: number) => ({
  ...emptyAccount,
  'GET /points': { body: { balance, history: [] } },
  'GET /rewards/catalog': { body: { cost: 30, rewards: [cup, crown] } },
  'GET /rewards/inventory': {
    body: ['i1', 'i2'].map((id) => ({ ...cup, id, rewardId: 3, obtainedAt: '2030-01-01' })),
  },
});

describe('Rewards', () => {
  it('shows what is found and what is still missing', async () => {
    mockApi(routes(30));
    renderWithProviders(<Rewards />);
    expect(await screen.findByText('1 of 2 found')).toBeInTheDocument();
    expect(screen.getByText('You have 2')).toBeInTheDocument();
    expect(screen.getByText('Not found yet')).toBeInTheDocument();
  });

  it('spends points only once on a double click, and shows the reward', async () => {
    const api = mockApi({
      ...routes(90),
      'POST /rewards/gacha': { body: { reward: crown, inventoryId: 'i3', balance: 60 } },
    });
    renderWithProviders(<Rewards />);
    await userEvent.setup().dblClick(await screen.findByRole('button', { name: /Try your luck/ }));
    expect(await screen.findByText('You got Crown')).toBeInTheDocument();
    await waitFor(() => expect(api.count('POST', '/rewards/gacha')).toBe(1));
  });

  it('points to Today instead of a dead button when points are short', async () => {
    mockApi(routes(12));
    renderWithProviders(<Rewards />);
    expect(await screen.findByText('18 more for your next try.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Earn points on Today' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('button', { name: /Try your luck/ })).not.toBeInTheDocument();
  });
});
