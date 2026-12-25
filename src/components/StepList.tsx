import { errorText } from '../api/client';
import { useAddSteps, useDeleteStep, useUpdateStep } from '../api/hooks';
import { showToast } from '../store/toastStore';
import type { Task } from '../types';
import AddField from './AddField';
import { useUndoable } from './useUndoable';

/** A checklist for one task. Ticking steps never completes the task or pays points. */
const StepList = ({ task }: { task: Task }) => {
  const { leaving, leave } = useUndoable();
  const addSteps = useAddSteps();
  const updateStep = useUpdateStep();
  const deleteStep = useDeleteStep();
  const fail = (error: Error) => showToast({ message: errorText(error), error: true });

  return (
    <>
      <ul className="steps">
        {task.steps
          .filter((step) => !leaving.includes(step.id))
          .map((step) => (
            <li key={step.id}>
              <label>
                <input
                  type="checkbox"
                  checked={step.done}
                  onChange={(e) =>
                    updateStep.mutate(
                      { taskId: task.id, stepId: step.id, done: e.target.checked },
                      { onError: fail },
                    )
                  }
                />
                <span>{step.title}</span>
              </label>
              <button
                className="remove"
                type="button"
                aria-label={`Remove step ${step.title}`}
                onClick={() =>
                  leave(step.id, 'Step removed', () =>
                    deleteStep.mutateAsync({ taskId: task.id, stepId: step.id }),
                  )
                }
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 7l10 10M17 7L7 17" />
                </svg>
              </button>
            </li>
          ))}
      </ul>
      <AddField
        label="Add a small step"
        maxLength={120}
        onAdd={(title) => addSteps.mutateAsync({ taskId: task.id, titles: [title] })}
      />
    </>
  );
};

export default StepList;
