// The 6 realms and 24 campaign maps. Every map has its own terrain pattern,
// objective (rout / defeat the boss / survive / seize / protect), enemy
// composition (families + tiers + count) and a boss on maps 2 and 4 of each
// realm, so all 12 bosses are met in the campaign.
import { BOSSES } from './enemies.js';
export const REALMS = [
  { name: 'Ember Coast', families: [0, 6], tint: '#8a9c4a', sky: '#2e4a3a', accent: '#ffd166' },
  { name: 'Sunken Court', families: [2, 0], tint: '#4a8c8c', sky: '#1e3a4a', accent: '#7be4d8' },
  { name: 'Frostmere', families: [3, 4], tint: '#9cc4d8', sky: '#2a3a5a', accent: '#e0f7ff' },
  { name: 'Ashen Peaks', families: [1, 7], tint: '#9c6a4a', sky: '#4a2a1e', accent: '#ff9f68' },
  { name: 'Clockwork Foundry', families: [8, 4], tint: '#8c7a4a', sky: '#3a3226', accent: '#ffcf5e' },
  { name: 'Starfall Void', families: [5, 7], tint: '#5a4a8c', sky: '#1a1430', accent: '#8be9fd' },
];

// [name, pattern, objective, enemyCount, tierBase, flavour]
const MAP_ROWS = [
  // Ember Coast
  ['Lantern Ford', 'river', 'rout', 6, 0, 'Thornkin hold the ford. Take the forest, mind the water.'],
  ['Bramble Court', 'forest', 'boss', 6, 0, 'The Brambleking waits under the old trees.'],
  ['Shrine of First Light', 'shrine', 'protect', 7, 1, 'Defend the shrine crystal until the dawn bell.'],
  ['Embermaw Forge', 'lava', 'boss', 7, 1, 'Lava channels split the forge floor.'],
  // Sunken Court
  ['Drowned Causeway', 'river', 'seize', 7, 1, 'Seize the far gatehouse before the tide returns.'],
  ['Miremother Hollow', 'swamp', 'boss', 7, 1, 'Swamp slows everyone. She knows it.'],
  ['Sunken Plaza', 'forts', 'rout', 8, 2, 'Forts on the plaza: cover wins this fight.'],
  ["Vesskar's Flagship", 'river', 'boss', 8, 2, 'The Drowned Admiral never stays where you aim.'],
  // Frostmere
  ['Icebound Pass', 'ice', 'survive', 8, 2, 'Hold the pass for 6 rounds against the cold.'],
  ['Palace of Queen Isolde', 'forts', 'boss', 8, 2, 'Ice, forts and a queen who freezes blood.'],
  ['Glacier Shelf', 'ice', 'seize', 9, 3, 'Seize the beacon on the far shelf.'],
  ["Glacierheart's Maw", 'walls', 'boss', 8, 3, 'Walls of ice. A mountain that hates you.'],
  // Ashen Peaks
  ['Ashfall Ridge', 'hills', 'rout', 9, 3, 'High ground decides the ridge.'],
  ['Prophet of Ashes', 'lava', 'boss', 9, 3, 'The Prophet preaches from a lava pulpit.'],
  ['Cinder Shrine', 'shrine', 'protect', 9, 3, 'Keep the cinder crystal lit.'],
  ['Throne of Malachar', 'lava', 'boss', 9, 4, 'The Cinderlord enrages when wounded.'],
  // Clockwork Foundry
  ['Gearworks Yard', 'walls', 'rout', 10, 4, 'Clockwork artillery behind foundry walls.'],
  ['Hall of the Clockwork King', 'forts', 'boss', 9, 4, 'He counts every second. Waste none.'],
  ['Foundry Conveyor', 'walls', 'survive', 10, 4, 'Survive 7 rounds on the conveyor floor.'],
  ["The Widow's Battery", 'hills', 'boss', 10, 4, 'She teleports. Pin her with slow and stun.'],
  // Starfall Void
  ['Shattered Causeway', 'void', 'seize', 10, 4, 'Seize the star gate across the void.'],
  ['Court of the Hollow Star', 'void', 'boss', 10, 5, 'Fast, cruel, and never where you left it.'],
  ['Starfall Crater', 'void', 'rout', 11, 5, 'Every family of the void, one crater.'],
  ['Throne of Vael', 'void', 'boss', 10, 5, 'The last boss of the Starforge. Bring everything.'],
];

export const MAPS = MAP_ROWS.map(([name, pattern, objective, enemyCount, tierBase, flavour], i) => {
  const realm = Math.floor(i / 4);
  const inRealm = i % 4;
  return {
    id: `map-${i}`, index: i, name, realm, realmName: REALMS[realm].name, pattern,
    objective, enemyCount, tierBase, flavour,
    turns: objective === 'survive' ? (i === 8 ? 6 : 7) : 0,
    bossId: null, // filled below for maps 2 and 4 of each realm
    seed: 1000 + i * 137,
  };
});
// Bosses: map 2 of each realm gets the realm's first boss, map 4 the second.
MAPS.forEach((m) => {
  const inRealm = m.index % 4;
  if (inRealm === 1) m.bossId = BOSSES[m.realm * 2].id;
  if (inRealm === 3) m.bossId = BOSSES[m.realm * 2 + 1].id;
});
export const MAP_BY_ID = Object.fromEntries(MAPS.map((m) => [m.id, m]));

export const OBJECTIVE_TEXT = {
  rout: 'Rout every foe',
  boss: 'Defeat the boss',
  survive: 'Survive the rounds',
  seize: 'Seize the glowing gate tile',
  protect: 'Protect the crystal',
};
