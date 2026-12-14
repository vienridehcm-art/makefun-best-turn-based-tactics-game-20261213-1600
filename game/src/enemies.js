// The 54 enemy kinds (9 families x 6 tiers) and the 12 bosses.
// Each family fights differently: behaviour drives the AI's target choice and
// positioning (kiting archers, healer-hunting assassins, holders on forts...).
// Row: [family, behaviour, shape, colour, range, move, [6 tier names], signature status]
const FAMILIES = [
  ['Thornkin', 'skirmisher', 'ears', '#6a9c3f', 1, 5,
    ['Thornkin Scamp', 'Thornkin Slinger', 'Thornkin Brute', 'Thornkin Shaman', 'Thornkin Warlord', 'Thornkin Elder'], 'poison'],
  ['Ashbound', 'brute', 'horns', '#b84a2a', 1, 4,
    ['Ashbound Thrall', 'Ashbound Reaver', 'Ashbound Mauler', 'Ashbound Pyrepriest', 'Ashbound Champion', 'Ashbound Overlord'], 'burn'],
  ['Drowned', 'lurker', 'fin', '#2a7a8c', 1, 4,
    ['Drowned Wretch', 'Drowned Harpooner', 'Drowned Hulk', 'Drowned Tidecaller', 'Drowned Captain', 'Drowned Leviathan-kin'], 'slow'],
  ['Frostwraith', 'mage', 'crown', '#7ec8e3', 3, 4,
    ['Frostwraith Shade', 'Frostwraith Chiller', 'Frostwraith Revenant', 'Frostwraith Oracle', 'Frostwraith Tyrant', 'Frostwraith Ancient'], 'slow'],
  ['Stoneborn', 'tank', 'helm', '#8d8fa3', 1, 3,
    ['Stoneborn Pebble', 'Stoneborn Guard', 'Stoneborn Golem', 'Stoneborn Runesmith', 'Stoneborn Colossus', 'Stoneborn Mountainheart'], 'stun'],
  ['Voidling', 'assassin', 'void', '#5a4a8c', 1, 6,
    ['Voidling Mote', 'Voidling Stalker', 'Voidling Ripper', 'Voidling Hexer', 'Voidling Reaper', 'Voidling Herald'], 'atkDown'],
  ['Wildbeast', 'charger', 'beast', '#a8732a', 1, 6,
    ['Mire Hound', 'Razor Boar', 'Ember Wolf', 'Thornback Bear', 'Storm Roc', 'Elder Wyrm Pup'], 'poison'],
  ['Star Cultist', 'support', 'hood', '#8c2a5a', 2, 4,
    ['Cult Acolyte', 'Cult Zealot', 'Cult Flagellant', 'Cult Starpriest', 'Cult Hierophant', 'Cult Voice of Stars'], 'defDown'],
  ['Clockwork', 'artillery', 'gear', '#b8862a', 3, 3,
    ['Clockwork Sentry', 'Clockwork Crossbow', 'Clockwork Knight', 'Clockwork Mortar', 'Clockwork Juggernaut', 'Clockwork Titan'], 'burn'],
];

export const ENEMIES = [];
FAMILIES.forEach(([family, behaviour, shape, color, range, move, names, status], fi) => {
  names.forEach((name, tier) => {
    const t = tier; // 0..5
    ENEMIES.push({
      id: `foe-${fi}-${tier}`, name, family, behaviour, shape, color, tier,
      hp: Math.round((20 + t * 7) * (behaviour === 'tank' ? 1.5 : behaviour === 'assassin' ? 0.8 : 1)),
      atk: 8 + t * 2 + (behaviour === 'brute' || behaviour === 'charger' ? 2 : 0),
      def: 2 + Math.floor(t * 1.2) + (behaviour === 'tank' ? 4 : 0),
      spd: 5 + (behaviour === 'assassin' || behaviour === 'charger' ? 4 : behaviour === 'tank' ? -1 : 1) + Math.floor(t / 2),
      move, range, acc: 82 + t * 2, crit: 6 + t * 2,
      statusOnHit: tier >= 2 ? status : null,
      gold: 12 + t * 14,
    });
  });
});
export const ENEMY_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));
export const enemyKind = (familyIdx, tier) => ENEMIES[familyIdx * 6 + Math.max(0, Math.min(5, tier))];

// 12 bosses, two per realm. Each has two phase mechanics: one fires when it
// drops to half health (phase 2), the other is a special action its AI uses.
export const BOSSES = [
  { id: 'boss-brambleking', name: 'Brambleking Thistledown', title: 'King of the Thorn Court', realm: 0, color: '#4a7a2a', shape: 'antlers', hp: 95, atk: 15, def: 6, spd: 6, move: 4, range: 1, acc: 88, crit: 12, phase2: 'summon', special: 'nova', summonFamily: 0 },
  { id: 'boss-embermaw', name: 'Embermaw', title: 'The Forge That Walks', realm: 0, color: '#c64b26', shape: 'horns', hp: 130, atk: 17, def: 7, spd: 5, move: 4, range: 1, acc: 86, crit: 14, phase2: 'enrage', special: 'nova', summonFamily: 1 },
  { id: 'boss-miremother', name: 'The Miremother', title: 'She Who Drowns Banners', realm: 1, color: '#2a6e5a', shape: 'fin', hp: 110, atk: 15, def: 6, spd: 6, move: 4, range: 2, acc: 88, crit: 10, phase2: 'heal', special: 'summon', summonFamily: 2 },
  { id: 'boss-tidecaller', name: 'Admiral Vesskar', title: 'Drowned Admiral of the Sunken Court', realm: 1, color: '#1e5a7a', shape: 'crest', hp: 140, atk: 18, def: 8, spd: 7, move: 5, range: 2, acc: 90, crit: 14, phase2: 'teleport', special: 'nova', summonFamily: 2 },
  { id: 'boss-frostqueen', name: 'Queen Isolde the Pale', title: 'Sovereign of Frostmere', realm: 2, color: '#a8d8ec', shape: 'crown', hp: 120, atk: 18, def: 7, spd: 8, move: 4, range: 3, acc: 92, crit: 14, phase2: 'shield', special: 'nova', summonFamily: 3 },
  { id: 'boss-glacier', name: 'Glacierheart', title: 'The Mountain That Hates', realm: 2, color: '#7ec8e3', shape: 'helm', hp: 175, atk: 19, def: 10, spd: 4, move: 3, range: 1, acc: 86, crit: 12, phase2: 'enrage', special: 'summon', summonFamily: 4 },
  { id: 'boss-ashenprophet', name: 'The Ashen Prophet', title: 'Voice of the Burning Star', realm: 3, color: '#8c2a2a', shape: 'hood', hp: 125, atk: 19, def: 6, spd: 8, move: 4, range: 3, acc: 92, crit: 16, phase2: 'summon', special: 'nova', summonFamily: 7 },
  { id: 'boss-cinderlord', name: 'Cinderlord Malachar', title: 'Tyrant of the Ashen Peaks', realm: 3, color: '#5a2a1e', shape: 'horns', hp: 165, atk: 21, def: 9, spd: 6, move: 4, range: 1, acc: 90, crit: 16, phase2: 'enrage', special: 'teleport', summonFamily: 1 },
  { id: 'boss-clockking', name: 'The Clockwork King', title: 'He Who Counts Every Second', realm: 4, color: '#b8862a', shape: 'gear', hp: 150, atk: 19, def: 10, spd: 6, move: 3, range: 3, acc: 92, crit: 14, phase2: 'haste', special: 'summon', summonFamily: 8 },
  { id: 'boss-ironwidow', name: 'The Iron Widow', title: 'Artillery Saint of the Foundry', realm: 4, color: '#6e6e7a', shape: 'mask', hp: 135, atk: 20, def: 8, spd: 7, move: 4, range: 3, acc: 94, crit: 18, phase2: 'teleport', special: 'nova', summonFamily: 8 },
  { id: 'boss-voidherald', name: 'Herald of the Hollow Star', title: 'First Voice of the Void', realm: 5, color: '#4a3a8c', shape: 'void', hp: 145, atk: 20, def: 7, spd: 10, move: 6, range: 2, acc: 94, crit: 20, phase2: 'teleport', special: 'nova', summonFamily: 5 },
  { id: 'boss-starfall', name: 'Vael, the Starfall Tyrant', title: 'Last Boss of the Starforge', realm: 5, color: '#2c2c54', shape: 'crown', hp: 210, atk: 23, def: 10, spd: 8, move: 5, range: 2, acc: 94, crit: 20, phase2: 'enrage', special: 'summon', summonFamily: 5 },
];
export const BOSS_BY_ID = Object.fromEntries(BOSSES.map((b) => [b.id, b]));
