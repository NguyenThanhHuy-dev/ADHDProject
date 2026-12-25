import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCreateTask, useTasks } from '../../api/hooks';
import AddField from '../../components/AddField';
import LoadError from '../../components/LoadError';
import PriorityToggles from '../../components/PriorityToggles';
import { useTaskActions } from '../../components/useUndoable';
import useTimerStore from '../../store/timerStore';
import { showToast } from '../../store/toastStore';
import {
  byUrgency,
  dueText,
  isLate,
  QUADRANT_IDS,
  QUADRANTS,
  pointsText,
  toQuadrant,
} from '../../taskInfo';
import type { Task } from '../../types';
import TaskForm from './TaskForm';
import TaskSteps from './TaskSteps';

const TaskList = () => {
  const tasksQuery = useTasks();
  const { leaving, finishTask, removeTask } = useTaskActions();
  const createTask = useCreateTask();
  const navigate = useNavigate();
  const pickTask = useTimerStore((s) => s.pickTask);
  const [priority, setPriority] = useState({ important: false, urgent: false });
  const [form, setForm] = useState<{ task?: Task } | null>(null);

  if (tasksQuery.isPending) return <p role="status">Loading</p>;
  if (tasksQuery.isError)
    return <LoadError what="your tasks" error={tasksQuery.error} retry={tasksQuery.refetch} />;

  const now = new Date(tasksQuery.dataUpdatedAt);
  const open = byUrgency(
    tasksQuery.data.filter((t) => !t.completed && !leaving.includes(t.id)),
    now,
  );

  const quickAdd = async (title: string) => {
    const quadrant = toQuadrant(priority.important, priority.urgent);
    await createTask.mutateAsync({
      title,
      description: '',
      quadrant,
      dueDate: null,
      recurrence: 'none',
    });
    setPriority({ important: false, urgent: false });
    showToast({ message: `Added to ${QUADRANTS[quadrant].title}` });
  };

  const row = (task: Task) => (
    <li key={task.id} className="task">
      <button
        className="finish"
        type="button"
        aria-label={`Finish ${task.title}`}
        onClick={(e) => {
          // The row is about to go: keep the keyboard in the same part of the page.
          e.currentTarget.closest('section')?.focus();
          finishTask(task);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 12.5l4 4 8-9" />
        </svg>
      </button>
      <div className="what">
        <h3>{task.title}</h3>
        {task.description && <p>{task.description}</p>}
        <p className={isLate(task, now) ? 'error' : undefined}>{dueText(task, now)}</p>
      </div>
      <div className="more">
        <button
          className="link"
          type="button"
          aria-label={`Focus on ${task.title}`}
          onClick={() => {
            pickTask(task);
            navigate('/');
          }}
        >
          Focus
        </button>
        <button
          className="link"
          type="button"
          aria-label={`Edit ${task.title}`}
          onClick={() => setForm({ task })}
        >
          Edit
        </button>
      </div>
      <div className="checklist">
        <TaskSteps task={task} />
      </div>
    </li>
  );

  return (
    <div className="tasks">
      <h1>Tasks</h1>
      <AddField label="Add a task" maxLength={200} onAdd={quickAdd}>
        <PriorityToggles {...priority} onChange={setPriority} />
      </AddField>
      <button className="link" type="button" onClick={() => setForm({})}>
        Add with a due date or notes
      </button>

      <div className="matrix">
        {QUADRANT_IDS.map((id) => {
          const { title, advice, points } = QUADRANTS[id];
          const tasks = open.filter((t) => t.quadrant === id);
          return (
            <section key={id} className={id} aria-labelledby={id} tabIndex={-1}>
              <h2 id={id}>{title}</h2>
              <p className="hint">
                {advice}. {pointsText(points)} each.
              </p>
              {tasks.length > 0 ? (
                <ul>{tasks.map(row)}</ul>
              ) : (
                <p className="empty">Nothing here.</p>
              )}
            </section>
          );
        })}
      </div>

      <details>
        <summary>How priorities and points work</summary>
        <p>
          Important tasks matter for your long-term goals. Urgent tasks need attention soon. The two
          together decide where a task goes and how many points it pays.
        </p>
        <p>
          A due date is a promise: if a task is late, you lose as many points as it pays. A task
          without a date never costs points.
        </p>
      </details>

      {form && <TaskForm task={form.task} onDelete={removeTask} onClose={() => setForm(null)} />}
    </div>
  );
};

export default TaskList;
