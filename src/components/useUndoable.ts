import { useState } from 'react';
import { errorText } from '../api/client';
import { useCompleteTask, useDeleteTask } from '../api/hooks';
import useSoundStore from '../store/soundStore';
import { showToast } from '../store/toastStore';
import { pointsText, QUADRANTS } from '../taskInfo';
import type { Task } from '../types';

/** Hides an item at once, but tells the server only when the chance to undo is over. */
export const useUndoable = () => {
  const [leaving, setLeaving] = useState<string[]>([]);

  const leave = (id: string, message: string, send: () => Promise<unknown>) => {
    const comeBack = () => setLeaving((ids) => ids.filter((other) => other !== id));
    setLeaving((ids) => [...ids, id]);
    showToast({
      message,
      undo: comeBack,
      commit: () =>
        send()
          .catch((error) => showToast({ message: errorText(error), error: true }))
          .finally(comeBack),
    });
  };

  return { leaving, leave };
};

export const useTaskActions = () => {
  const { leaving, leave } = useUndoable();
  const completeTask = useCompleteTask();
  const deleteTask = useDeleteTask();
  const playSound = useSoundStore((state) => state.playSound);

  return {
    /** Ids to leave out of any list. */
    leaving,
    finishTask: ({ id, quadrant }: Task) => {
      playSound('complete');
      leave(id, `Task finished: +${pointsText(QUADRANTS[quadrant].points)}`, () =>
        completeTask.mutateAsync(id),
      );
    },
    removeTask: ({ id }: Task) => leave(id, 'Task deleted', () => deleteTask.mutateAsync(id)),
  };
};
