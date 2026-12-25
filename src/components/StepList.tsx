import { useState } from 'react';
import { errorText } from '../api/client';
import {
  useAddSteps,
  useDeleteStep,
  useFeatures,
  useSuggestSteps,
  useUpdateStep,
} from '../api/hooks';
import { showToast } from '../store/toastStore';
import type { Task } from '../types';
import AddField from './AddField';
import { useUndoable } from './useUndoable';

/** A checklist for one task. Ticking steps never completes the task or pays points. */
const StepList = ({ task }: { task: Task }) => {
  const [suggestions, setSuggestions] = useState<{ title: string; keep: boolean }[]>([]);
  const { leaving, leave } = useUndoable();
  const addSteps = useAddSteps();
  const updateStep = useUpdateStep();
  const deleteStep = useDeleteStep();
  const suggest = useSuggestSteps();
  const { data: features } = useFeatures();
  const fail = (error: Error) => showToast({ message: errorText(error), error: true });
  const kept = suggestions.filter((s) => s.keep).map((s) => s.title);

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

      {features?.aiSteps && suggestions.length === 0 && (
        <button
          className="link"
          type="button"
          disabled={suggest.isPending}
          onClick={() =>
            suggest.mutate(task.id, {
              onSuccess: ({ steps }) =>
                setSuggestions(steps.map((title) => ({ title, keep: true }))),
              onError: fail,
            })
          }
        >
          {suggest.isPending ? 'Thinking of steps' : 'Suggest steps with AI'}
        </button>
      )}
      {suggestions.length > 0 && (
        <div className="suggestions" role="group" aria-label="Suggested steps">
          <p>Untick what you do not want. Nothing is saved until you add it.</p>
          <ul className="steps">
            {suggestions.map(({ title, keep }) => (
              <li key={title}>
                <label>
                  <input
                    type="checkbox"
                    checked={keep}
                    onChange={() =>
                      setSuggestions((all) =>
                        all.map((s) => (s.title === title ? { title, keep: !keep } : s)),
                      )
                    }
                  />
                  <span>{title}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="acts">
            {kept.length > 0 && (
              <button
                className="button"
                type="button"
                disabled={addSteps.isPending}
                onClick={() =>
                  addSteps.mutate(
                    { taskId: task.id, titles: kept },
                    { onSuccess: () => setSuggestions([]), onError: fail },
                  )
                }
              >
                Add {kept.length} step{kept.length === 1 ? '' : 's'}
              </button>
            )}
            <button className="link" type="button" onClick={() => setSuggestions([])}>
              Discard
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default StepList;
