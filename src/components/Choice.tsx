interface ChoiceProps<T extends string | number> {
  legend: string;
  name: string;
  options: readonly { value: T; text: string }[];
  value: T;
  onPick: (value: T) => void;
}

/** One of a few options, all in sight: one click instead of opening a menu. */
const Choice = <T extends string | number>({
  legend,
  name,
  options,
  value,
  onPick,
}: ChoiceProps<T>) => (
  <fieldset className="choice">
    <legend>{legend}</legend>
    {options.map((option) => (
      <label key={option.value}>
        <input
          type="radio"
          name={name}
          checked={option.value === value}
          onChange={() => onPick(option.value)}
        />
        <span>{option.text}</span>
      </label>
    ))}
  </fieldset>
);

export default Choice;
