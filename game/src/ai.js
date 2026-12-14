// Enemy AI (and the selftest's player bot — same brain, both sides).
// Behaviour archetypes choose targets differently: assassins hunt the back
// line, brutes charge the nearest, artillery kites at max range, supports
// heal, tanks hold cover, lurkers go for the crystal. Positioning scores
// cover, high ground, flanking and hazard avoidance, so terrain matters.
import {
  aliveUnits, reachableTiles, previewAttack, resolveAttack, useAbility, useItem,
  moveUnit, terrainAt, dist, effRange, summonAdds, applyDamage, log,
} from './engine.js';
import { ABILITY_BY_ID } from './classes.js';

function chooseTarget(s, unit, foes) {
  const crystal = foes.find((u) => u.crystal);
  if (crystal && (unit.behaviour === 'lurker' || unit.behaviour === 'charger')) return crystal;
  const sorted = foes.slice();
  switch (unit.behaviour) {
    case 'assassin': // hunt fragile back-liners
      sorted.sort((a, b) => (a.range > 1 ? 0 : 1) - (b.range > 1 ? 0 : 1) || a.hp - b.hp); break;
    case 'mage': case 'skirmisher':
      sorted.sort((a, b) => a.hp - b.hp); break;
    case 'artillery': // prefer targets it can already reach
      sorted.sort((a, b) => Math.abs(dist(unit, a) - unit.range) - Math.abs(dist(unit, b) - unit.range)); break;
    default: // brute, tank, charger, support, player bot: nearest, then weakest
      sorted.sort((a, b) => dist(unit, a) - dist(unit, b) || a.hp - b.hp);
  }
  return sorted[0];
}

function tileScore(s, unit, tile, target) {
  const t = terrainAt(s, tile.x, tile.y);
  const d = Math.abs(tile.x - target.x) + Math.abs(tile.y - target.y);
  const range = unit.range + (unit.range > 1 && t.elev ? 1 : 0);
  let score = -d * 3 + t.cover * 0.25 + t.def * 2 + (t.elev ? 4 : 0) - t.hazard * 3 + (t.heal ? 3 : 0);
  if (d <= range) {
    score += 60;
    if (unit.range > 1) score -= Math.abs(d - range) * 4; // kite at max range
    if (d === 1 && unit.range === 1) {
      const flank = aliveUnits(s, unit.side).some((u) => u.uid !== unit.uid && dist(u, target) === 1);
      if (flank) score += 8;
    }
  }
  // Do not end adjacent to many foes when fragile.
  const adjacentFoes = aliveUnits(s).filter((u) => u.side !== unit.side
    && Math.abs(u.x - tile.x) + Math.abs(u.y - tile.y) === 1).length;
  if (unit.hp < unit.maxHp * 0.4) score -= adjacentFoes * 6;
  return score;
}

export function aiTakeTurn(s, unit) {
  if (!unit || unit.hp <= 0 || s.status !== 'playing') return;
  const foes = aliveUnits(s).filter((u) => u.side !== unit.side);
  if (!foes.length) return;

  // Boss special actions.
  if (unit.boss && unit.specialCd <= 0) {
    const near = foes.filter((f) => dist(unit, f) <= 2);
    if (unit.special === 'nova' && near.length >= 2) {
      const novaDmg = Math.max(4, unit.atk - 4);
      log(s, `${unit.name} unleashes a star nova (radius 2) for ${novaDmg} damage to each hero caught!`);
      s.events.push({ type: 'aoe', x: unit.x, y: unit.y, text: '✸', color: '#ff9ff3', radius: 2 });
      near.forEach((f) => { log(s, `Nova blasts ${f.name} for ${novaDmg}.`); applyDamage(s, unit, f, novaDmg, 'the nova'); });
      unit.specialCd = 3; unit.hasActed = true; unit.hasMoved = true;
      return;
    }
    if (unit.special === 'summon' && aliveUnits(s, unit.side).length <= 5) {
      summonAdds(s, unit, 2);
      log(s, `${unit.name} summons reinforcements!`);
      unit.specialCd = 4; unit.hasActed = true; unit.hasMoved = true;
      return;
    }
    if (unit.special === 'teleport') {
      const prey = foes.filter((f) => !f.crystal).sort((a, b) => a.hp - b.hp)[0];
      if (prey && dist(unit, prey) > 2) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = prey.x + dx, y = prey.y + dy;
          if (x >= 0 && y >= 0 && x < 12 && y < 9 && terrainAt(s, x, y).cost < 99
              && !aliveUnits(s).some((u) => u.x === x && u.y === y)) {
            unit.x = x; unit.y = y; unit.hasMoved = true;
            log(s, `${unit.name} blinks beside ${prey.name}!`);
            break;
          }
        }
      }
    }
  }

  // Supports heal first.
  const healAb = unit.abilities.map((id) => ABILITY_BY_ID[id])
    .find((a) => a && a.kind === 'heal' && (unit.cds[a.id] || 0) <= 0);
  const hurtAlly = aliveUnits(s, unit.side).filter((u) => !u.crystal && u.hp < u.maxHp * 0.62)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  if (healAb && hurtAlly && (unit.role === 'support' || unit.behaviour === 'support')) {
    if (dist(unit, hurtAlly) > healAb.range) moveToward(s, unit, hurtAlly);
    if (dist(unit, hurtAlly) <= healAb.range && useAbility(s, unit, healAb.id, hurtAlly)) return;
  }
  // Cultist-style supports mend their own side with a basic heal.
  if (unit.behaviour === 'support' && hurtAlly && hurtAlly.uid !== unit.uid && dist(unit, hurtAlly) <= 2) {
    hurtAlly.hp = Math.min(hurtAlly.maxHp, hurtAlly.hp + 10);
    s.events.push({ type: 'heal', x: hurtAlly.x, y: hurtAlly.y, text: '+10', color: '#7be495' });
    log(s, `${unit.name} mends ${hurtAlly.name} for 10.`);
    unit.hasActed = true; unit.hasMoved = true;
    return;
  }

  // Desperate player bot drinks a potion.
  if (unit.side === 'player' && unit.hp < unit.maxHp * 0.3) {
    const potion = Object.keys(s.inventory).find((id) => s.inventory[id] > 0 && (id === 'item-0' || id === 'item-1' || id === 'item-23'));
    if (potion && useItem(s, unit, potion, unit)) return;
  }

  const target = chooseTarget(s, unit, foes);
  if (!target) return;
  moveToward(s, unit, target);

  // Act: best ready skill, else basic attack.
  const foesNow = aliveUnits(s).filter((u) => u.side !== unit.side);
  const inRange = foesNow.filter((f) => dist(unit, f) <= effRange(s, unit))
    .sort((a, b) => (previewAttack(s, unit, b).lethal ? 1 : 0) - (previewAttack(s, unit, a).lethal ? 1 : 0) || a.hp - b.hp);
  const skills = unit.abilities.map((id) => ABILITY_BY_ID[id])
    .filter((a) => a && (unit.cds[a.id] || 0) <= 0);
  const aoeSkill = skills.find((a) => a.kind === 'aoe');
  if (aoeSkill) {
    // Find a blast centre catching at least 2 foes.
    let best = null;
    for (const f of foesNow) {
      if (dist(unit, f) > aoeSkill.range) continue;
      const caught = foesNow.filter((o) => Math.abs(o.x - f.x) + Math.abs(o.y - f.y) <= aoeSkill.aoe).length;
      if (caught >= 2 && (!best || caught > best.caught)) best = { tile: f, caught };
    }
    if (best && useAbility(s, unit, aoeSkill.id, best.tile)) return;
  }
  const dmgSkill = skills.filter((a) => ['dmg', 'debuff', 'drain'].includes(a.kind))
    .sort((a, b) => b.power - a.power)
    .find((a) => inRange.some((f) => dist(unit, f) <= a.range));
  if (dmgSkill) {
    const victim = inRange.find((f) => dist(unit, f) <= dmgSkill.range) || inRange[0];
    if (victim && useAbility(s, unit, dmgSkill.id, victim)) return;
  }
  const summonSkill = skills.find((a) => a.kind === 'summon');
  if (summonSkill && aliveUnits(s, unit.side).length < 8) {
    const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: unit.x + dx, y: unit.y + dy }))
      .find((p) => p.x >= 0 && p.y >= 0 && p.x < 12 && p.y < 9 && terrainAt(s, p.x, p.y).cost < 99
        && !aliveUnits(s).some((u) => u.x === p.x && u.y === p.y));
    if (spot && dist(unit, target) > effRange(s, unit) && useAbility(s, unit, summonSkill.id, spot)) return;
  }
  if (inRange.length) {
    resolveAttack(s, unit, inRange[0]);
    unit.hasActed = true; unit.hasMoved = true;
    return;
  }
  log(s, `${unit.name} holds position.`);
  unit.hasActed = true;
}

function moveToward(s, unit, target) {
  if (unit.hasMoved) return;
  const candidates = [{ x: unit.x, y: unit.y }, ...reachableTiles(s, unit)];
  let best = candidates[0], bestScore = tileScore(s, unit, best, target);
  for (const tile of candidates) {
    const sc = tileScore(s, unit, tile, target);
    if (sc > bestScore) { bestScore = sc; best = tile; }
  }
  if (best.x !== unit.x || best.y !== unit.y) moveUnit(s, unit, best.x, best.y);
  else unit.hasMoved = true;
}
