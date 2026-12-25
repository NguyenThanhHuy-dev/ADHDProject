import { Link } from 'react-router-dom';
import {
  useHeatmap,
  useHours,
  useOverview,
  useSessions,
  useTasks,
  useWeekly,
} from '../../api/hooks';
import Facts from '../../components/Facts';
import Waiting from '../../components/Waiting';
import { duration } from '../../duration';
import { dayKey, QUADRANTS } from '../../taskInfo';
import Bars from './Bars';
import { intensityLevel, toWeekColumns } from './heatmap';
import Reader from './Reader';

const DAILY_GOAL = 60;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const localDay = (day: string) => new Date(`${day}T00:00:00`);
const dateText = (day: string, options: Intl.DateTimeFormatOptions = {}) =>
  localDay(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...options });
const hourText = (hour: number, options: Intl.DateTimeFormatOptions) =>
  new Date(2000, 0, 1, hour).toLocaleTimeString([], options);
const fullHour = (hour: number) => hourText(hour, { hour: '2-digit', minute: '2-digit' });

const Insights = () => {
  const overviewQuery = useOverview();
  const heatmapQuery = useHeatmap(26);
  const hoursQuery = useHours();
  const weeklyQuery = useWeekly(8);
  const tasksQuery = useTasks();
  const sessionsQuery = useSessions();

  if (
    !overviewQuery.data ||
    !heatmapQuery.data ||
    !hoursQuery.data ||
    !weeklyQuery.data ||
    !tasksQuery.data ||
    !sessionsQuery.data
  )
    return (
      <Waiting
        what="your insights"
        queries={[overviewQuery, heatmapQuery, hoursQuery, weeklyQuery, tasksQuery, sessionsQuery]}
      />
    );

  const { focus, tasks: taskTotals } = overviewQuery.data;
  const { days } = heatmapQuery.data;
  const { hours, bestHour } = hoursQuery.data;
  const { weeks } = weeklyQuery.data;
  const tasks = tasksQuery.data;

  // One entry per day, empty days included, so a day off shows as zero.
  const lastDays = days.slice(-7);
  const finishedOn = lastDays.map(
    ({ date }) =>
      tasks.filter((t) => t.completed && dayKey(new Date(t.completedAt ?? t.createdAt)) === date)
        .length,
  );
  const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
  const weekday = (day: string) =>
    localDay(day).toLocaleDateString(undefined, { weekday: 'short' });

  return (
    <div className="insights">
      <h1>Insights</h1>

      {focus.totalSessions === 0 ? (
        <section className="best">
          <div>
            <h2>Your best hour shows up here</h2>
            <p>Finish a focus session, and this page starts to show when you work best.</p>
            <Link className="button" to="/">
              Start on Today
            </Link>
          </div>
        </section>
      ) : (
        <>
          {bestHour !== null && (
            <section className="best">
              <div>
                <h2>You focus best around {fullHour(bestHour)}</h2>
                <p>Plan your hardest task for that hour.</p>
              </div>
              <div>
                <Reader
                  label="Focus by hour of the day, last 90 days"
                  items={hours.map((h) => `${fullHour(h.hour)}: ${duration(h.minutes)}`)}
                  start={hours.findIndex((h) => h.hour === bestHour)}
                >
                  {(at) => (
                    <Bars
                      bars={hours.map((h, i) => ({
                        label: h.hour % 6 === 0 ? hourText(h.hour, { hour: 'numeric' }) : '',
                        value: h.minutes,
                        strong: i === at,
                      }))}
                    />
                  )}
                </Reader>
              </div>
            </section>
          )}

          <section>
            <h2>Last 7 days</h2>
            <div className="pair">
              <div>
                <h3>{duration(sum(lastDays.map((d) => d.minutes)))} of focus</h3>
                <p className="hint">Minutes each day. Solid means {DAILY_GOAL} or more.</p>
                <Bars
                  numbers
                  bars={lastDays.map((d) => ({
                    label: weekday(d.date),
                    value: d.minutes,
                    strong: d.minutes >= DAILY_GOAL,
                  }))}
                />
              </div>
              <div>
                <h3>{plural(sum(finishedOn), 'task')} finished</h3>
                <p className="hint">Tasks each day.</p>
                <Bars
                  numbers
                  bars={lastDays.map((d, i) => ({
                    label: weekday(d.date),
                    value: finishedOn[i],
                    strong: true,
                  }))}
                />
              </div>
            </div>
          </section>

          <section>
            <h2>Focus calendar</h2>
            <p className="hint">
              Last 26 weeks. The two strongest shades reached the {DAILY_GOAL} minute goal.
            </p>
            <Reader
              label="Focus by day, last 26 weeks"
              items={days.map(
                (d) =>
                  `${dateText(d.date, { weekday: 'short' })}: ${duration(d.minutes)}, ${plural(d.sessions, 'session')}`,
              )}
              start={days.length - 1}
              across={7}
            >
              {(at) => (
                <div className="calendar">
                  {toWeekColumns(days).map((column, c) => {
                    const monthStart = column.find((cell) => cell?.date.endsWith('-01'));
                    return (
                      <div key={c}>
                        <span>
                          {monthStart &&
                            localDay(monthStart.date).toLocaleDateString(undefined, {
                              month: 'short',
                            })}
                        </span>
                        {column.map((cell, r) =>
                          cell ? (
                            <i
                              key={r}
                              data-at={cell.index}
                              data-level={intensityLevel(cell.minutes)}
                              className={cell.index === at ? 'at' : undefined}
                            />
                          ) : (
                            <i key={r} />
                          ),
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Reader>
            <Facts
              facts={[
                {
                  name: 'Total focus',
                  value: duration(focus.totalMinutes),
                  hint: plural(focus.totalSessions, 'session'),
                },
                {
                  name: 'Active days',
                  value: focus.activeDays,
                  hint: `${focus.avgMinutesPerActiveDay} min on average`,
                },
                { name: 'Longest streak', value: plural(focus.longestStreakDays, 'day') },
                ...(focus.bestDay
                  ? [
                      {
                        name: 'Best day',
                        value: duration(focus.bestDay.minutes),
                        hint: dateText(focus.bestDay.day),
                      },
                    ]
                  : []),
              ]}
            />
          </section>

          <section>
            <h2>Last {weeks.length} weeks</h2>
            <div className="pair">
              <div>
                <h3>Hours of focus</h3>
                <Bars
                  numbers
                  bars={weeks.map((w) => ({
                    label: dateText(w.weekStart),
                    value: Math.round(w.minutes / 6) / 10,
                    strong: true,
                  }))}
                />
              </div>
              <div>
                <h3>Tasks finished</h3>
                <Bars
                  numbers
                  bars={weeks.map((w) => ({
                    label: dateText(w.weekStart),
                    value: w.tasksCompleted,
                    strong: true,
                  }))}
                />
              </div>
            </div>
          </section>
        </>
      )}

      <section className="pair">
        <div>
          <h2>Tasks by priority</h2>
          {taskTotals.byQuadrant.length > 0 ? (
            <>
              <p className="hint">{taskTotals.completionRate}% of all tasks are finished.</p>
              <ul className="shares">
                {taskTotals.byQuadrant.map(({ quadrant, done, open }) => (
                  <li key={quadrant}>
                    <span id={`share-${quadrant}`}>{QUADRANTS[quadrant].title}</span>
                    <span>
                      {done} of {done + open}
                    </span>
                    <progress
                      aria-labelledby={`share-${quadrant}`}
                      max={done + open}
                      value={done}
                    />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>
              No tasks yet. <Link to="/tasks">Add your first task</Link>
            </p>
          )}
        </div>
        {sessionsQuery.data.length > 0 && (
          <div>
            <h2>Recent sessions</h2>
            <ul className="shares">
              {/* The server sends the newest first. */}
              {sessionsQuery.data.slice(0, 5).map((session) => (
                <li key={session.id}>
                  <span>
                    {tasks.find((t) => t.id === session.taskId)?.title ?? 'Focus session'}
                    <br />
                    <span className="hint">
                      {new Date(session.startTime).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </span>
                  <span>{duration(session.duration)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};

export default Insights;
