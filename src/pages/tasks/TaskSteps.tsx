import { useState } from 'react';
import StepList from '../../components/StepList';
import type { Task } from '../../types';

/** The checklist of a task in the matrix: folded away until asked for. */
const TaskSteps = ({ task }: { task: Task }) => {
  const [open, setOpen] = useState(false);
  const done = task.steps.filter((s) => s.done).length;
  return (
    <>
      <button
        className="fold"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {task.steps.length ? `Steps ${done}/${task.steps.length}` : 'Add steps'}
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 10l5 5 5-5" />
        </svg>
      </button>
      {open && <StepList task={task} />}
    </>
  );
};

export default TaskSteps;
