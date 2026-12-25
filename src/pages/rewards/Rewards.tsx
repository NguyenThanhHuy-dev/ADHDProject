import { Link } from 'react-router-dom';
import { errorText } from '../../api/client';
import { useCatalog, useGacha, useInventory, usePoints } from '../../api/hooks';
import LoadError from '../../components/LoadError';
import useSoundStore from '../../store/soundStore';
import { showToast } from '../../store/toastStore';
import { pointsText } from '../../taskInfo';
import type { Rarity } from '../../types';

// Same chances as the server, which does the rolling.
const RARITIES: { id: Rarity; name: string; chance: string }[] = [
  { id: 'common', name: 'Common', chance: '60%' },
  { id: 'rare', name: 'Rare', chance: '30%' },
  { id: 'epic', name: 'Epic', chance: '8%' },
  { id: 'legendary', name: 'Legendary', chance: '2%' },
];

const Rewards = () => {
  const pointsQuery = usePoints();
  const catalogQuery = useCatalog();
  const inventoryQuery = useInventory();
  const gacha = useGacha();
  const playSound = useSoundStore((state) => state.playSound);

  const queries = [pointsQuery, catalogQuery, inventoryQuery];
  const failed = queries.find((q) => q.isError);
  if (failed)
    return (
      <LoadError
        what="your rewards"
        error={failed.error!}
        retry={() => queries.forEach((q) => q.isError && q.refetch())}
      />
    );
  if (!pointsQuery.data || !catalogQuery.data || !inventoryQuery.data)
    return <p role="status">Loading</p>;

  const points = pointsQuery.data.balance;
  const { cost, rewards } = catalogQuery.data;
  const owned = (id: number) => inventoryQuery.data.filter((item) => item.id === id).length;
  const found = rewards.filter((r) => owned(r.id) > 0).length;
  const won = gacha.data?.reward;

  // The server rolls the reward and charges the points; the client only shows the result.
  const roll = () =>
    gacha.mutate(undefined, {
      onSuccess: () => playSound('reward'),
      onError: (error) => showToast({ message: errorText(error), error: true }),
    });

  return (
    <div className="rewards">
      <h1>Rewards</h1>
      <section className="luck" aria-label="Try your luck">
        <div className="balance">
          <p className="big">{pointsText(points)}</p>
          <progress
            aria-label="Points for the next try"
            max={cost}
            value={Math.min(points, cost)}
          />
          <p>
            {points >= cost
              ? `Enough for ${Math.floor(points / cost)} ${points < 2 * cost ? 'try' : 'tries'}.`
              : `${cost - points} more for your next try.`}
          </p>
          {points >= cost ? (
            <button
              className="go"
              type="button"
              disabled={gacha.isPending}
              // Points cannot be given back, so the second half of a double click must not spend more.
              onClick={(e) => e.detail < 2 && roll()}
            >
              Try your luck for {cost} points
            </button>
          ) : (
            <Link className="go" to="/">
              Earn points on Today
            </Link>
          )}
        </div>
        <div className="won" role="status">
          {won && (
            <>
              <span className="picture" aria-hidden="true">
                {won.image}
              </span>
              <p className="name">You got {won.name}</p>
              <p>
                {RARITIES.find((r) => r.id === won.rarity)?.name}. {won.description}.
              </p>
            </>
          )}
        </div>
      </section>

      <section>
        <h2>Your collection</h2>
        <p className="hint">
          {found} of {rewards.length} found
        </p>
        <div className="collection">
          {RARITIES.map(({ id, name, chance }) => (
            <div key={id}>
              <h3>{name}</h3>
              <p className="hint">{chance} chance</p>
              <ul>
                {rewards
                  .filter((r) => r.rarity === id)
                  .map((r) => {
                    const count = owned(r.id);
                    return (
                      <li key={r.id} className={count ? undefined : 'missing'}>
                        <span className="picture" aria-hidden="true">
                          {r.image}
                        </span>
                        <span>
                          <b>{r.name}</b>
                          <br />
                          {count === 0
                            ? 'Not found yet'
                            : count === 1
                              ? 'Yours'
                              : `You have ${count}`}
                        </span>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Rewards;
