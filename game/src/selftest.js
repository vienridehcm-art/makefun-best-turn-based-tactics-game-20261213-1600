// Headless selftest: the AI bot plays whole battles through the real engine
// handlers (move / ability / item / endActivation), counts are asserted from
// the data modules, seeds must replay deterministically, and the damage
// preview must match the resolution formula. Run: node game/src/selftest.js
import { CLASSES, ABILITIES } from './classes.js';
import { ENEMIES, BOSSES } from './enemies.js';
import { MAPS, REALMS } from './maps.js';
import { ITEMS } from './items.js';
import { MEDALS, EMPTY_STATS, earnedMedals } from './medals.js';
import { TERRAIN_KEYS, MODES } from './config.js';
import {
  createBattle, activeUnit, endActivation, previewAttack, resolveAttack,
  reachableTiles, aliveUnits, useAbility, useItem, objectiveLine,
  previewItemAoE, previewAbilityAoE, effRange,
} from './engine.js';
import { aiTakeTurn } from './ai.js';

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`  ok ${name}${extra ? ` (${extra})` : ''}`); }
  else { failed++; console.log(`  FAIL ${name}${extra ? ` (${extra})` : ''}`); }
};

console.log('counts from data modules:');
const counts = {
  maps: MAPS.length, realms: REALMS.length, classes: CLASSES.length, foes: ENEMIES.length,
  bosses: BOSSES.length, skills: ABILITIES.length, items: ITEMS.length, medals: MEDALS.length,
  terrain: TERRAIN_KEYS.length, modes: MODES.length,
};
counts.total = counts.maps + counts.classes + counts.foes + counts.bosses + counts.skills
  + counts.items + counts.medals + counts.terrain + counts.modes;
console.log(' ', JSON.stringify(counts));
check('24 maps', counts.maps === 24);
check('18 classes, 5 skills each', counts.classes === 18 && CLASSES.every((c) => c.abilities.length === 5));
check('90 skills', counts.skills === 90);
check('54 enemy kinds', counts.foes === 54);
check('12 bosses, each 2 mechanics', counts.bosses === 12 && BOSSES.every((b) => b.phase2 && b.special));
check('42 items', counts.items === 42);
check('66 medals with real tests', counts.medals === 66
  && earnedMedals({ ...EMPTY_STATS, wins: 75, kills: 1500 }).length >= 12
  && earnedMedals(EMPTY_STATS).length === 0);
check('12 terrain, 4 modes', counts.terrain === 12 && counts.modes === 4);
check('total named content >= 300', counts.total >= 300, `total=${counts.total}`);
check('every map objective valid', MAPS.every((m) => ['rout', 'boss', 'survive', 'seize', 'protect'].includes(m.objective)));
check('all 12 bosses placed in campaign', new Set(MAPS.map((m) => m.bossId).filter(Boolean)).size === 12);
check('unique names everywhere', new Set([...CLASSES, ...ENEMIES, ...BOSSES, ...ABILITIES, ...ITEMS, ...MEDALS, ...MAPS].map((x) => x.name)).size
  === CLASSES.length + ENEMIES.length + BOSSES.length + ABILITIES.length + ITEMS.length + MEDALS.length + MAPS.length);

function botBattle(mapIndex, seed, maxActivations = 900) {
  const s = createBattle({
    mapIndex, seed, mode: 'campaign', difficulty: 'normal',
    inventory: { 'item-1': 3, 'item-6': 2, 'item-13': 2 },
  });
  let acts = 0;
  while (s.status === 'playing' && acts < maxActivations) {
    const u = activeUnit(s);
    if (!u) break;
    aiTakeTurn(s, u);
    endActivation(s);
    acts++;
  }
  return { s, acts };
}

console.log('bot plays whole maps through the real handlers:');
for (const idx of [0, 1, 3, 6, 10, 15, 19, 23]) {
  const { s, acts } = botBattle(idx, 7);
  check(`map ${idx + 1} ${s.map.name} finishes`, s.status === 'won' || s.status === 'lost',
    `${s.status} in ${acts} activations, round ${s.round}, objective: ${objectiveLine(s)}`);
}
const wins = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => botBattle(i, 11).s.status === 'won').length;
check('bot wins a fair share of early maps (game is beatable)', wins >= 3, `${wins}/8 won`);

console.log('determinism:');
const a = botBattle(3, 42, 60), b = botBattle(3, 42, 60);
check('same seed replays identical log', JSON.stringify(a.s.log) === JSON.stringify(b.s.log));
const c = botBattle(3, 43, 60);
check('different seed diverges', JSON.stringify(a.s.log) !== JSON.stringify(c.s.log));

console.log('preview matches resolution:');
{
  const s = createBattle({ mapIndex: 0, seed: 5 });
  const hero = aliveUnits(s, 'player')[0];
  const foe = aliveUnits(s, 'enemy')[0];
  foe.x = hero.x + 1; foe.y = hero.y;
  const pv = previewAttack(s, hero, foe);
  check('preview has hit/dmg/crit/mods', pv.hit >= 35 && pv.dmgMax >= pv.dmgMin && pv.crit > 0 && Array.isArray(pv.mods),
    `hit ${pv.hit}% dmg ${pv.dmgMin}-${pv.dmgMax} crit ${pv.crit}%`);
  let inRange = true, hits = 0;
  for (let i = 0; i < 40; i++) {
    foe.hp = foe.maxHp; hero.hp = hero.maxHp;
    const r = resolveAttack(s, hero, foe);
    if (r.hit) { hits++; const lo = r.crit ? Math.round(pv.dmgMin * 1.6) : pv.dmgMin; const hi = r.crit ? Math.round(pv.dmgMax * 1.6) : pv.dmgMax; if (r.dmg < lo || r.dmg > hi) inRange = false; }
  }
  check('resolved damage inside preview range (crit aside)', inRange && hits > 10, `${hits}/40 hits`);
}

console.log('abilities, items, movement:');
{
  const s = createBattle({ mapIndex: 0, seed: 9, inventory: { 'item-6': 1, 'item-1': 1 } });
  const mage = s.units.find((u) => u.classId === 'pyromancer');
  const foe = aliveUnits(s, 'enemy')[0];
  foe.x = mage.x + 2; foe.y = mage.y;
  const before = foe.hp;
  const used = useAbility(s, mage, 'pyromancer-1', { x: foe.x, y: foe.y });
  check('AoE ability resolves through engine', used && mage.hasActed && (mage.cds['pyromancer-1'] > 0), `foe hp ${before}->${foe.hp}`);
  const knight = s.units.find((u) => u.classId === 'knight');
  knight.hp = 10;
  const healed = useItem(s, knight, 'item-1', knight);
  check('healing item resolves and is consumed', healed && knight.hp > 10 && s.inventory['item-1'] === 0);
  const ranger = s.units.find((u) => u.classId === 'ranger');
  check('reachable tiles respect move points', reachableTiles(s, ranger).length > 5);
  const necro = createBattle({ mapIndex: 0, seed: 3, squadIds: ['necromancer', 'druid', 'cleric'] });
  const n = necro.units.find((u) => u.classId === 'necromancer');
  const summoned = useAbility(necro, n, 'necromancer-2', { x: n.x + 1, y: n.y });
  check('summon ability creates a real ally', summoned && necro.units.some((u) => u.summon && u.side === 'player'));
}

console.log('boss phase + endless scaling:');
{
  const s = createBattle({ mapIndex: 3, seed: 7 });
  const boss = s.units.find((u) => u.boss);
  check('boss present on boss map', !!boss, boss ? boss.name : 'none');
  const hero = aliveUnits(s, 'player')[0];
  hero.x = boss.x - 1; hero.y = boss.y; hero.atk = 30; hero.acc = 100; hero.crit = 0;
  boss.hp = Math.round(boss.maxHp * 0.6);
  resolveAttack(s, hero, boss);
  check('boss enters phase 2 at half health (alive)', boss.phase === 2 && boss.hp > 0, `phase=${boss.phase} hp=${boss.hp}`);
  const e1 = createBattle({ mapIndex: 0, seed: 1, mode: 'endless', wave: 1 });
  const e6 = createBattle({ mapIndex: 0, seed: 1, mode: 'endless', wave: 6 });
  const hp = (st) => aliveUnits(st, 'enemy').reduce((sum, u) => sum + u.maxHp, 0);
  check('endless waves scale up', hp(e6) > hp(e1), `wave1 foe HP ${hp(e1)} -> wave6 ${hp(e6)}`);
}

console.log('council fix-round checks:');
{
  const seen = new Set();
  for (let m = 0; m < 24; m++) {
    const st = createBattle({ mapIndex: m, seed: 7, mode: 'campaign' });
    st.units.filter((u) => u.side === 'enemy' && !u.boss).forEach((u) => seen.add(u.name));
  }
  check('all 54 foe kinds spawn in campaign', seen.size === 54, `${seen.size}/54`);
  const sk = createBattle({ mapIndex: 1, seed: 7, mode: 'skirmish' });
  check('skirmish boss map spawns its boss', sk.units.some((u) => u.boss), sk.units.filter((u) => u.boss).map((u) => u.name).join(','));
  const s = createBattle({ mapIndex: 0, seed: 5, inventory: { 'item-18': 1, 'item-6': 1, 'item-12': 1 } });
  const knight = s.units.find((u) => u.classId === 'knight');
  knight.x = 0; knight.y = 4; knight.hasActed = false;
  const blinkFar = useItem(s, knight, 'item-18', { x: 11, y: 4 });
  check('Blink Scroll out of range refused, not consumed', !blinkFar && s.inventory['item-18'] === 1 && knight.x === 0);
  const foe = aliveUnits(s, 'enemy')[0];
  foe.x = 3; foe.y = 4;
  const pv = previewItemAoE(s, knight, ITEMS.find((i) => i.id === 'item-6'), 3, 4);
  const hpBefore = foe.hp;
  const bombed = useItem(s, knight, 'item-6', { x: 3, y: 4 });
  check('Fire Bomb AoE preview matches resolution', bombed && pv.length >= 1 && hpBefore - foe.hp === pv[0].dmgMin,
    `preview ${pv[0] ? pv[0].dmgMin : '?'} dealt ${hpBefore - foe.hp}`);
  const s2 = createBattle({ mapIndex: 0, seed: 5, inventory: { 'item-12': 1 } });
  const k2 = s2.units.find((u) => u.classId === 'knight');
  s2.activeId = k2.uid; k2.hasActed = false;
  useItem(s2, k2, 'item-12', k2);
  let buffActivations = 0;
  for (let step = 0; step < 400 && buffActivations < 6; step++) {
    const cur = activeUnit(s2);
    if (!cur) break;
    if (cur === k2 && step > 0) {
      if (k2.statuses.atkUp) buffActivations++; else break;
    }
    endActivation(s2);
  }
  check('War Tonic 3 turns = 3 buffed activations', buffActivations === 3, `${buffActivations} activations`);
  const s3 = createBattle({ mapIndex: 0, seed: 5 });
  const k3 = s3.units.find((u) => u.classId === 'knight');
  const r3 = s3.units.find((u) => u.classId === 'ranger');
  s3.grid[k3.y][k3.x] = 'hill'; s3.grid[r3.y][r3.x] = 'hill';
  check('hill: melee no range bonus, ranged +1', effRange(s3, k3) === k3.range && effRange(s3, r3) === r3.range + 1);
}

console.log(`\nselftest: ${passed} passed, ${failed} failed`);
if (typeof process !== 'undefined' && process.exit) process.exit(failed ? 1 : 0);
