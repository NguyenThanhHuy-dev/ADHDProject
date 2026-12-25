interface PriorityTogglesProps {
  important: boolean;
  urgent: boolean;
  onChange: (next: { important: boolean; urgent: boolean }) => void;
}

const PriorityToggles = ({ important, urgent, onChange }: PriorityTogglesProps) => (
  <fieldset className="choice">
    <legend>Priority</legend>
    <label>
      <input
        type="checkbox"
        checked={important}
        onChange={(e) => onChange({ important: e.target.checked, urgent })}
      />
      <span>Important</span>
    </label>
    <label>
      <input
        type="checkbox"
        checked={urgent}
        onChange={(e) => onChange({ important, urgent: e.target.checked })}
      />
      <span>Urgent</span>
    </label>
  </fieldset>
);

export default PriorityToggles;
