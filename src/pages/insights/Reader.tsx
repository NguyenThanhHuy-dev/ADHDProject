import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

interface ReaderProps {
  label: string;
  /** What to say about each mark, in order. */
  items: string[];
  /** The mark to read before the person picks one. */
  start: number;
  /** How far the left and right arrow keys go. */
  across?: number;
  /** Draws the marks. Each one carries its place in `data-at`. */
  children: (at: number) => ReactNode;
}

/**
 * Reads one mark of a chart at a time: point at it, slide a finger over it or use the arrow keys.
 * The text has a fixed place, so a finger never covers it.
 */
const Reader = ({ label, items, start, across = 1, children }: ReaderProps) => {
  const [picked, setPicked] = useState<number | null>(null);
  const at = Math.min(picked ?? start, items.length - 1);

  const point = (e: PointerEvent) => {
    const mark = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-at]');
    if (mark && e.currentTarget.contains(mark)) setPicked(Number(mark.dataset.at));
  };
  const press = (e: KeyboardEvent) => {
    const move = {
      ArrowLeft: -across,
      ArrowRight: across,
      ArrowUp: -1,
      ArrowDown: 1,
      Home: -items.length,
      End: items.length,
    }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    setPicked(Math.max(0, Math.min(items.length - 1, at + move)));
  };

  return (
    <>
      <div
        className="reader"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={items.length - 1}
        aria-valuenow={at}
        aria-valuetext={items[at]}
        onPointerMove={point}
        onPointerDown={point}
        onKeyDown={press}
      >
        {children(at)}
      </div>
      <p className="readout" aria-hidden="true">
        {items[at]}
      </p>
    </>
  );
};

export default Reader;
