import { useEffect, useRef, useState, type FormEvent } from 'react';
import { errorText } from '../../api/client';
import { useCreateTask, useUpdateTask } from '../../api/hooks';
import Choice from '../../components/Choice';
import PriorityToggles from '../../components/PriorityToggles';
import { showToast } from '../../store/toastStore';
import { dayKey, nextDay, pointsText, QUADRANTS, toQuadrant } from '../../taskInfo';
import type { Recurrence, Task } from '../../types';

type When = 'none' | 'today' | 'tomorrow' | 'other';
const WHEN = [
  { value: 'none', text: 'No date' },
  { value: 'today', text: 'Today' },
  { value: 'tomorrow', text: 'Tomorrow' },
  { value: 'other', text: 'Another day' },
] as const;
const REPEAT = [
  { value: 'none', text: 'Never' },
  { value: 'daily', text: 'Every day' },
  { value: 'weekly', text: 'Every week' },
] as const;

interface TaskFormProps {
  /** The task to change; without one the form makes a new task. */
  task?: Task;
  onDelete: (task: Task) => void;
  onClose: () => void;
}

const TaskForm = ({ task, onDelete, onClose }: TaskFormProps) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [today] = useState(() => dayKey(new Date()));
  const [tomorrow] = useState(() => dayKey(nextDay(new Date())));
  const [dueDay, dueTime] = task?.dueDate?.split('T') ?? ['', '23:59'];

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState({
    important: task?.quadrant === 'q1' || task?.quadrant === 'q2',
    urgent: task?.quadrant === 'q1' || task?.quadrant === 'q3',
  });
  const [when, setWhen] = useState<When>(
    dueDay === ''
      ? 'none'
      : dueDay === today
        ? 'today'
        : dueDay === tomorrow
          ? 'tomorrow'
          : 'other',
  );
  const [otherDay, setOtherDay] = useState(dueDay);
  const [time, setTime] = useState(dueTime);
  const [recurrence, setRecurrence] = useState<Recurrence>(task?.recurrence ?? 'none');

  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const saving = createTask.isPending || updateTask.isPending;
  const error = createTask.error ?? updateTask.error;
  const quadrant = toQuadrant(priority.important, priority.urgent);
  const { title: place, points } = QUADRANTS[quadrant];

  useEffect(() => dialog.current?.showModal(), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    const day = { none: '', today, tomorrow, other: otherDay }[when];
    const input = {
      title: title.trim(),
      description,
      quadrant,
      recurrence,
      dueDate: day ? `${day}T${time}` : null,
    };
    try {
      if (task) await updateTask.mutateAsync({ id: task.id, ...input });
      else await createTask.mutateAsync(input);
    } catch {
      return; // The message is shown in the form, which stays open.
    }
    showToast({ message: task && task.quadrant === quadrant ? 'Saved' : `Saved in ${place}` });
    dialog.current?.close();
  };

  return (
    <dialog className="sheet" ref={dialog} onClose={onClose} aria-labelledby="task-form-title">
      <form onSubmit={submit}>
        <h2 id="task-form-title">{task ? 'Edit task' : 'New task'}</h2>
        <label className="field">
          Title
          <input
            required
            autoFocus
            maxLength={200}
            autoComplete="off"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="field">
          Notes
          <textarea
            rows={2}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <div>
          <PriorityToggles {...priority} onChange={setPriority} />
          <p className="hint" aria-live="polite">
            Goes to {place}. Pays {pointsText(points)}.
          </p>
        </div>
        <div>
          <Choice legend="Due" name="when" options={WHEN} value={when} onPick={setWhen} />
          {when !== 'none' && (
            <>
              <div className="due">
                {when === 'other' && (
                  <label className="field">
                    Day
                    <input
                      type="date"
                      required
                      value={otherDay}
                      onChange={(e) => setOtherDay(e.target.value)}
                    />
                  </label>
                )}
                <label className="field">
                  Time
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                  />
                </label>
              </div>
              <p className="hint">If it is late, you lose {pointsText(points)}.</p>
            </>
          )}
        </div>
        <div>
          <Choice
            legend="Repeat"
            name="repeat"
            options={REPEAT}
            value={recurrence}
            onPick={setRecurrence}
          />
          {recurrence !== 'none' && (
            <p className="hint">A new copy appears when you finish this task.</p>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {errorText(error)}
          </p>
        )}
        <div className="acts">
          <button className="button" type="submit" disabled={saving}>
            Save
          </button>
          <button className="link" type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          {task && (
            <button
              className="link danger"
              type="button"
              onClick={() => {
                dialog.current?.close();
                onDelete(task);
              }}
            >
              Delete task
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
};

export default TaskForm;
