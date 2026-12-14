// Starforge Tactics engine — pure rules, no DOM. The browser UI and the
// headless selftest bot both drive battles through these same functions:
// createBattle, reachableTiles, previewAttack, resolveAttack, useAbility,
// useItem, moveUnit, endActivation. Damage preview and resolution share one
// formula, so the numbers the player confirms are the numbers that resolve.
import { COLS, ROWS, TERRAIN, DIFFICULTIES, statusLabel } from './config.js';
import { CLASS_BY_ID, ABILITY_BY_ID } from './classes.js';
import { ENEMY_BY_ID, BOSS_BY_ID, enemyKind } from './enemies.js';
import { MAPS, REALMS } from './maps.js';
import { ITEM_BY_ID } from './items.js';
import { makeRng, randInt, shuffle } from './random.js';

export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (s, x, y) => TERRAIN[s.grid[y][x]];
export const unitAt = (s, x, y) => s.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
export const aliveUnits = (s, side) => s.units.filter((u) => u.hp > 0 && (!side || u.side === side));
export const activeUnit = (s) => s.units.find((u) => u.uid === s.activeId) || null;

let nextUid = 1;
function makeUnit(base, side, x, y, extra = {}) {
  return {
    uid: nextUid++, side, x, y, name: base.name, color: base.color, accent: base.accent || '#ffffff',
    shape: base.shape, weapon: base.weapon || 'claw', role: base.role || base.behaviour || 'foe',
    hp: base.hp, maxHp: base.hp, atk: base.atk, def: base.def, spd: base.spd,
    move: base.move, range: base.range, acc: base.acc, crit: base.crit,
    abilities: base.abilities ? base.abilities.slice() : [], cds: {},
    statuses: {}, statusPower: {}, statusFresh: {}, shield: 0, hasMoved: false, hasActed: false,
    moveLeft: base.move, boss: false, phase: 1, specialCd: 2, summon: false,
    behaviour: base.behaviour || null, statusOnHit: base.statusOnHit || null,
    gold: base.gold || 0, classId: base.id || null, prevPos: null, ...extra,
  };
}

function genTerrain(map, rng) {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill('plain'));
  const scatter = (key, n, x0 = 2, x1 = 9) => {
    for (let i = 0; i < n; i++) {
      const x = randInt(rng, x0, x1), y = randInt(rng, 0, ROWS - 1);
      if (grid[y][x] === 'plain') grid[y][x] = key;
    }
  };
  scatter('forest', 8); scatter('hill', 4); scatter('road', 4);
  const p = map.pattern;
  if (p === 'river') {
    let x = 5;
    for (let y = 0; y < ROWS; y++) { grid[y][x] = 'water'; if (rng() < 0.4) x = Math.max(4, Math.min(7, x + (rng() < 0.5 ? -1 : 1))); }
    grid[2][5] = 'road'; grid[2][6] = 'road'; grid[6][5] = 'road'; grid[6][6] = 'road';
    grid[4][5] = 'fort';
  } else if (p === 'forest') { scatter('forest', 16); scatter('shrine', 1); }
  else if (p === 'lava' || p === 'void') {
    for (let i = 0; i < 5; i++) { const x = randInt(rng, 3, 8), y = randInt(rng, 0, ROWS - 1); grid[y][x] = 'lava'; if (inBounds(x + 1, y)) grid[y][x + 1] = 'lava'; }
    scatter('hill', 5); if (p === 'void') { scatter('wall', 5); scatter('shrine', 2); }
  } else if (p === 'swamp') { scatter('swamp', 14); scatter('water', 6); scatter('forest', 6); }
  else if (p === 'ice') { scatter('ice', 16); scatter('hill', 5); scatter('forest', 4); }
  else if (p === 'forts') {
    [[3, 2], [3, 6], [8, 2], [8, 6], [5, 4], [6, 4]].forEach(([x, y]) => { grid[y][x] = 'fort'; });
    scatter('wall', 4); scatter('forest', 5);
  } else if (p === 'walls') {
    for (let y = 0; y < ROWS; y++) { if (y !== 2 && y !== 6) grid[y][5] = 'wall'; if (y !== 4) grid[y][8] = 'wall'; }
    grid[2][5] = 'road'; grid[6][5] = 'road'; grid[4][8] = 'fort'; scatter('forest', 4);
  } else if (p === 'hills') { scatter('hill', 14); scatter('forest', 5); scatter('sand', 4); }
  else if (p === 'shrine') { grid[4][5] = 'shrine'; grid[4][6] = 'shrine'; scatter('forest', 10); scatter('hill', 3); }
  // Spawn lanes stay clear and walkable.
  for (let y = 0; y < ROWS; y++) { grid[y][0] = 'plain'; grid[y][1] = y % 3 === 0 ? 'forest' : 'plain'; grid[y][10] = 'plain'; grid[y][11] = 'plain'; }
  if (map.objective === 'seize') grid[4][11] = 'fort';
  return grid;
}

export function createBattle(opts = {}) {
  const map = opts.map || MAPS[opts.mapIndex ?? 0];
  const mode = opts.mode || 'campaign';
  const difficulty = DIFFICULTIES.find((d) => d.id === opts.difficulty) || DIFFICULTIES[1];
  const seed = opts.seed ?? map.seed;
  const rng = makeRng(`${mode}:${map.id}:${seed}`);
  const wave = opts.wave || 1;
  const s = {
    map, mode, difficulty, seed, wave, rng,
    grid: genTerrain(map, rng), units: [], queue: [], activeId: null, round: 1,
    log: [], events: [], status: 'playing', objective: map.objective,
    seizeTile: map.objective === 'seize' ? { x: 11, y: 4 } : null,
    stats: { kills: 0, crits: 0, heals: 0, damageDealt: 0, abilitiesUsed: 0, itemsUsed: 0, bosses: 0 },
    goldEarned: 0, playerDeaths: 0, inventory: { ...(opts.inventory || {}) },
    ascension: mode === 'endless' ? wave : 0,
  };
  const squad = (opts.squadIds && opts.squadIds.length >= 3 ? opts.squadIds : ['knight', 'ranger', 'pyromancer', 'cleric', 'assassin', 'warden']).slice(0, 6);
  const power = map.index; // campaign veterancy: the banner grows as realms fall
  const rows = shuffle(rng, [1, 2, 3, 4, 5, 6, 7]);
  squad.forEach((cid, i) => {
    const c = CLASS_BY_ID[cid];
    const u = makeUnit({ ...c, hp: c.hp + Math.round(power * 1.6), atk: c.atk + Math.floor(power / 2), def: c.def + Math.floor(power / 6) },
      'player', i % 2, rows[i]);
    s.units.push(u);
  });
  if (map.objective === 'protect') {
    const crystal = makeUnit({ name: 'Shrine Crystal', color: '#8be9fd', accent: '#ffffff', shape: 'crystal', weapon: 'none', role: 'crystal', hp: 55 + power * 2, atk: 0, def: 6, spd: 1, move: 0, range: 0, acc: 0, crit: 0 },
      'player', 1, 4, { crystal: true });
    crystal.x = 1; crystal.y = 4;
    // Nudge any squad member sharing the crystal tile.
    s.units.forEach((u) => { if (u.x === 1 && u.y === 4) u.y = 3; });
    s.units.push(crystal);
  }
  const realm = REALMS[map.realm];
  const scale = difficulty.enemyHp * (mode === 'endless' ? 1 + (wave - 1) * 0.14 : 1);
  const atkScale = difficulty.enemyAtk * (mode === 'endless' ? 1 + (wave - 1) * 0.08 : 1);
  const count = map.enemyCount + (mode === 'endless' ? Math.min(4, wave - 1) : 0);
  const spots = shuffle(rng, Array.from({ length: ROWS }, (_, y) => y));
  // Composition: two home families per realm with tiers spread around the
  // map's tierBase (-1/0/+1), and every third foe is a wandering guest family
  // at tier = realm index. The guest rotation (mapIndex + guest*4 + 3) walks
  // all 9 families through every realm, so low tiers of late families appear
  // early and high tiers of early families appear late: all 54 enemy kinds
  // really spawn across the 24 campaign maps (asserted in selftest).
  let homeIdx = 0, guestIdx = 0;
  for (let i = 0; i < count; i++) {
    let fam, tier;
    if (i % 3 === 2) {
      fam = (map.index + guestIdx * 4 + 3) % 9; guestIdx++;
      tier = map.realm;
    } else {
      fam = realm.families[homeIdx % realm.families.length];
      tier = map.tierBase + [-1, 0, 1, 0][homeIdx % 4]; homeIdx++;
    }
    tier = Math.max(0, Math.min(5, tier + (mode === 'endless' ? Math.floor((wave - 1) / 3) : 0)));
    const kind = enemyKind(fam, tier);
    const x = 9 + (i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0);
    let y = spots[i % ROWS];
    while (unitAt(s, x, y)) y = (y + 1) % ROWS;
    const u = makeUnit({ ...kind, hp: Math.round(kind.hp * scale), atk: Math.round(kind.atk * atkScale) }, 'enemy', x, y);
    s.units.push(u);
  }
  if (map.bossId) { // boss objective maps spawn their boss in every mode
    const b = BOSS_BY_ID[map.bossId];
    let bx = 10, by = 4;
    while (unitAt(s, bx, by)) by = (by + 1) % ROWS;
    const boss = makeUnit({ ...b, hp: Math.round(b.hp * scale), atk: Math.round(b.atk * atkScale), gold: 250 + map.index * 30 },
      'enemy', bx, by, { boss: true, bossId: b.id, phase2Mech: b.phase2, special: b.special, summonFamily: b.summonFamily, title: b.title });
    s.units.push(boss);
    s.bossId = b.id;
  } else if (mode === 'endless' && wave % 3 === 0) {
    const b = Object.values(BOSS_BY_ID)[(wave / 3 - 1) % 12];
    const boss = makeUnit({ ...b, hp: Math.round(b.hp * scale), atk: Math.round(b.atk * atkScale), gold: 300 },
      'enemy', 10, 4, { boss: true, bossId: b.id, phase2Mech: b.phase2, special: b.special, summonFamily: b.summonFamily, title: b.title });
    s.units.push(boss); s.bossId = b.id;
  }
  log(s, `${map.name} — ${objectiveLine(s)}`);
  buildQueue(s);
  startNext(s);
  return s;
}

export function objectiveLine(s) {
  const o = s.objective;
  if (o === 'rout') return 'Rout every foe.';
  if (o === 'boss') { const b = s.units.find((u) => u.boss); return `Defeat ${b ? b.name : 'the boss'}.`; }
  if (o === 'survive') return `Survive ${s.map.turns} rounds (round ${Math.min(s.round, s.map.turns)}/${s.map.turns}).`;
  if (o === 'seize') return 'Move a hero onto the glowing gate tile (far right).';
  if (o === 'protect') return 'Protect the Shrine Crystal.';
  return '';
}

export function log(s, text) { s.log.push(text); if (s.log.length > 60) s.log.shift(); }
function emit(s, ev) { s.events.push(ev); }

export const effAtk = (u) => Math.max(1, u.atk + (u.statuses.atkUp ? (u.statusPower.atkUp || 4) : 0) - (u.statuses.atkDown ? (u.statusPower.atkDown || 4) : 0));
export const effDef = (u) => Math.max(0, u.def + (u.statuses.defUp ? (u.statusPower.defUp || 4) : 0) - (u.statuses.defDown ? (u.statusPower.defDown || 3) : 0));
export const effMove = (u) => Math.max(0, u.move + (u.statuses.haste ? 2 : 0) - (u.statuses.slow ? 2 : 0));
export const effRange = (s, u) => u.range + (u.range > 1 && terrainAt(s, u.x, u.y).elev ? 1 : 0);
export const effSpd = (u) => u.spd + (u.statuses.haste ? 3 : 0) - (u.statuses.slow ? 2 : 0);

function buildQueue(s) {
  s.queue = aliveUnits(s).filter((u) => !u.crystal)
    .sort((a, b) => effSpd(b) - effSpd(a) || (a.side === b.side ? a.uid - b.uid : a.side === 'player' ? -1 : 1))
    .map((u) => u.uid);
  s.queueDone = new Set();
}

export function reachableTiles(s, unit) {
  const budget = unit.hasMoved ? 0 : unit.moveLeft;
  const best = new Map([[`${unit.x},${unit.y}`, 0]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(s, x, y);
      if (t.cost >= 99) continue;
      const occ = unitAt(s, x, y);
      if (occ && occ.side !== unit.side) continue; // cannot pass through foes
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const key = `${x},${y}`;
      if (best.has(key) && best.get(key) <= cost) continue;
      best.set(key, cost);
      frontier.push({ x, y, cost });
    }
  }
  const out = [];
  for (const [key, cost] of best) {
    const [x, y] = key.split(',').map(Number);
    if (x === unit.x && y === unit.y) continue;
    if (unitAt(s, x, y)) continue; // may pass allies, may not stop on them
    out.push({ x, y, cost });
  }
  return out;
}

export function attackTiles(s, unit, range = effRange(s, unit)) {
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= 1 && d <= range) out.push({ x, y });
  }
  return out;
}

function flanked(s, att, def) {
  return aliveUnits(s, att.side).some((u) => u.uid !== att.uid && dist(u, def) === 1);
}

export function previewAttack(s, att, def, ability = null) {
  const tDef = terrainAt(s, def.x, def.y);
  const tAtt = terrainAt(s, att.x, att.y);
  const mods = [];
  let hit = att.acc;
  if (tDef.cover) { hit -= tDef.cover; mods.push(`${tDef.name} cover -${tDef.cover}%`); }
  if (tAtt.elev && att.range > 1) { hit += 10; mods.push('High ground (ranged) +10%'); }
  const flank = flanked(s, att, def);
  if (flank) { hit += 10; mods.push('Flanking +10%'); }
  hit = Math.max(35, Math.min(98, hit));
  const power = ability && ['dmg', 'debuff', 'drain', 'aoe'].includes(ability.kind) ? ability.power : 0;
  const base = Math.max(1, effAtk(att) + power + (flank ? 2 : 0) - effDef(def) - tDef.def);
  const crit = Math.min(60, att.crit + (flank && (att.role === 'assassin') ? 20 : 0));
  let counter = null;
  if (!ability || ability.kind !== 'aoe') {
    if (def.hp > 0 && dist(att, def) <= effRange(s, def) && def.atk > 0) {
      const cBase = Math.max(1, Math.round((effAtk(def) - effDef(att) - terrainAt(s, att.x, att.y).def) * 0.7));
      counter = { hit: Math.max(35, Math.min(95, def.acc - terrainAt(s, att.x, att.y).cover)), dmgMin: Math.max(1, cBase - 1), dmgMax: cBase + 1 };
    }
  }
  return {
    hit, dmgMin: Math.max(1, base - 2), dmgMax: base + 2, crit,
    critDmg: Math.round((base + 2) * 1.6), mods, counter,
    lethal: base + 2 >= def.hp + def.shield, flank,
  };
}

export function applyDamage(s, source, target, raw, label) {
  let dmg = raw;
  if (target.shield > 0) { const absorbed = Math.min(target.shield, dmg); target.shield -= absorbed; dmg -= absorbed; }
  target.hp -= dmg;
  if (source && source.side === 'player') s.stats.damageDealt += raw;
  emit(s, { type: 'damage', x: target.x, y: target.y, text: `-${raw}`, color: target.side === 'player' ? '#ff8a8a' : '#ffe45e' });
  if (target.hp <= 0) {
    target.hp = 0;
    emit(s, { type: 'death', x: target.x, y: target.y, text: '✕', color: '#ffffff' });
    log(s, `${target.name} falls${label ? ` to ${label}` : ''}.`);
    if (target.side === 'enemy') {
      s.goldEarned += target.gold || 0;
      if (source && source.side === 'player') { s.stats.kills++; if (target.boss) s.stats.bosses++; }
    } else if (!target.crystal && !target.summon) s.playerDeaths++;
  } else if (target.boss && target.phase === 1 && target.hp <= target.maxHp / 2) {
    triggerBossPhase(s, target);
  }
  return raw;
}

function triggerBossPhase(s, boss) {
  boss.phase = 2;
  const mech = boss.phase2Mech;
  emit(s, { type: 'phase', x: boss.x, y: boss.y, text: 'PHASE 2!', color: '#ff9ff3' });
  if (mech === 'enrage') { boss.atk += 5; boss.spd += 2; log(s, `${boss.name} ENRAGES — attack and speed surge!`); }
  else if (mech === 'heal') { boss.hp = Math.min(boss.maxHp, boss.hp + Math.round(boss.maxHp * 0.25)); log(s, `${boss.name} drinks deep and heals!`); }
  else if (mech === 'shield') { boss.shield += 34; log(s, `${boss.name} raises a 34-point star shield!`); }
  else if (mech === 'haste') { boss.statuses.haste = 3; if (s.activeId === boss.uid) boss.statusFresh.haste = true; boss.spd += 2; log(s, `${boss.name} overclocks — it moves like lightning!`); }
  else if (mech === 'teleport') {
    const prey = aliveUnits(s, 'player').filter((u) => !u.crystal).sort((a, b) => a.hp - b.hp)[0];
    if (prey) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
        const x = prey.x + dx, y = prey.y + dy;
        if (inBounds(x, y) && !unitAt(s, x, y) && terrainAt(s, x, y).cost < 99) { boss.x = x; boss.y = y; break; }
      }
    }
    log(s, `${boss.name} tears through space beside your weakest hero!`);
  } else if (mech === 'summon') { summonAdds(s, boss, 2); log(s, `${boss.name} calls reinforcements!`); }
}

export function summonAdds(s, boss, n) {
  for (let i = 0; i < n; i++) {
    const kind = enemyKind(boss.summonFamily ?? 0, Math.min(5, s.map.tierBase + 1));
    outer: for (let r = 1; r <= 2; r++) {
      for (let y = boss.y - r; y <= boss.y + r; y++) for (let x = boss.x - r; x <= boss.x + r; x++) {
        if (inBounds(x, y) && !unitAt(s, x, y) && terrainAt(s, x, y).cost < 99) {
          const u = makeUnit(kind, 'enemy', x, y, { summon: true });
          s.units.push(u); emit(s, { type: 'summon', x, y, text: '✦', color: '#ff9ff3' });
          break outer;
        }
      }
    }
  }
}

export function applyStatus(s, target, status, turns, power = 4) {
  if (!status || target.hp <= 0) return;
  // Duration semantics: "N turns" = the bearer's next N activations. A status
  // applied during the bearer's own activation (self-buff, counterattack
  // debuff) is marked fresh so the end-of-activation tick skips it once.
  if (s.activeId === target.uid) target.statusFresh[status] = true;
  if (status === 'shield') {
    target.shield += power;
    target.statuses.shield = Math.max(target.statuses.shield || 0, turns);
    emit(s, { type: 'status', x: target.x, y: target.y, text: statusLabel(status), color: '#a8c8ec' });
    return;
  }
  target.statuses[status] = Math.max(target.statuses[status] || 0, turns);
  target.statusPower[status] = power;
  emit(s, { type: 'status', x: target.x, y: target.y, text: statusLabel(status), color: '#c39bd3' });
}

export function resolveAttack(s, att, def, ability = null) {
  const pv = previewAttack(s, att, def, ability);
  const label = ability ? ability.name : 'an attack';
  const roll = s.rng() * 100;
  if (roll > pv.hit) {
    const why = pv.mods.length ? ` (${pv.mods.join(', ')})` : '';
    log(s, ability
      ? `${att.name}'s ${label} misses ${def.name} — hit chance was ${pv.hit}%${why}.`
      : `${att.name} attacks ${def.name} and misses — hit chance was ${pv.hit}%${why}.`);
    emit(s, { type: 'miss', x: def.x, y: def.y, text: 'MISS', color: '#b8bcc9' });
    return { hit: false, preview: pv };
  }
  const isCrit = s.rng() * 100 < pv.crit;
  let dmg = randInt(s.rng, pv.dmgMin, pv.dmgMax);
  if (isCrit) { dmg = Math.round(dmg * 1.6); if (att.side === 'player') s.stats.crits++; }
  log(s, ability
    ? `${att.name} hits ${def.name} with ${label} for ${dmg}${isCrit ? ' CRITICAL!' : ''}${pv.flank ? ' (flanking)' : ''}.`
    : `${att.name} hits ${def.name} for ${dmg}${isCrit ? ' CRITICAL!' : ''}${pv.flank ? ' (flanking)' : ''}.`);
  emit(s, { type: isCrit ? 'crit' : 'hit', x: def.x, y: def.y, text: isCrit ? 'CRIT!' : '', color: '#ffe45e' });
  applyDamage(s, att, def, dmg, label);
  const status = ability ? ability.status : att.statusOnHit;
  if (def.hp > 0 && status && s.rng() < 0.75) {
    applyStatus(s, def, status, ability ? ability.statusTurns : 2, 4);
    log(s, `${def.name} is afflicted with ${statusLabel(status)}.`);
  }
  if (ability && ability.kind === 'drain' && att.hp > 0) healUnit(s, att, Math.round(dmg / 2));
  // Counterattack
  if (pv.counter && def.hp > 0 && att.hp > 0 && (!ability || ability.kind !== 'aoe')) {
    if (s.rng() * 100 <= pv.counter.hit) {
      const cd = randInt(s.rng, pv.counter.dmgMin, pv.counter.dmgMax);
      log(s, `${def.name} counterattacks ${att.name} for ${cd}.`);
      applyDamage(s, def, att, cd, 'a counterattack');
    } else {
      log(s, `${def.name}'s counterattack misses ${att.name}.`);
      emit(s, { type: 'miss', x: att.x, y: att.y, text: 'MISS', color: '#b8bcc9' });
    }
  }
  checkEnd(s);
  return { hit: true, crit: isCrit, dmg, preview: pv };
}

export function healUnit(s, target, amount) {
  if (target.hp <= 0) return 0;
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  if (target.side === 'player') s.stats.heals += healed;
  emit(s, { type: 'heal', x: target.x, y: target.y, text: `+${healed}`, color: '#7be495' });
  return healed;
}

export function moveUnit(s, unit, x, y) {
  if (unit.hasMoved || unit.hasActed) return false;
  const ok = reachableTiles(s, unit).some((t) => t.x === x && t.y === y);
  if (!ok) return false;
  unit.prevPos = { x: unit.x, y: unit.y };
  unit.x = x; unit.y = y; unit.hasMoved = true; unit.moveLeft = 0;
  const t = terrainAt(s, x, y);
  log(s, `${unit.name} moves to ${t.name.toLowerCase()}${t.cover ? ` (cover ${t.cover}%)` : ''}${t.elev ? ' (high ground: ranged +10% hit, +1 range)' : ''}.`);
  emit(s, { type: 'move', x, y, text: '', color: '#ffffff' });
  if (s.seizeTile && unit.side === 'player' && x === s.seizeTile.x && y === s.seizeTile.y) {
    s.status = 'won'; log(s, `${unit.name} seizes the gate! Victory!`);
  }
  return true;
}

export function undoMove(s, unit) {
  if (!unit.prevPos || unit.hasActed || s.status !== 'playing') return false;
  unit.x = unit.prevPos.x; unit.y = unit.prevPos.y;
  unit.prevPos = null; unit.hasMoved = false; unit.moveLeft = effMove(unit);
  log(s, `${unit.name} undoes the move.`);
  return true;
}

// Numeric previews for area effects, shared by the UI panel and selftest.
// Ability blasts roll to hit per target (previewAttack formula); item blasts
// always land for power - floor(defence/2); teleport strikes always land.
export function previewAbilityAoE(s, unit, ab, tx, ty) {
  if (ab.kind === 'heal') {
    return aliveUnits(s, unit.side)
      .filter((u) => Math.abs(u.x - tx) + Math.abs(u.y - ty) <= ab.aoe)
      .map((u) => ({ unit: u, hit: null, heal: Math.min(ab.power, u.maxHp - u.hp) }));
  }
  return aoeTargets(s, unit, tx, ty, ab.aoe).map((f) => {
    const pv = previewAttack(s, unit, f, ab);
    return { unit: f, hit: pv.hit, dmgMin: pv.dmgMin, dmgMax: pv.dmgMax, crit: pv.crit };
  });
}
export function previewItemAoE(s, unit, item, tx, ty) {
  return aoeTargets(s, unit, tx, ty, item.aoe).map((f) => {
    const dmg = Math.max(1, item.power - Math.floor(effDef(f) / 2));
    return { unit: f, hit: null, dmgMin: dmg, dmgMax: dmg };
  });
}
export function previewTeleportStrike(s, unit, ab, tx, ty) {
  if (!ab.power) return [];
  return aliveUnits(s)
    .filter((u) => u.side !== unit.side && Math.abs(u.x - tx) + Math.abs(u.y - ty) === 1)
    .map((f) => {
      const dmg = Math.max(1, effAtk(unit) + ab.power - effDef(f));
      return { unit: f, hit: null, dmgMin: dmg, dmgMax: dmg };
    });
}

function aoeTargets(s, caster, tx, ty, radius) {
  return aliveUnits(s).filter((u) => u.side !== caster.side && Math.abs(u.x - tx) + Math.abs(u.y - ty) <= radius);
}

export function useAbility(s, unit, abilityId, target) {
  const ab = ABILITY_BY_ID[abilityId];
  if (!ab || unit.hasActed || (unit.cds[abilityId] || 0) > 0 || s.status !== 'playing') return false;
  const tx = target.x, ty = target.y;
  const d = Math.abs(tx - unit.x) + Math.abs(ty - unit.y);
  const maxRange = ab.range + (ab.range > 1 && terrainAt(s, unit.x, unit.y).elev ? 1 : 0);
  if (d > Math.max(maxRange, ab.range === 0 ? 0 : maxRange)) return false;
  const targetUnit = unitAt(s, tx, ty);
  let done = false;
  if (ab.kind === 'dmg' || ab.kind === 'debuff' || ab.kind === 'drain') {
    if (!targetUnit || targetUnit.side === unit.side) return false;
    resolveAttack(s, unit, targetUnit, ab); done = true;
  } else if (ab.kind === 'aoe') {
    const foes = aoeTargets(s, unit, tx, ty, ab.aoe);
    log(s, `${unit.name} unleashes ${ab.name}!`);
    emit(s, { type: 'aoe', x: tx, y: ty, text: '✸', color: '#ff8a3d', radius: ab.aoe });
    foes.forEach((f) => resolveAttack(s, unit, f, ab));
    if (!foes.length) log(s, `${ab.name} blasts empty ground.`);
    done = true;
  } else if (ab.kind === 'heal') {
    const allies = ab.aoe > 0
      ? aliveUnits(s, unit.side).filter((u) => Math.abs(u.x - tx) + Math.abs(u.y - ty) <= ab.aoe)
      : targetUnit && targetUnit.side === unit.side ? [targetUnit] : [];
    if (!allies.length) return false;
    allies.forEach((a) => { healUnit(s, a, ab.power); if (ab.status) applyStatus(s, a, ab.status, ab.statusTurns || 2, ab.status === 'shield' ? 12 : ab.status === 'regen' ? 5 : 4); });
    log(s, `${unit.name} casts ${ab.name}, healing ${allies.map((a) => a.name).join(', ')}.`);
    done = true;
  } else if (ab.kind === 'buff' || ab.kind === 'shield') {
    let allies;
    if (ab.range === 0 && ab.aoe > 0) allies = aliveUnits(s, unit.side).filter((u) => dist(u, unit) <= ab.aoe);
    else if (ab.range === 0) allies = [unit];
    else allies = targetUnit && targetUnit.side === unit.side ? [targetUnit] : [];
    if (!allies.length) return false;
    allies.forEach((a) => applyStatus(s, a, ab.status, ab.statusTurns || 2, ab.kind === 'shield' ? ab.power : ab.power || 4));
    log(s, `${unit.name} uses ${ab.name} on ${allies.map((a) => a.name).join(', ')}.`);
    done = true;
  } else if (ab.kind === 'cleanse') {
    if (!targetUnit || targetUnit.side !== unit.side) return false;
    ['poison', 'burn', 'stun', 'slow', 'atkDown', 'defDown'].forEach((k) => { delete targetUnit.statuses[k]; delete targetUnit.statusFresh[k]; });
    healUnit(s, targetUnit, ab.power);
    log(s, `${unit.name} cleanses ${targetUnit.name} with ${ab.name}.`);
    done = true;
  } else if (ab.kind === 'teleport') {
    if (targetUnit || terrainAt(s, tx, ty).cost >= 99) return false;
    unit.prevPos = null; unit.x = tx; unit.y = ty; unit.hasMoved = true;
    emit(s, { type: 'teleport', x: tx, y: ty, text: '◎', color: '#c39bd3' });
    log(s, `${unit.name} uses ${ab.name} and appears at (${tx + 1},${ty + 1}).`);
    if (ab.power > 0) {
      aliveUnits(s).filter((u) => u.side !== unit.side && dist(u, unit) === 1)
        .forEach((f) => { const dmg = Math.max(1, effAtk(unit) + ab.power - effDef(f)); log(s, `${ab.name} strikes ${f.name} for ${dmg}!`); applyDamage(s, unit, f, dmg, ab.name); });
    }
    if (s.seizeTile && unit.side === 'player' && tx === s.seizeTile.x && ty === s.seizeTile.y) { s.status = 'won'; log(s, `${unit.name} seizes the gate! Victory!`); }
    done = true;
  } else if (ab.kind === 'summon') {
    if (targetUnit || terrainAt(s, tx, ty).cost >= 99) return false;
    const isThorn = ab.id.startsWith('druid');
    const minion = makeUnit({
      name: isThorn ? 'Thornbeast' : 'Raised Skeleton', color: isThorn ? '#5d8a3c' : '#d8d8c9',
      accent: '#ffffff', shape: isThorn ? 'beast' : 'skull', weapon: 'claw', role: 'summon',
      hp: ab.power, atk: 11, def: 4, spd: 7, move: 5, range: 1, acc: 88, crit: 8,
    }, unit.side, tx, ty, { summon: true });
    s.units.push(minion);
    emit(s, { type: 'summon', x: tx, y: ty, text: '✦', color: '#7be495' });
    log(s, `${unit.name} summons a ${minion.name}!`);
    done = true;
  }
  if (done) {
    unit.hasActed = true; unit.hasMoved = true; unit.cds[abilityId] = ab.cd;
    if (unit.side === 'player') s.stats.abilitiesUsed++;
    checkEnd(s);
  }
  return done;
}

export function useItem(s, unit, itemId, target) {
  const item = ITEM_BY_ID[itemId];
  if (!item || unit.hasActed || !(s.inventory[itemId] > 0) || s.status !== 'playing') return false;
  const tx = target ? target.x : unit.x, ty = target ? target.y : unit.y;
  if (!inBounds(tx, ty)) { log(s, `${item.name} cannot target outside the battlefield.`); return false; }
  const selfOrAll = item.allAllies || item.selfOnly || item.kind === 'healAll';
  const itemDist = Math.abs(tx - unit.x) + Math.abs(ty - unit.y);
  if (!selfOrAll && itemDist > item.range) {
    log(s, `${item.name} is out of range — range ${item.range}, target is ${itemDist} tiles away. Item not used.`);
    return false;
  }
  const targetUnit = unitAt(s, tx, ty);
  let done = false;
  const turns = item.turns || 3;
  if (item.kind === 'heal' || item.kind === 'cleanse' || item.kind === 'regen' || item.kind === 'shield'
      || item.kind === 'buffAtk' || item.kind === 'buffDef' || item.kind === 'haste' || item.kind === 'refresh') {
    let allies;
    if (item.allAllies) allies = aliveUnits(s, unit.side).filter((u) => !u.crystal);
    else if (item.selfOnly) allies = [unit];
    else allies = targetUnit && targetUnit.side === unit.side ? [targetUnit] : [unit];
    allies.forEach((a) => {
      if (item.kind === 'heal') healUnit(s, a, item.power);
      else if (item.kind === 'cleanse') { ['poison', 'burn', 'stun', 'slow', 'atkDown', 'defDown'].forEach((k) => { delete a.statuses[k]; delete a.statusFresh[k]; }); healUnit(s, a, item.power); }
      else if (item.kind === 'regen') applyStatus(s, a, 'regen', turns, item.power);
      else if (item.kind === 'shield') applyStatus(s, a, 'shield', turns, item.power);
      else if (item.kind === 'buffAtk') applyStatus(s, a, 'atkUp', turns, item.power);
      else if (item.kind === 'buffDef') applyStatus(s, a, 'defUp', turns, item.power);
      else if (item.kind === 'haste') applyStatus(s, a, 'haste', turns, 0);
      else if (item.kind === 'refresh') { a.cds = {}; if (item.name.includes('Hourglass')) applyStatus(s, a, 'haste', 2, 0); }
    });
    log(s, `${unit.name} uses ${item.name}.`);
    done = true;
  } else if (item.kind === 'aoe') {
    const foes = aoeTargets(s, unit, tx, ty, item.aoe);
    log(s, `${unit.name} throws ${item.name}!`);
    emit(s, { type: 'aoe', x: tx, y: ty, text: item.icon, color: item.color, radius: item.aoe });
    foes.forEach((f) => {
      const dmg = Math.max(1, item.power - Math.floor(effDef(f) / 2));
      log(s, `${item.name} blasts ${f.name} for ${dmg}${item.status ? ` and applies ${statusLabel(item.status)}` : ''}.`);
      applyDamage(s, unit, f, dmg, item.name);
      if (f.hp > 0 && item.status) applyStatus(s, f, item.status, 2, 4);
    });
    if (!foes.length) log(s, `${item.name} blasts empty ground.`);
    done = true;
  } else if (item.kind === 'teleport') {
    if (targetUnit || terrainAt(s, tx, ty).cost >= 99) return false;
    unit.x = tx; unit.y = ty; unit.hasMoved = true; unit.prevPos = null;
    emit(s, { type: 'teleport', x: tx, y: ty, text: '◎', color: item.color });
    log(s, `${unit.name} blinks with ${item.name}.`);
    if (s.seizeTile && unit.side === 'player' && tx === s.seizeTile.x && ty === s.seizeTile.y) { s.status = 'won'; log(s, `${unit.name} seizes the gate! Victory!`); }
    done = true;
  } else if (item.kind === 'revive') {
    const fallen = s.units.find((u) => u.side === unit.side && u.hp <= 0 && !u.crystal && !u.summon
      && Math.abs(u.x - tx) + Math.abs(u.y - ty) <= 1);
    if (!fallen) return false;
    if (unitAt(s, fallen.x, fallen.y)) {
      const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: fallen.x + dx, y: fallen.y + dy }))
        .find((p) => inBounds(p.x, p.y) && !unitAt(s, p.x, p.y));
      if (!spot) return false;
      fallen.x = spot.x; fallen.y = spot.y;
    }
    fallen.hp = Math.round(fallen.maxHp * item.power / 100);
    fallen.statuses = {}; fallen.statusFresh = {};
    emit(s, { type: 'heal', x: fallen.x, y: fallen.y, text: 'REVIVED', color: '#ffd166' });
    log(s, `${unit.name} revives ${fallen.name} with ${item.name}!`);
    done = true;
  } else if (item.kind === 'healAll') {
    aliveUnits(s, unit.side).filter((u) => !u.crystal).forEach((a) => healUnit(s, a, item.power));
    log(s, `${unit.name} uses ${item.name} — the whole banner mends.`);
    done = true;
  }
  if (done) {
    s.inventory[itemId]--;
    unit.hasActed = true; unit.hasMoved = true;
    if (unit.side === 'player') s.stats.itemsUsed++;
    checkEnd(s);
  }
  return done;
}

export function checkEnd(s) {
  if (s.status !== 'playing') return s.status;
  const heroes = aliveUnits(s, 'player').filter((u) => !u.crystal && !u.summon);
  const foes = aliveUnits(s, 'enemy');
  const crystal = s.units.find((u) => u.crystal);
  if (crystal && crystal.hp <= 0) { s.status = 'lost'; log(s, 'The Shrine Crystal shatters. Defeat.'); }
  else if (!heroes.length) { s.status = 'lost'; log(s, 'The banner falls. Defeat.'); }
  else if (s.objective === 'boss') {
    const boss = s.units.find((u) => u.boss);
    if (boss && boss.hp <= 0) { s.status = 'won'; log(s, `${boss.name} is defeated! Victory!`); }
    else if (!foes.length) { s.status = 'won'; log(s, 'Every foe is routed! Victory!'); }
  } else if (!foes.length) { s.status = 'won'; log(s, 'Every foe is routed! Victory!'); }
  if (s.status === 'won') {
    s.goldEarned += Math.round((60 + s.map.index * 12) * s.difficulty.reward);
    s.flawless = s.playerDeaths === 0;
  }
  return s.status;
}

function startActivation(s, unit) {
  unit.hasMoved = false; unit.hasActed = false; unit.prevPos = null;
  unit.moveLeft = effMove(unit);
  Object.keys(unit.cds).forEach((k) => { if (unit.cds[k] > 0) unit.cds[k]--; });
  if (unit.specialCd > 0) unit.specialCd--;
  const t = terrainAt(s, unit.x, unit.y);
  if (t.hazard && unit.hp > 0) { log(s, `${unit.name} suffers ${t.hazard} from the ${t.name.toLowerCase()}.`); applyDamage(s, null, unit, t.hazard, t.name); }
  if (t.heal && unit.hp > 0 && unit.hp < unit.maxHp) { log(s, `The shrine mends ${unit.name}.`); healUnit(s, unit, t.heal); }
  if (unit.statuses.poison) { log(s, `Poison bites ${unit.name} for 4.`); applyDamage(s, null, unit, 4, 'poison'); }
  if (unit.hp > 0 && unit.statuses.burn) { log(s, `Burn sears ${unit.name} for 5.`); applyDamage(s, null, unit, 5, 'burn'); }
  if (unit.hp > 0 && unit.statuses.regen) healUnit(s, unit, unit.statusPower.regen || 5);
  // Durations tick at the END of the bearer's activation (tickStatuses), so
  // "3 turns" covers 3 of the bearer's activations.
  unit.moveLeft = effMove(unit);
  checkEnd(s);
}

function startNext(s) {
  let guard = 0;
  while (s.status === 'playing' && guard++ < 300) {
    const nextId = s.queue.find((uid) => {
      const u = s.units.find((x) => x.uid === uid);
      return u && u.hp > 0 && !s.queueDone.has(uid);
    });
    if (nextId === undefined) {
      s.round++;
      if (s.objective === 'survive' && s.round > s.map.turns) {
        s.status = 'won'; s.flawless = s.playerDeaths === 0;
        s.goldEarned += Math.round((60 + s.map.index * 12) * s.difficulty.reward);
        log(s, `You held for ${s.map.turns} rounds! Victory!`);
        s.activeId = null; return;
      }
      buildQueue(s);
      log(s, `— Round ${s.round} — ${objectiveLine(s)}`);
      continue;
    }
    const unit = s.units.find((u) => u.uid === nextId);
    s.activeId = nextId;
    const stunned = !!unit.statuses.stun;
    startActivation(s, unit);
    if (s.status !== 'playing') return;
    if (unit.hp <= 0) { s.queueDone.add(nextId); continue; }
    if (stunned) {
      // The skipped activation consumes one stun turn even if the stun was
      // applied during the bearer's previous activation (fresh flag).
      unit.statuses.stun--; delete unit.statusFresh.stun;
      if (unit.statuses.stun <= 0) delete unit.statuses.stun;
      tickStatuses(unit, 'stun');
      log(s, `${unit.name} is stunned and loses the turn!`);
      emit(s, { type: 'status', x: unit.x, y: unit.y, text: 'STUNNED', color: '#ffe45e' });
      s.queueDone.add(nextId);
      continue;
    }
    return;
  }
}

function tickStatuses(unit, skipKey = null) {
  Object.keys(unit.statuses).forEach((k) => {
    if (k === skipKey) return;
    if (unit.statusFresh[k]) { delete unit.statusFresh[k]; return; } // applied this activation
    unit.statuses[k]--;
    if (unit.statuses[k] <= 0) { delete unit.statuses[k]; delete unit.statusFresh[k]; if (k === 'shield') unit.shield = 0; }
  });
}

export function endActivation(s) {
  const unit = activeUnit(s);
  if (unit) { tickStatuses(unit); s.queueDone.add(unit.uid); }
  if (s.status !== 'playing') { s.activeId = null; return; }
  startNext(s);
}

export function upcomingQueue(s, n = 10) {
  const out = [];
  const active = activeUnit(s);
  if (active) out.push(active);
  for (const uid of s.queue) {
    if (out.length >= n) break;
    if (uid === s.activeId || s.queueDone.has(uid)) continue;
    const u = s.units.find((x) => x.uid === uid);
    if (u && u.hp > 0) out.push(u);
  }
  return out;
}
