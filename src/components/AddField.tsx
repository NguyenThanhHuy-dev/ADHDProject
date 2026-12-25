import { useState, type FormEvent, type ReactNode } from 'react';
import { errorText } from '../api/client';
import { showToast } from '../store/toastStore';

interface AddFieldProps {
  label: string;
  maxLength: number;
  onAdd: (title: string) => Promise<unknown>;
  /** Extra controls between the field and the button. */
  children?: ReactNode;
}

/** One field and Enter. Keeps the text when saving fails. */
const AddField = ({ label, maxLength, onAdd, children }: AddFieldProps) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const title = text.trim();
    if (!title || busy) return;
    setBusy(true);
    try {
      await onAdd(title);
      setText('');
    } catch (error) {
      showToast({ message: errorText(error), error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="add" onSubmit={submit}>
      <label className="field">
        {label}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={maxLength}
          enterKeyHint="done"
          autoComplete="off"
        />
      </label>
      {children}
      <button className="link" type="submit">
        Add
      </button>
    </form>
  );
};

export default AddField;
