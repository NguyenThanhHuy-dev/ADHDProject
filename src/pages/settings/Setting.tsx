import { useId } from 'react';

interface SettingProps {
  name: string;
  hint?: string;
  on: boolean;
  /** While a change is on its way. */
  busy?: boolean;
  onChange: (on: boolean) => void;
}

/** A switch. The whole row can be pressed. */
const Setting = ({ name, hint, on, busy, onChange }: SettingProps) => {
  const id = useId();
  return (
    <label className="setting">
      <span>
        <b id={id}>{name}</b>
        {hint && (
          <span className="hint" id={`${id}hint`}>
            {hint}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-labelledby={id}
        aria-describedby={hint && `${id}hint`}
        checked={on}
        disabled={busy}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
};

export default Setting;
