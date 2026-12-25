import { Link } from 'react-router-dom';
import { useInventory, useMe, useOverview, usePoints } from '../../api/hooks';
import Facts from '../../components/Facts';
import Waiting from '../../components/Waiting';
import { duration } from '../../duration';
import { RARITIES } from '../rewards/rarities';

const Profile = () => {
  const { data: user } = useMe();
  const overviewQuery = useOverview();
  const pointsQuery = usePoints();
  const inventoryQuery = useInventory();

  if (!user || !overviewQuery.data || !pointsQuery.data || !inventoryQuery.data)
    return <Waiting what="your profile" queries={[overviewQuery, pointsQuery, inventoryQuery]} />;

  const { focus, tasks } = overviewQuery.data;
  const inventory = inventoryQuery.data;

  return (
    <div className="profile">
      <h1>Profile</h1>
      <section className="who">
        <h2>{user.displayName}</h2>
        <p>{user.email}</p>
        <p>Your days start and end in the {user.timezone.replaceAll('_', ' ')} time zone.</p>
      </section>

      <section>
        <h2>So far</h2>
        <Facts
          facts={[
            {
              name: 'Focus',
              value: duration(focus.totalMinutes),
              hint: `${focus.totalSessions} session${focus.totalSessions === 1 ? '' : 's'}`,
            },
            {
              name: 'Tasks finished',
              value: `${tasks.done} of ${tasks.done + tasks.open}`,
              hint: `${tasks.completionRate}%`,
            },
            { name: 'Points to spend', value: pointsQuery.data.balance },
          ]}
        />
        <Link className="link" to="/insights">
          See when you focus best
        </Link>
      </section>

      <section>
        <h2>Rewards won</h2>
        <Facts
          facts={RARITIES.map(({ id, name }) => ({
            name,
            value: inventory.filter((item) => item.rarity === id).length,
          }))}
        />
        <Link className="link" to="/rewards">
          Open your collection
        </Link>
      </section>
    </div>
  );
};

export default Profile;
