// The 18 playable classes and their 90 skills (5 per class).
// Every class has its own silhouette (headgear shape), colour, weapon, stat line
// and five named skills that the engine really resolves: damage, area blasts,
// heals, buffs, debuffs, teleports, shields, cleanses, drains and summons.
// Row: [name, title, colour, accent, silhouette, weapon, role,
//       hp, atk, def, spd, move, range, acc, crit, [5 skill names]]
const ROWS = [
  ['Knight', 'Banner of the Dawn', '#4a7fd4', '#ffd166', 'helm', 'sword', 'melee', 42, 13, 7, 6, 4, 1, 88, 10,
    ['Oath Strike', 'Shieldwall Slam', 'Rally Banner', 'Sundering Blow', 'Dawn Charge']],
  ['Paladin', 'Oath of the Shrine', '#e8c85a', '#fff3c4', 'crest', 'mace', 'tank', 46, 12, 8, 5, 4, 1, 86, 8,
    ['Smite', 'Consecrated Ground', 'Lay on Hands', 'Judgement Mark', 'Aegis of Dawn']],
  ['Berserker', 'Fury Unbound', '#c0392b', '#ff9f68', 'horns', 'axe', 'melee', 48, 16, 4, 7, 5, 1, 82, 18,
    ['Rending Chop', 'Whirlwind', 'Blood Frenzy', 'Skullcracker', 'Executioner Leap']],
  ['Ranger', 'Warden of Pines', '#3e9c5f', '#c8f169', 'hood', 'bow', 'ranged', 34, 13, 4, 9, 5, 3, 92, 16,
    ['Pinning Shot', 'Arrow Rain', 'Trailblazer', 'Venom Arrow', 'Heartseeker']],
  ['Crossbowman', 'Siege Engineer', '#8a6d3b', '#e8d8a8', 'cap', 'crossbow', 'ranged', 36, 15, 5, 6, 4, 3, 90, 14,
    ['Piercing Bolt', 'Explosive Bolt', 'Winch Reload', 'Crippling Bolt', 'Siege Volley']],
  ['Pyromancer', 'Voice of Embers', '#e8641e', '#ffc46b', 'pointed', 'staff', 'mage', 30, 16, 3, 7, 4, 3, 88, 12,
    ['Ember Bolt', 'Fireball', 'Kindled Spirit', 'Scorching Hex', 'Meteor Call']],
  ['Frostweaver', 'Hand of Winter', '#5fb8d9', '#e0f7ff', 'crown', 'wand', 'mage', 30, 14, 4, 7, 4, 3, 90, 10,
    ['Frost Shard', 'Blizzard', 'Glacial Ward', 'Deep Freeze', 'Shatter Nova']],
  ['Stormcaller', 'Caller of Gales', '#7a5fd0', '#ffe45e', 'mohawk', 'orb', 'mage', 31, 15, 3, 8, 4, 3, 89, 15,
    ['Chain Spark', 'Tempest', 'Tailwind', 'Static Shackle', 'Skyfall Bolt']],
  ['Cleric', 'Keeper of Mercy', '#f2e6c9', '#e8b64c', 'halo', 'sceptre', 'support', 34, 10, 5, 6, 4, 2, 90, 6,
    ['Mend Wounds', 'Circle of Mercy', 'Blessing', 'Purifying Light', 'Miracle']],
  ['Druid', 'Root and Thorn', '#5d8a3c', '#a8d86b', 'antlers', 'totem', 'support', 36, 11, 5, 6, 4, 2, 88, 8,
    ['Thorn Lash', 'Entangling Roots', 'Regrowth', 'Barkskin', 'Summon Thornbeast']],
  ['Necromancer', 'Shepherd of Bones', '#4a4a6e', '#9be15d', 'skull', 'scythe', 'summoner', 30, 14, 3, 6, 4, 3, 88, 10,
    ['Soul Drain', 'Corpse Bloom', 'Raise Skeleton', 'Withering Curse', 'Death Nova']],
  ['Assassin', 'The Quiet Knife', '#3a3a4a', '#c0392b', 'mask', 'dagger', 'assassin', 32, 15, 3, 11, 6, 1, 94, 26,
    ['Backstab', 'Fan of Knives', 'Shadowstep', 'Poisoned Edge', 'Assassinate']],
  ['Monk', 'Fist of Still Water', '#d98e4a', '#f7e3c3', 'bun', 'fists', 'melee', 38, 13, 5, 10, 6, 1, 92, 16,
    ['Palm Strike', 'Cyclone Kick', 'Inner Calm', 'Pressure Point', 'Hundred Fists']],
  ['Lancer', 'Spear of the Coast', '#2a9d8f', '#caf0e8', 'plume', 'lance', 'melee', 40, 14, 6, 8, 6, 2, 88, 14,
    ['Lance Thrust', 'Sweeping Arc', 'Cavalry Charge', 'Hamstring', 'Sky Piercer']],
  ['Alchemist', 'Brewer of Wonders', '#9c5fb8', '#7be495', 'goggles', 'flask', 'support', 33, 12, 4, 7, 4, 3, 90, 10,
    ['Acid Flask', 'Volatile Mix', 'Healing Draught', 'Weakening Fumes', 'Philosopher Bomb']],
  ['Bard', 'Song of the Road', '#d94f8a', '#ffd6e8', 'feather', 'lute', 'support', 33, 10, 4, 9, 5, 2, 90, 10,
    ['Discordant Note', 'Crescendo', 'Marching Song', 'Mocking Verse', 'Anthem of Heroes']],
  ['Warden', 'Shield of the Grove', '#6b7f4a', '#d8e8b8', 'leaf', 'shield', 'tank', 47, 11, 9, 5, 4, 1, 87, 8,
    ['Shield Bash', 'Thorn Rampart', 'Guardian Oath', 'Root Snare', 'Living Fortress']],
  ['Voidblade', 'Edge Between Stars', '#2c2c54', '#8be9fd', 'void', 'katana', 'assassin', 34, 15, 4, 10, 5, 1, 92, 20,
    ['Void Slash', 'Starfall Cut', 'Phase Walk', 'Gravity Well', 'Event Horizon']],
];

// Skill blueprints per role: [kind, power, range, aoe, cooldown, status, statusTurns]
// kind: dmg | aoe | heal | buff | debuff | teleport | summon | shield | cleanse | drain
const BLUEPRINTS = {
  melee: [
    ['dmg', 6, 1, 0, 2, null, 0], ['aoe', 4, 1, 1, 3, null, 0], ['buff', 4, 0, 0, 3, 'atkUp', 2],
    ['debuff', 3, 1, 0, 3, 'defDown', 2], ['teleport', 8, 4, 0, 4, null, 0],
  ],
  tank: [
    ['dmg', 4, 1, 0, 2, 'stun', 1], ['aoe', 3, 1, 1, 3, 'slow', 2], ['shield', 14, 2, 0, 3, 'shield', 3],
    ['debuff', 2, 2, 0, 3, 'atkDown', 2], ['buff', 4, 0, 1, 4, 'defUp', 2],
  ],
  ranged: [
    ['dmg', 5, 4, 0, 2, 'slow', 1], ['aoe', 4, 3, 1, 3, null, 0], ['buff', 0, 0, 0, 3, 'haste', 2],
    ['debuff', 3, 3, 0, 3, 'poison', 3], ['dmg', 10, 5, 0, 4, null, 0],
  ],
  mage: [
    ['dmg', 6, 3, 0, 2, 'burn', 2], ['aoe', 6, 3, 1, 3, 'burn', 2], ['buff', 4, 0, 0, 3, 'atkUp', 2],
    ['debuff', 3, 3, 0, 3, 'slow', 2], ['aoe', 10, 4, 2, 5, 'stun', 1],
  ],
  support: [
    ['heal', 14, 3, 0, 2, null, 0], ['heal', 9, 2, 1, 3, 'regen', 2], ['buff', 4, 3, 0, 3, 'atkUp', 2],
    ['cleanse', 6, 3, 0, 3, null, 0], ['heal', 26, 3, 0, 5, 'shield', 2],
  ],
  summoner: [
    ['drain', 6, 3, 0, 2, null, 0], ['aoe', 5, 3, 1, 3, 'poison', 2], ['summon', 22, 2, 0, 4, null, 0],
    ['debuff', 3, 3, 0, 3, 'atkDown', 2], ['aoe', 9, 3, 2, 5, 'burn', 2],
  ],
  assassin: [
    ['dmg', 7, 1, 0, 2, null, 0], ['aoe', 4, 1, 1, 3, 'poison', 2], ['teleport', 0, 5, 0, 3, null, 0],
    ['debuff', 4, 1, 0, 3, 'poison', 3], ['dmg', 13, 1, 0, 5, null, 0],
  ],
};

import { statusLabel } from './config.js';
const st = (status, turns) => (status ? `, ${statusLabel(status)} ${turns}t` : '');
const KIND_TEXT = {
  dmg: (p, a, status, turns) => `Strike +${p} dmg${st(status, turns)}`,
  aoe: (p, a, status, turns) => `Blast radius ${a}: +${p} dmg${st(status, turns)}`,
  heal: (p, a, status, turns) => (a > 0
    ? `Heal radius ${a} allies ${p} HP${status === 'regen' ? `, regen 5/turn ${turns}t` : st(status, turns)}`
    : `Heal an ally ${p} HP${st(status, turns)}`),
  buff: (p, a, status, turns, range) => {
    const what = status === 'haste' ? 'haste' : status === 'atkUp' ? `attack +${p}` : `defence +${p}`;
    return range === 0 && a > 0 ? `Allies within ${a}: ${what}, ${turns}t` : `Ally ${what} for ${turns} turns`;
  },
  debuff: (p, a, status, turns) => `+${p} dmg, ${statusLabel(status)} ${turns}t`,
  teleport: (p, a, status, turns, range) => (p > 0
    ? `Leap up to ${range} tiles, strike adjacent +${p}`
    : `Teleport up to ${range} tiles`),
  summon: (p) => `Summon an ally with ${p} HP`,
  shield: (p, a, status, turns) => `Ally shield +${p} for ${turns} turns`,
  cleanse: (p) => `Cleanse debuffs and heal ${p}`,
  drain: (p) => `Drain life: +${p} dmg, heal half`,
};

export const ABILITIES = [];
export const CLASSES = ROWS.map((r, ci) => {
  const [name, title, color, accent, shape, weapon, role, hp, atk, def, spd, move, range, acc, crit, skillNames] = r;
  const id = name.toLowerCase().replace(/[^a-z]/g, '');
  const abilityIds = skillNames.map((skillName, si) => {
    const [kind, power, sRange, aoe, cd, status, statusTurns] = BLUEPRINTS[role][si];
    const ab = {
      id: `${id}-${si}`, name: skillName, classId: id, className: name, kind, power,
      range: Math.max(sRange, kind === 'buff' && sRange === 0 ? 0 : sRange),
      aoe, cd, status, statusTurns,
      desc: KIND_TEXT[kind](power, aoe, status, statusTurns, sRange),
    };
    ABILITIES.push(ab);
    return ab.id;
  });
  return { id, name, title, color, accent, shape, weapon, role, hp, atk, def, spd, move, range, acc, crit, abilities: abilityIds };
});

// Name/effect overrides so signature skills do what their names promise.
const OVERRIDES = {
  'paladin-2': { kind: 'heal', power: 16, range: 2, status: null, desc: 'Heal an ally for 16 HP' },
  'druid-4': { kind: 'summon', power: 30, range: 2, status: null, desc: 'Summon a Thornbeast with 30 HP' },
  'alchemist-2': { kind: 'heal', power: 18, range: 3, status: null, desc: 'Heal an ally for 18 HP' },
  'bard-2': { kind: 'buff', power: 0, range: 0, aoe: 2, status: 'haste', statusTurns: 2, desc: 'Allies within 2: haste, 2t' },
  'bard-4': { kind: 'buff', power: 4, range: 0, aoe: 2, status: 'atkUp', statusTurns: 2, desc: 'Allies within 2: attack +4, 2t' },
  'knight-2': { kind: 'buff', power: 4, range: 0, aoe: 1, status: 'defUp', statusTurns: 2, desc: 'Allies within 1: defence +4, 2t' },
  'frostweaver-2': { kind: 'shield', power: 16, range: 0, status: 'shield', desc: 'Yourself: shield +16 for 2 turns' },
  'stormcaller-2': { kind: 'buff', power: 0, range: 3, aoe: 0, status: 'haste', statusTurns: 2, desc: 'Ally haste for 2 turns' },
  'cleric-4': { kind: 'heal', power: 30, range: 3, aoe: 1, status: 'shield', desc: 'Heal radius 1 allies 30 HP, shield 12, 2t' },
  'warden-2': { kind: 'shield', power: 18, range: 2, status: 'shield', desc: 'Ally shield +18 for 2 turns' },
};
for (const ab of ABILITIES) if (OVERRIDES[ab.id]) Object.assign(ab, OVERRIDES[ab.id]);

export const CLASS_BY_ID = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
export const ABILITY_BY_ID = Object.fromEntries(ABILITIES.map((a) => [a.id, a]));
export const DEFAULT_SQUAD = ['knight', 'ranger', 'pyromancer', 'cleric', 'assassin', 'warden'];
