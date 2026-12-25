import { duration } from './duration';

it.each([
  [0, '0 min'],
  [45, '45 min'],
  [60, '1 h'],
  [225, '3 h 45 min'],
])('%i minutes reads as %s', (minutes, text) => expect(duration(minutes)).toBe(text));
