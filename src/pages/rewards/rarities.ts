import type { Rarity } from '../../types';

// Same chances as the server, which does the rolling.
export const RARITIES: { id: Rarity; name: string; chance: string }[] = [
  { id: 'common', name: 'Common', chance: '60%' },
  { id: 'rare', name: 'Rare', chance: '30%' },
  { id: 'epic', name: 'Epic', chance: '8%' },
  { id: 'legendary', name: 'Legendary', chance: '2%' },
];
