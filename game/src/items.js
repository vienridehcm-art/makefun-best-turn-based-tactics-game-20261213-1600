// The 42 usable items. Every one is bought in the Arsenal with battle gold,
// carried into battle and spent as a unit's action: heals, bombs, buffs,
// cleanses, teleports, shields and a revive feather.
// Row: [name, kind, power, price, icon, colour, description]
const ROWS = [
  ['Minor Healing Potion', 'heal', 14, 30, '✚', '#e85a6b', 'Heal an ally for 14 HP.'],
  ['Healing Potion', 'heal', 24, 55, '✚', '#e85a6b', 'Heal an ally for 24 HP.'],
  ['Greater Healing Potion', 'heal', 40, 95, '✚', '#c0392b', 'Heal an ally for 40 HP.'],
  ['Elixir of Life', 'heal', 70, 180, '✦', '#ffd166', 'Heal an ally for 70 HP.'],
  ['Regen Draught', 'regen', 5, 45, '❀', '#7be495', 'Ally regains 5 HP each turn for 3 turns.'],
  ['Phoenix Feather', 'revive', 50, 220, '♆', '#ff9f68', 'Revive a fallen ally at 50% HP.'],
  ['Fire Bomb', 'aoe', 14, 60, '✸', '#e8641e', 'Radius 1 · 14 dmg −½ DEF · burn 2t.'],
  ['Frost Bomb', 'aoe', 11, 60, '❄', '#7ec8e3', 'Radius 1 · 11 dmg −½ DEF · slow 2t.'],
  ['Poison Bomb', 'aoe', 9, 55, '☠', '#9be15d', 'Radius 1 · 9 dmg −½ DEF · poison 2t.'],
  ['Shock Grenade', 'aoe', 10, 75, '⚡', '#ffe45e', 'Radius 1 · 10 dmg −½ DEF · stun 2t.'],
  ['Starfall Charge', 'aoe', 22, 150, '★', '#8be9fd', 'Radius 2 · 22 dmg −½ DEF.'],
  ['Acid Vial', 'aoe', 12, 65, '⚗', '#a8d86b', 'Radius 1 · 12 dmg −½ DEF · defence down 2t.'],
  ['War Tonic', 'buffAtk', 5, 50, '⚔', '#ff6b6b', 'Ally attack +5 for 3 turns.'],
  ['Ironbark Tonic', 'buffDef', 5, 50, '▦', '#6ba8ff', 'Ally defence +5 for 3 turns.'],
  ['Swiftwind Draught', 'haste', 0, 55, '≫', '#ffd166', 'Ally gains haste for 3 turns.'],
  ['Aegis Charm', 'shield', 18, 70, '◈', '#a8c8ec', 'Ally shield +18 for 3 turns.'],
  ['Greater Aegis Charm', 'shield', 32, 130, '◈', '#6ba8ff', 'Ally shield +32 for 3 turns.'],
  ['Purifying Salts', 'cleanse', 8, 40, '✧', '#f2e6c9', 'Cleanse an ally and heal 8.'],
  ['Blink Scroll', 'teleport', 0, 65, '◎', '#c39bd3', 'Teleport the user up to 5 tiles.'],
  ['Gate Scroll', 'teleport', 0, 110, '◎', '#8be9fd', 'Teleport the user up to 8 tiles.'],
  ['Smoke Bomb', 'buffDef', 8, 60, '☁', '#b8bcc9', 'User defence +8 for 2 turns (self).'],
  ['Berserk Draught', 'buffAtk', 9, 90, '♨', '#c0392b', 'Ally attack +9 for 2 turns.'],
  ['Sniper Oil', 'buffAtk', 3, 45, '➶', '#e8d8a8', 'Ally attack +3 for 4 turns.'],
  ['Trail Rations', 'heal', 10, 18, '❧', '#c2a878', 'Heal 10 HP. Cheap and cheerful.'],
  ['Herbal Poultice', 'cleanse', 12, 55, '❀', '#5d8a3c', 'Cleanse an ally and heal 12.'],
  ['Mana Crystal', 'refresh', 0, 85, '◆', '#7a5fd0', 'Reset all of an ally\'s skill cooldowns.'],
  ['Hourglass Shard', 'refresh', 0, 140, '⧗', '#ffd166', 'Reset cooldowns, haste 2 turns.'],
  ['Thorn Trap Kit', 'aoe', 13, 70, '♣', '#6a9c3f', 'Radius 1 · 13 dmg −½ DEF · slow 2t.'],
  ['Ember Pepper', 'buffAtk', 6, 65, '♨', '#e8641e', 'Ally attack +6 for 3 turns.'],
  ['Frostmint Tea', 'cleanse', 16, 70, '❄', '#bfe0ea', 'Cleanse an ally and heal 16.'],
  ['Stone Skin Salve', 'shield', 24, 95, '▩', '#8d8fa3', 'Ally shield +24 for 3 turns.'],
  ['Void Lantern', 'teleport', 0, 90, '✦', '#5a4a8c', 'Teleport the user up to 6 tiles.'],
  ['Battle Standard', 'buffAtk', 4, 100, '⚑', '#ffd166', 'All allies attack +4 for 2 turns.'],
  ['Ward Banner', 'buffDef', 4, 100, '⚑', '#6ba8ff', 'All allies defence +4 for 2 turns.'],
  ['Healing Rain Scroll', 'healAll', 16, 160, '☂', '#7be495', 'Heal every ally for 16 HP.'],
  ['Meteor Scroll', 'aoe', 18, 170, '☄', '#ff8a3d', 'Radius 2 · 18 dmg −½ DEF · burn 2t.'],
  ['Soul Lantern', 'revive', 30, 160, '♆', '#c39bd3', 'Revive a fallen ally at 30% HP.'],
  ['Dragon Pepper Bomb', 'aoe', 20, 140, '✸', '#c0392b', 'Radius 1 · 20 dmg −½ DEF · burn 2t.'],
  ['Glacier Heart', 'shield', 45, 200, '❄', '#e0f7ff', 'Ally shield +45 for 3 turns.'],
  ['Starforge Hammer', 'aoe', 26, 240, '★', '#ffd166', 'Radius 2 · 26 dmg −½ DEF.'],
  ['Ambrosia', 'healAll', 30, 280, '✦', '#ffd6e8', 'Heal every ally for 30 HP.'],
  ['Banner of the Dawn', 'buffAtk', 7, 220, '☀', '#ffe45e', 'All allies attack +7 for 3 turns.'],
];

export const ITEMS = ROWS.map(([name, kind, power, price, icon, color, desc], i) => ({
  id: `item-${i}`, name, kind, power, price, icon, color, desc,
  range: kind === 'aoe' ? 3 : kind === 'teleport' ? (name.includes('Gate') ? 8 : name.includes('Lantern') ? 6 : 5) : 3,
  aoe: name.includes('Starfall') || name.includes('Meteor') || name.includes('Starforge') ? 2 : kind === 'aoe' ? 1 : 0,
  status: name.includes('Fire') || name.includes('Meteor') || name.includes('Dragon') ? 'burn'
    : name.includes('Frost Bomb') || name.includes('Thorn') ? 'slow'
    : name.includes('Poison') ? 'poison'
    : name.includes('Shock') ? 'stun'
    : name.includes('Acid') ? 'defDown' : null,
  allAllies: kind === 'healAll' || name.includes('Standard') || name.includes('Banner'),
  selfOnly: name === 'Smoke Bomb',
  turns: (desc.match(/(\d) turns/) || [])[1] ? Number(desc.match(/(\d) turns/)[1]) : 3,
}));
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
