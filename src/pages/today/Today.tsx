import { useRef, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { errorText } from '../../api/client';
import {
  useCancelSession,
  useCreateTask,
  useHeatmap,
  useMe,
  useStartSession,
  useStreak,
  useTasks,
} from '../../api/hooks';
import AddField from '../../components/AddField';
import Choice from '../../components/Choice';
import LoadError from '../../components/LoadError';
import StepList from '../../components/StepList';
import { useTaskActions } from '../../components/useUndoable';
import useSendFinished from '../../components/useSendFinished';
import useSoundStore from '../../store/soundStore';
import useTimerStore, { useTimeLeft } from '../../store/timerStore';
import { closeToast, showToast } from '../../store/toastStore';
import type { Task } from '../../types';
import { byUrgency, dueText } from '../../taskInfo';

const inMinutes = (minutes: number[]) => minutes.map((m) => ({ value: m, text: String(m) }));
const WORK_MINUTES = inMinutes([15, 25, 45, 60, 90, 120]);
const BREAK_MINUTES = inMinutes([5, 10, 15]);
const DAILY_GOAL = 60;
const NEXT_SHOWN = 4;

/** Fixed-width digits, so the time does not jiggle every second. */
const Clock = ({ seconds }: { seconds: number }) => {
  const text = [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  return (
    <p className={text.length > 5 ? 'time long' : 'time'} role="timer" aria-label={text}>
      {[...text].map((c, i) => (
        <i key={i} className={c === ':' ? 'colon' : undefined} aria-hidden="true">
          {c}
        </i>
      ))}
    </p>
  );
};

const DayCard = () => {
  const { data: heatmap } = useHeatmap(1);
  const { data: streak } = useStreak();
  if (!heatmap || !streak) return null;
  const minutes = heatmap.days.at(-1)?.minutes ?? 0;
  const left = Math.max(0, DAILY_GOAL - minutes);
  const days = streak.currentStreak;
  const bonus = streak.nextBonus ? ` and earns ${streak.nextBonus} points` : '';

  return (
    <section className="day">
      <h2>
        {minutes} of {DAILY_GOAL} minutes today
      </h2>
      <progress aria-label="Focus today" max={DAILY_GOAL} value={minutes} />
      <p>
        {streak.goalReachedToday
          ? `Goal reached. Your streak is ${days} day${days === 1 ? '' : 's'}.`
          : days > 0
            ? `${left} more keeps your ${days} day streak${bonus}.`
            : `${left} more starts a streak.`}
      </p>
      <details>
        <summary>How points and streaks work</summary>
        <p>
          A full session pays 10 points. A finished task pays 15, 10, 5 or 1, depending on how
          important and urgent it is.
        </p>
        <p>
          Focus {DAILY_GOAL} minutes a day to keep your streak. From the second day in a row each
          day pays a bonus: 20 points, then 30, and so on. A missed day starts it over.
        </p>
      </details>
    </section>
  );
};

const Today = () => {
  const timer = useTimerStore();
  const secondsLeft = useTimeLeft();
  const running = timer.endAt !== null;
  const { isWorkMode } = timer;
  const inSession = isWorkMode && (running || timer.sessionId !== null);

  const { data: user } = useMe();
  const tasksQuery = useTasks();
  const { leaving, finishTask } = useTaskActions();
  const now = new Date(tasksQuery.dataUpdatedAt);
  const open = byUrgency(
    (tasksQuery.data ?? []).filter((t) => !t.completed && !leaving.includes(t.id)),
    now,
  );
  // The picked task, or else the one that matters most, so Start works right away.
  const task: Task | undefined = open.find((t) => t.id === timer.selectedTask) ?? open[0];
  const others = open.filter((t) => t !== task);

  const startSession = useStartSession();
  const cancelSession = useCancelSession();
  const sendFinished = useSendFinished();
  const createTask = useCreateTask();
  const playSound = useSoundStore((state) => state.playSound);
  const mainButton = useRef<HTMLButtonElement>(null);

  // The promise (not a mutate callback) also settles after the user has moved to another page.
  const startOnServer = async (taskId: string) => {
    const { run, workTime } = useTimerStore.getState();
    const isCurrent = () => useTimerStore.getState().run === run;
    try {
      // Starting abandons any session that is still open on the server, so settle those first.
      await closeToast();
      await sendFinished();
      const { id } = await startSession.mutateAsync({ taskId, plannedMinutes: workTime });
      if (isCurrent()) useTimerStore.setState({ sessionId: id });
      else cancelSession.mutate(id);
    } catch (error) {
      if (!isCurrent()) return;
      timer.reset();
      showToast({ message: errorText(error), error: true });
    }
  };

  const start = (taskId: string) => {
    playSound('start');
    useTimerStore.setState({ selectedTask: taskId });
    timer.begin(user?.id ?? null);
    if (!timer.sessionId) void startOnServer(taskId);
  };

  const pause = () => {
    playSound('notification');
    timer.pause();
  };

  const pick = (next: Task) => {
    timer.pickTask(next);
    // The next thing to press; on a phone this also scrolls back up to the timer.
    mainButton.current?.focus();
  };

  const endSession = () => {
    const { sessionId, endAt, remaining, total } = useTimerStore.getState();
    playSound('notification');
    timer.reset();
    mainButton.current?.focus();
    if (!sessionId) return;
    showToast({
      message: 'Session ended',
      undo: () => useTimerStore.setState({ sessionId, endAt, remaining, total }),
      commit: () => cancelSession.mutateAsync(sessionId).catch(() => {}),
    });
  };

  // Same defaults as an untouched form on the Tasks page; it can be sorted there later.
  const addTask = (title: string) =>
    createTask.mutateAsync({
      title,
      description: '',
      quadrant: 'q4',
      dueDate: null,
      recurrence: 'none',
    });

  if (tasksQuery.isPending) return <p role="status">Loading</p>;
  if (tasksQuery.isError)
    return <LoadError what="your tasks" error={tasksQuery.error} retry={tasksQuery.refetch} />;

  const finishAt =
    timer.endAt &&
    new Date(timer.endAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  let title = task?.title ?? 'What do you want to work on?';
  let line = '';
  let lengths: Omit<ComponentProps<typeof Choice<number>>, 'name'> | null = null;
  let main: { text: string; act: () => void };
  let more: ReactNode = null;
  if (!isWorkMode) {
    title = 'Take a break';
    line = [finishAt && `Until ${finishAt}`, task?.title].filter(Boolean).join(', then ');
    lengths = {
      legend: 'Break, in minutes',
      options: BREAK_MINUTES,
      value: timer.breakTime,
      onPick: timer.setBreakTime,
    };
    main = { text: 'Skip break', act: timer.finish };
  } else if (inSession) {
    line = finishAt ? `Done at ${finishAt}, then a ${timer.breakTime} minute break` : 'Paused';
    main = running
      ? { text: 'Pause', act: pause }
      : { text: 'Resume', act: () => start(task?.id ?? timer.selectedTask) };
    more = (
      <button className="alt" type="button" onClick={endSession}>
        End session
      </button>
    );
  } else {
    lengths = {
      legend: 'Session, in minutes',
      options: WORK_MINUTES,
      value: timer.workTime,
      onPick: timer.setWorkTime,
    };
    main = { text: 'Start', act: () => task && start(task.id) };
  }

  const idle = isWorkMode && !inSession;
  // One tree for every state, so the main button keeps the keyboard focus when its text changes.
  const controls = (real: boolean) =>
    idle && !task ? (
      <AddField
        label="Type a task and press Enter"
        maxLength={200}
        onAdd={async (text) => {
          const { id } = await addTask(text);
          useTimerStore.setState({ selectedTask: id });
          requestAnimationFrame(() => mainButton.current?.focus());
        }}
      />
    ) : (
      <>
        {lengths && <Choice {...lengths} name={real ? 'length' : 'length-copy'} />}
        <div className="acts">
          <button
            className="go"
            type="button"
            ref={real ? mainButton : undefined}
            onClick={main.act}
          >
            {main.text}
          </button>
          {isWorkMode && task && (
            <button className="alt" type="button" onClick={() => finishTask(task)}>
              Finish task
            </button>
          )}
          {more}
        </div>
      </>
    );

  const face = (real: boolean) => (
    <>
      <div className="now">
        {real ? <h1>{title}</h1> : <p className="h1">{title}</p>}
        <Clock seconds={secondsLeft} />
        {line && <p className="until">{line}</p>}
      </div>
      <div className="controls">{controls(real)}</div>
    </>
  );
  const gone = (1 - secondsLeft / timer.total) * 100;

  return (
    <div className="today">
      {/* Two identical faces: the dark one lies on top and is cut away from above as time passes.
          Its controls are invisible and only take up the same room. */}
      <section
        className={isWorkMode ? 'stage' : 'stage rest'}
        aria-label={isWorkMode ? 'Focus session' : 'Break'}
        style={{ '--gone': `${gone}%` } as CSSProperties}
      >
        {face(true)}
        <div className="full" aria-hidden="true">
          {face(false)}
        </div>
      </section>

      <div className="side">
        {task && (
          <section>
            <h2>Steps</h2>
            <StepList key={task.id} task={task} />
          </section>
        )}

        {!(idle && !task) && (
          <section>
            {others.length > 0 && <h2>{idle ? 'Or pick another' : 'After this'}</h2>}
            <ul className="next">
              {others.slice(0, NEXT_SHOWN).map((other) => (
                <li key={other.id}>
                  <button type="button" onClick={() => pick(other)}>
                    <b>{other.title}</b>
                    <span>{dueText(other, now)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {others.length > NEXT_SHOWN && (
              <Link className="link" to="/tasks">
                See all {open.length} tasks
              </Link>
            )}
            <AddField
              label="Add a task for later"
              maxLength={200}
              onAdd={async (text) => {
                await addTask(text);
                showToast({ message: 'Saved to Tasks' });
              }}
            />
          </section>
        )}
        <DayCard />
      </div>
    </div>
  );
};

export default Today;
