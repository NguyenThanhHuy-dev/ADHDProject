export interface Bar {
  /** Under the bar. */
  label: string;
  value: number;
  /** Draws the bar in the full color. */
  strong?: boolean;
}

interface BarsProps {
  bars: Bar[];
  /** Writes every value above its bar. For a few bars only. */
  numbers?: boolean;
}

const Bars = ({ bars, numbers }: BarsProps) => {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <ul className="bars">
      {bars.map(({ label, value, strong }, i) => (
        <li key={i} data-at={i} className={strong ? 'strong' : undefined}>
          {numbers && <b>{value}</b>}
          <i style={{ '--part': value / max } as React.CSSProperties} />
          <span>{label}</span>
        </li>
      ))}
    </ul>
  );
};

export default Bars;
