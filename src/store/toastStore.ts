import { create } from 'zustand';

export interface Toast {
  message: string;
  error?: boolean;
  /** With both, the action waits: `commit` runs when the toast closes, unless the user takes it back. */
  undo?: () => void;
  commit?: () => Promise<unknown>;
}

const useToastStore = create<{ toast: Toast | null }>(() => ({ toast: null }));

/** Closes the toast and sends whatever was still waiting for a possible undo. */
export const closeToast = async () => {
  const { toast } = useToastStore.getState();
  useToastStore.setState({ toast: null });
  await toast?.commit?.();
};

export const undoToast = () => {
  const { toast } = useToastStore.getState();
  useToastStore.setState({ toast: null });
  toast?.undo?.();
};

export const showToast = (toast: Toast) => {
  void closeToast();
  useToastStore.setState({ toast });
};

export default useToastStore;
