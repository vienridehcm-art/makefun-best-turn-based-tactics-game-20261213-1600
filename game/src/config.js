// Starforge Tactics — board constants, the 12 terrain types, modes and difficulties.
// Terrain is real rules data: movement cost, cover (hit penalty), defence, elevation,
// hazard damage and healing all feed the engine, so positioning changes every plan.
export const COLS = 12;
export const ROWS = 9;
export const TILE = 54;
export const BOARD_X = 14;
export const BOARD_Y = 62;

export const TERRAIN = {
  plain:  { name: 'Plain',       cost: 1,  cover: 0,  def: 0, elev: 0, hazard: 0, heal: 0, color: '#7fa653', dark: '#6b9046', icon: '' },
  road:   { name: 'Road',        cost: 1,  cover: 0,  def: 0, elev: 0, hazard: 0, heal: 0, color: '#c2a878', dark: '#ab9464', icon: '=' },
  forest: { name: 'Forest',      cost: 2,  cover: 20, def: 1, elev: 0, hazard: 0, heal: 0, color: '#3f7a3a', dark: '#32632e', icon: '♣' },
  hill:   { name: 'Hill',        cost: 2,  cover: 10, def: 1, elev: 1, hazard: 0, heal: 0, color: '#a98a5b', dark: '#8f7349', icon: '▲' },
  fort:   { name: 'Fort',        cost: 1,  cover: 30, def: 3, elev: 0, hazard: 0, heal: 0, color: '#8d8fa3', dark: '#74768c', icon: '▦' },
  shrine: { name: 'Shrine',      cost: 1,  cover: 10, def: 1, elev: 0, hazard: 0, heal: 6, color: '#d9c98a', dark: '#bda96c', icon: '✦' },
  water:  { name: 'Water',       cost: 3,  cover: 0,  def: -1, elev: 0, hazard: 0, heal: 0, color: '#3d7ea6', dark: '#326a8c', icon: '≈' },
  swamp:  { name: 'Swamp',       cost: 3,  cover: 10, def: -1, elev: 0, hazard: 2, heal: 0, color: '#5c7350', dark: '#4a5d40', icon: '≋' },
  sand:   { name: 'Sand',        cost: 2,  cover: 0,  def: 0, elev: 0, hazard: 0, heal: 0, color: '#dec27e', dark: '#c7ab63', icon: '·' },
  ice:    { name: 'Ice',         cost: 2,  cover: 0,  def: -1, elev: 0, hazard: 0, heal: 0, color: '#bfe0ea', dark: '#9fc9d8', icon: '❄' },
  lava:   { name: 'Lava',        cost: 2,  cover: 0,  def: 0, elev: 0, hazard: 7, heal: 0, color: '#c64b26', dark: '#a63c1d', icon: '♨' },
  wall:   { name: 'Wall',        cost: 99, cover: 0,  def: 0, elev: 0, hazard: 0, heal: 0, color: '#5a5e6e', dark: '#454957', icon: '▩' },
};
export const TERRAIN_KEYS = Object.keys(TERRAIN);

export const MODES = [
  { id: 'campaign', name: 'Campaign', desc: '24 maps across 6 realms. Clear a map to unlock the next.' },
  { id: 'skirmish', name: 'Skirmish', desc: 'A seeded one-off battle on any realm map. Same seed, same fight.' },
  { id: 'daily', name: 'Daily Seed', desc: 'One shared battlefield per day, generated from the date.' },
  { id: 'endless', name: 'Endless Ascension', desc: 'Wave after wave, foes grow stronger. How deep can you climb?' },
];

export const DIFFICULTIES = [
  { id: 'story', name: 'Story', enemyHp: 0.8, enemyAtk: 0.8, reward: 0.8 },
  { id: 'normal', name: 'Normal', enemyHp: 1, enemyAtk: 1, reward: 1 },
  { id: 'veteran', name: 'Veteran', enemyHp: 1.25, enemyAtk: 1.2, reward: 1.5 },
];

export const STATUS_INFO = {
  poison: { name: 'Poison', color: '#9be15d', desc: 'Takes 4 damage at the start of its turn.' },
  burn:   { name: 'Burn', color: '#ff8a3d', desc: 'Takes 5 damage at the start of its turn.' },
  stun:   { name: 'Stun', color: '#ffe45e', desc: 'Skips its next activation.' },
  slow:   { name: 'Slow', color: '#7ec8e3', desc: 'Move -2 while it lasts.' },
  haste:  { name: 'Haste', color: '#ffd166', desc: 'Move +2 and acts earlier.' },
  shield: { name: 'Shield', color: '#a8c8ec', desc: 'Absorbs damage before HP.' },
  regen:  { name: 'Regen', color: '#7be495', desc: 'Heals 5 HP at the start of its turn.' },
  atkUp:  { name: 'Attack Up', color: '#ff6b6b', desc: 'Attack +4 while it lasts.' },
  defUp:  { name: 'Defence Up', color: '#6ba8ff', desc: 'Defence +4 while it lasts.' },
  atkDown:{ name: 'Attack Down', color: '#c39bd3', desc: 'Attack -4 while it lasts.' },
  defDown:{ name: 'Defence Down', color: '#f0b27a', desc: 'Defence -3 while it lasts.' },
};

export const statusLabel = (key) => (STATUS_INFO[key] ? STATUS_INFO[key].name.toLowerCase() : key);

export const COUNTS_LINE = '24 maps · 18 classes · 54 foes · 12 bosses · 90 skills · 42 items · 66 medals';
