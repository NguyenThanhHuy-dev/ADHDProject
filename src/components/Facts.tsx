import type { ReactNode } from 'react';

interface FactsProps {
  facts: { name: string; value: ReactNode; hint?: string }[];
}

const Facts = ({ facts }: FactsProps) => (
  <dl className="facts">
    {facts.map(({ name, value, hint }) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{value}</dd>
        {hint && <dd className="hint">{hint}</dd>}
      </div>
    ))}
  </dl>
);

export default Facts;
