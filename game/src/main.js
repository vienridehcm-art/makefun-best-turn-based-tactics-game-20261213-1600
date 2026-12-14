// Starforge Tactics — entry point: screens, input, save data, enemy-turn
// pacing, and deterministic ?shot=cover|battle|boss|arsenal&seed=N staging
// for screenshots. All rules live in engine.js; all drawing in render.js.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, DIFFICULTIES } from './config.js';
import { CLASSES, ABILITY_BY_ID, DEFAULT_SQUAD } from './classes.js';
import { MAPS } from './maps.js';
import { ITEMS, ITEM_BY_ID } from './items.js';
import { EMPTY_STATS, earnedMedals } from './medals.js';
import {
  createBattle, activeUnit, endActivation, previewAttack, resolveAttack,
  useAbility, useItem, moveUnit, undoMove, unitAt, dist, effRange, log, terrainAt,
} from './engine.js';
import { aiTakeTurn } from './ai.js';
import { drawTitle, drawCampaign, drawArsenal, drawBattle, drawHelp, drawPause, drawEnd } from './render.js';
import { playSound, setMuted } from './sound-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotSeed = Number(params.get('seed') || 7);

const SAVE_KEY = 'starforge-tactics-v1';
function defaultSave() {
  return {
    unlocked: 0, cleared: [], gold: 220, squad: DEFAULT_SQUAD.slice(),
    inventory: { 'item-0': 3, 'item-1': 2, 'item-6': 2, 'item-12': 1, 'item-17': 1 },
    stats: { ...EMPTY_STATS }, difficulty: 'normal', muted: false, endlessBest: 0,
  };
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { ...defaultSave(), ...JSON.parse(raw) };
  } catch (e) { /* fresh save */ }
  return defaultSave();
}
const save = loadSave();
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
setMuted(save.muted);

const ui = {
  screen: 'title', save, buttons: [], time: 0, floaters: [],
  battle: null, battleParams: null, demo: null,
  inspectId: null, hoverTile: null, targeting: null, preview: null, itemMenu: false, itemPage: 0,
  help: false, pause: false, arsenalTab: 'classes', muted: save.muted,
  difficultyName: (DIFFICULTIES.find((d) => d.id === save.difficulty) || DIFFICULTIES[1]).name,
  newMedals: [], rewarded: false, enemyAt: 0, autoEndAt: 0, shotMode: !!shot,
};
function makeDemo() {
  const demo = createBattle({ mapIndex: 15, seed: shotSeed, squadIds: save.squad });
  const ranger = demo.units.find((u) => u.classId === 'ranger') || demo.units.find((u) => u.side === 'player');
  const foe = demo.units.filter((u) => u.side === 'enemy')[0];
  ranger.x = 4; ranger.y = 4; ranger.hasMoved = false; ranger.hasActed = false; ranger.prevPos = null;
  foe.x = 7; foe.y = 4; demo.grid[4][7] = 'forest';
  demo.queue = [ranger.uid, ...demo.queue.filter((id) => id !== ranger.uid)];
  demo.queueDone = new Set();
  demo.activeId = ranger.uid;
  return demo;
}
ui.demo = makeDemo();

function drainEvents() {
  const s = ui.battle;
  if (!s) return;
  for (const ev of s.events.splice(0)) {
    if (ev.text) ui.floaters.push({ x: ev.x, y: ev.y, text: ev.text, color: ev.color, born: ui.time, big: ev.type === 'phase' || ev.type === 'crit' });
    if (['hit', 'crit', 'miss', 'heal', 'aoe', 'death', 'phase', 'move', 'teleport', 'summon'].includes(ev.type)) {
      playSound(ev.type === 'teleport' || ev.type === 'summon' ? 'heal' : ev.type);
    }
  }
  ui.floaters = ui.floaters.filter((f) => ui.time - f.born < 1200);
  if (s.log.length) statusEl.textContent = s.log[s.log.length - 1];
}

function startBattle(mapIndex, mode, seed, wave = 1) {
  ui.battleParams = { mapIndex, mode, seed, wave };
  ui.battle = createBattle({
    mapIndex, mode, seed, wave, difficulty: save.difficulty,
    squadIds: save.squad, inventory: save.inventory,
  });
  ui.screen = 'battle';
  ui.inspectId = null; ui.targeting = null; ui.preview = null; ui.itemMenu = false;
  ui.pause = false; ui.rewarded = false; ui.newMedals = [];
  ui.enemyAt = ui.time + 600; ui.autoEndAt = 0;
  drainEvents();
  playSound('select');
}

function rewardBattle() {
  const s = ui.battle;
  if (!s || ui.rewarded || s.status === 'playing') return;
  ui.rewarded = true;
  const before = new Set(earnedMedals(save.stats).map((m) => m.id));
  save.gold += s.goldEarned;
  for (const k of Object.keys(s.stats)) save.stats[k] = (save.stats[k] || 0) + s.stats[k];
  if (s.status === 'won') {
    save.stats.wins++;
    if (s.flawless) save.stats.flawless++;
    if (s.mode === 'campaign') {
      if (!save.cleared.includes(s.map.index)) { save.cleared.push(s.map.index); save.stats.mapsCleared = save.cleared.length; }
      save.unlocked = Math.max(save.unlocked, Math.min(23, s.map.index + 1));
    }
    if (s.mode === 'endless') {
      save.stats.endlessWaves++;
      save.endlessBest = Math.max(save.endlessBest, s.wave);
    }
    playSound('win');
  } else playSound('lose');
  save.inventory = { ...s.inventory };
  ui.newMedals = earnedMedals(save.stats).filter((m) => !before.has(m.id));
  persist();
}

function afterAction() {
  drainEvents();
  save.inventory = { ...ui.battle.inventory };
  persist();
  const active = activeUnit(ui.battle);
  if (ui.battle.status === 'playing' && active && active.hasActed) ui.autoEndAt = ui.time + 650;
}

function setTargeting(t) { ui.targeting = t; ui.preview = null; ui.itemMenu = false; playSound('select'); }

function abilityTargeting(ab) {
  const active = activeUnit(ui.battle);
  if (ab.range === 0) { // self / aura skills resolve immediately
    if (useAbility(ui.battle, active, ab.id, { x: active.x, y: active.y })) afterAction();
    return;
  }
  const friendly = ['heal', 'buff', 'shield', 'cleanse', 'teleport', 'summon'].includes(ab.kind);
  const range = ab.range + (ab.range > 1 && terrainAt(ui.battle, active.x, active.y).elev ? 1 : 0);
  setTargeting({ type: 'ability', id: ab.id, label: `${ab.name} (range ${range})`, range, aoe: ab.aoe, friendly });
}

function itemTargeting(item) {
  const active = activeUnit(ui.battle);
  if (item.allAllies || item.selfOnly || item.kind === 'healAll') {
    if (useItem(ui.battle, active, item.id, { x: active.x, y: active.y })) afterAction();
    return;
  }
  const friendly = !['aoe'].includes(item.kind);
  setTargeting({ type: 'item', id: item.id, label: `${item.name} (range ${item.range})`, range: item.range, aoe: item.aoe, friendly });
}

function feedback(s, msg) { log(s, msg); statusEl.textContent = msg; playSound('miss'); }

function boardClick(x, y) {
  const s = ui.battle;
  if (!s || s.status !== 'playing' || ui.pause || ui.help) return;
  const active = activeUnit(s);
  const clicked = unitAt(s, x, y);
  if (ui.preview) return;
  if (ui.targeting && active && active.side === 'player') {
    const t = ui.targeting;
    if (t.type === 'attack') {
      if (clicked && clicked.side === 'enemy' && dist(active, clicked) <= effRange(s, active)) {
        ui.preview = { att: active, def: clicked, pv: previewAttack(s, active, clicked), ability: null };
        ui.targeting = null; playSound('select');
      } else if (clicked && clicked.side === 'enemy') {
        feedback(s, `Out of range — ${active.name} reaches ${effRange(s, active)}, ${clicked.name} is ${dist(active, clicked)} tiles away.`);
      }
      return;
    }
    if (t.type === 'ability') {
      const ab = ABILITY_BY_ID[t.id];
      const d = Math.abs(x - active.x) + Math.abs(y - active.y);
      if (d > t.range) {
        feedback(s, `${ab.name} is out of range — range ${t.range}, target is ${d} tiles away.`);
        return;
      }
      if (['dmg', 'debuff', 'drain'].includes(ab.kind)) {
        if (clicked && clicked.side === 'enemy') {
          ui.preview = { att: active, def: clicked, pv: previewAttack(s, active, clicked, ab), ability: ab };
          ui.targeting = null; playSound('select');
        } else feedback(s, `${ab.name} needs an enemy target.`);
        return;
      }
      if (useAbility(s, active, ab.id, { x, y })) { ui.targeting = null; afterAction(); }
      else feedback(s, `${ab.name} cannot target that tile.`);
      return;
    }
    if (t.type === 'item') {
      const item = ITEM_BY_ID[t.id];
      const d = Math.abs(x - active.x) + Math.abs(y - active.y);
      if (d > item.range) {
        feedback(s, `${item.name} is out of range — range ${item.range}, target is ${d} tiles away. Item not used.`);
        return;
      }
      if (useItem(s, active, item.id, { x, y })) { ui.targeting = null; afterAction(); }
      else feedback(s, `${item.name} cannot target that tile. Item not used.`);
      return;
    }
  }
  if (active && active.side === 'player' && !active.hasActed) {
    if (clicked && clicked.side === 'enemy' && dist(active, clicked) <= effRange(s, active)) {
      ui.preview = { att: active, def: clicked, pv: previewAttack(s, active, clicked), ability: null };
      ui.inspectId = clicked.uid; playSound('select');
      return;
    }
    if (!clicked && !active.hasMoved && moveUnit(s, active, x, y)) {
      ui.inspectId = active.uid; afterAction();
      return;
    }
  }
  if (clicked) { ui.inspectId = clicked.uid; playSound('select'); }
}

function dispatch(id, data) {
  const s = ui.battle;
  const active = s ? activeUnit(s) : null;
  switch (id) {
    case 'goto-title': ui.screen = 'title'; ui.pause = false; ui.demo = makeDemo(); break;
    case 'goto-campaign': ui.screen = 'campaign'; ui.pause = false; break;
    case 'goto-arsenal': ui.screen = 'arsenal'; ui.pause = false; break;
    case 'toggle-help': ui.help = !ui.help; break;
    case 'toggle-pause': if (ui.screen === 'battle') ui.pause = !ui.pause; break;
    case 'toggle-sound':
      save.muted = !save.muted; ui.muted = save.muted; setMuted(save.muted); persist();
      if (!save.muted) playSound('select');
      break;
    case 'cycle-difficulty': {
      const i = DIFFICULTIES.findIndex((d) => d.id === save.difficulty);
      const next = DIFFICULTIES[(i + 1) % DIFFICULTIES.length];
      save.difficulty = next.id; ui.difficultyName = next.name; persist(); playSound('select');
      break;
    }
    case 'start-campaign-map': startBattle(data, 'campaign', MAPS[data].seed); break;
    case 'start-skirmish': {
      const seed = Math.floor(Math.random() * 900000) + 1000;
      startBattle(seed % 24, 'skirmish', seed);
      log(ui.battle, `Skirmish seed ${seed} — same seed, same battle.`);
      break;
    }
    case 'start-daily': {
      const now = new Date();
      const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
      startBattle(seed % 24, 'daily', seed);
      log(ui.battle, `Daily seed ${seed}.`);
      break;
    }
    case 'start-endless': startBattle(0, 'endless', 777, 1); break;
    case 'next-wave': {
      const wave = s.wave + 1;
      const routMaps = [0, 4, 9, 12, 16, 22]; // one per realm, Frostmere included
      startBattle(routMaps[(wave - 1) % routMaps.length], 'endless', 777 + wave * 31, wave);
      break;
    }
    case 'next-map': startBattle(Math.min(23, s.map.index + 1), 'campaign', MAPS[Math.min(23, s.map.index + 1)].seed); break;
    case 'restart-battle': {
      const p = ui.battleParams;
      startBattle(p.mapIndex, p.mode, p.seed, p.wave);
      break;
    }
    case 'arsenal-tab': ui.arsenalTab = data; playSound('select'); break;
    case 'toggle-squad': {
      const i = save.squad.indexOf(data);
      if (i >= 0) { if (save.squad.length > 3) save.squad.splice(i, 1); }
      else if (save.squad.length < 6) save.squad.push(data);
      persist(); playSound('select');
      break;
    }
    case 'buy-item': {
      const item = ITEM_BY_ID[data];
      if (save.gold >= item.price) {
        save.gold -= item.price;
        save.inventory[item.id] = (save.inventory[item.id] || 0) + 1;
        persist(); playSound('coin');
      } else playSound('miss');
      break;
    }
    case 'target-attack':
      if (active) setTargeting({ type: 'attack', label: 'Attack', range: effRange(s, active), aoe: 0, friendly: false });
      break;
    case 'target-ability': abilityTargeting(ABILITY_BY_ID[data]); break;
    case 'open-items': ui.itemMenu = true; ui.itemPage = 0; ui.targeting = null; playSound('select'); break;
    case 'item-page': ui.itemPage = Math.max(0, (ui.itemPage || 0) + data); playSound('select'); break;
    case 'cancel-targeting': ui.targeting = null; playSound('select'); break;
    case 'close-items': ui.itemMenu = false; break;
    case 'use-item': itemTargeting(ITEM_BY_ID[data]); break;
    case 'undo-move': if (active && undoMove(s, active)) afterAction(); break;
    case 'wait':
      if (active && active.side === 'player' && s.status === 'playing') {
        log(s, `${active.name} ends the turn.`);
        ui.targeting = null; ui.preview = null;
        endActivation(s); drainEvents();
        ui.enemyAt = ui.time + 550;
      }
      break;
    case 'confirm-preview': {
      const { att, def, ability } = ui.preview;
      ui.preview = null;
      if (ability) useAbility(s, att, ability.id, { x: def.x, y: def.y });
      else { resolveAttack(s, att, def); att.hasActed = true; att.hasMoved = true; }
      afterAction();
      break;
    }
    case 'cancel-preview': ui.preview = null; playSound('select'); break;
    default: break;
  }
}

function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (1280 / rect.width),
    y: (ev.clientY - rect.top) * (720 / rect.height),
  };
}
canvas.addEventListener('pointermove', (ev) => {
  const p = canvasPos(ev);
  const tx = Math.floor((p.x - BOARD_X) / TILE), ty = Math.floor((p.y - BOARD_Y) / TILE);
  ui.hoverTile = ui.screen === 'battle' && tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS ? { x: tx, y: ty } : null;
});
canvas.addEventListener('pointerdown', (ev) => {
  const p = canvasPos(ev);
  const btn = [...ui.buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { dispatch(btn.id, btn.data); return; }
  if (ui.screen === 'battle' && !ui.help && !ui.pause) {
    const tx = Math.floor((p.x - BOARD_X) / TILE), ty = Math.floor((p.y - BOARD_Y) / TILE);
    if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) boardClick(tx, ty);
  }
});
window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'm') dispatch('toggle-sound');
  else if (key === 'h') dispatch('toggle-help');
  else if (key === 'escape') {
    if (ui.preview) ui.preview = null;
    else if (ui.targeting) ui.targeting = null;
    else if (ui.itemMenu) ui.itemMenu = false;
    else if (ui.help) ui.help = false;
    else dispatch('toggle-pause');
  } else if (ui.itemMenu && (key === 'arrowright' || key === 'arrowleft')) {
    dispatch('item-page', key === 'arrowright' ? 1 : -1);
  } else if (ui.screen === 'battle' && ui.battle && ui.battle.status === 'playing' && !ui.pause && !ui.help) {
    const active = activeUnit(ui.battle);
    if (key === 'enter' && ui.preview) dispatch('confirm-preview');
    else if ((key === 'e' || key === ' ') && !ui.preview) { ev.preventDefault(); dispatch('wait'); }
    else if (key === 'u') dispatch('undo-move');
    else if (key === 'a') dispatch('target-attack');
    else if (key === 'i') dispatch('open-items');
    else if (['1', '2', '3', '4', '5'].includes(key) && active && active.side === 'player' && !active.hasActed) {
      const ab = ABILITY_BY_ID[active.abilities[Number(key) - 1]];
      if (ab && (active.cds[ab.id] || 0) <= 0) abilityTargeting(ab);
    }
  }
});

// ---------- screenshot staging ----------
function stageShot() {
  if (!shot) return;
  // One staging state for every shot: same gold, cleared maps, medals, squad.
  save.gold = 640;
  save.cleared = [0, 1, 2, 3, 4, 5, 6, 7];
  save.squad = DEFAULT_SQUAD.slice();
  save.stats = { ...EMPTY_STATS, wins: 14, kills: 420, bosses: 5, crits: 130, heals: 1600, mapsCleared: 8, flawless: 4, abilitiesUsed: 520, itemsUsed: 55, damageDealt: 16000, endlessWaves: 4 };
  save.inventory = { 'item-1': 4, 'item-6': 3, 'item-17': 2 };
  if (shot === 'cover') {
    ui.screen = 'title';
    ui.demo = makeDemo();
  } else if (shot === 'items') {
    ui.screen = 'arsenal'; ui.arsenalTab = 'items';
  } else if (shot === 'itemmenu') {
    startBattle(0, 'campaign', shotSeed);
    const s = ui.battle;
    s.inventory = Object.fromEntries(ITEMS.map((i) => [i.id, 2]));
    const knight = s.units.find((u) => u.classId === 'knight');
    s.queue = [knight.uid, ...s.queue.filter((id) => id !== knight.uid)];
    s.queueDone = new Set(); s.activeId = knight.uid;
    ui.inspectId = knight.uid; ui.itemMenu = true; ui.itemPage = 0;
  } else if (shot === 'battle') {
    startBattle(Math.min(23, Math.max(0, Number(params.get('map') || 0))), 'campaign', shotSeed);
    const s = ui.battle;
    const ranger = s.units.find((u) => u.classId === 'ranger');
    const foe = s.units.filter((u) => u.side === 'enemy')[0];
    ranger.x = 4; ranger.y = 4; ranger.hasMoved = false; ranger.hasActed = false; ranger.prevPos = null;
    foe.x = 7; foe.y = 4;
    s.grid[4][7] = 'forest';
    s.queue = [ranger.uid, ...s.queue.filter((id) => id !== ranger.uid)];
    s.queueDone = new Set();
    s.activeId = ranger.uid;
    ui.inspectId = ranger.uid;
    ui.hoverTile = { x: 7, y: 4 };
    ui.preview = { att: ranger, def: foe, pv: previewAttack(s, ranger, foe), ability: null };
    log(s, 'Ranger lines up a shot through the forest — cover -20%.');
    log(s, 'Preview every strike: hit %, damage, crit, counterattack.');
  } else if (shot === 'boss') {
    startBattle(3, 'campaign', shotSeed);
    const s = ui.battle;
    const boss = s.units.find((u) => u.boss);
    const mage = s.units.find((u) => u.classId === 'pyromancer');
    boss.hp = Math.round(boss.maxHp * 0.44); boss.phase = 2; boss.atk += 5; boss.spd += 2;
    boss.x = 8; boss.y = 4; boss.statuses.burn = 2;
    mage.x = 5; mage.y = 4; mage.hasMoved = false; mage.hasActed = false;
    const knight = s.units.find((u) => u.classId === 'knight');
    knight.x = 7; knight.y = 3; knight.shield = 14; knight.statuses.shield = 2;
    const cleric = s.units.find((u) => u.classId === 'cleric');
    cleric.x = 4; cleric.y = 6; cleric.statuses.regen = 2;
    s.queue = [mage.uid, boss.uid, ...s.queue.filter((id) => id !== mage.uid && id !== boss.uid)];
    s.queueDone = new Set();
    s.activeId = mage.uid;
    ui.inspectId = mage.uid;
    ui.hoverTile = { x: 8, y: 4 };
    ui.targeting = { type: 'ability', id: 'pyromancer-1', label: 'Fireball (range 3)', range: 3, aoe: 1, friendly: false, tile: { x: 8, y: 4 } };
    log(s, 'Embermaw ENRAGES at half health — PHASE 2!');
    log(s, 'Pyromancer aims Fireball: orange tiles are the blast radius.');
  } else if (shot === 'arsenal') {
    ui.screen = 'arsenal'; ui.arsenalTab = 'classes';
  }
}
stageShot();

// ---------- main loop ----------
function frame(now) {
  ui.time = now;
  const s = ui.battle;
  if (s && ui.screen === 'battle' && !ui.shotMode && !ui.pause && !ui.help) {
    if (s.status === 'playing') {
      const active = activeUnit(s);
      if (active && active.side === 'enemy' && now >= ui.enemyAt) {
        aiTakeTurn(s, active);
        endActivation(s);
        drainEvents();
        ui.enemyAt = now + 720;
        ui.inspectId = activeUnit(s) ? activeUnit(s).uid : null;
      } else if (active && active.side === 'player' && active.hasActed && ui.autoEndAt && now >= ui.autoEndAt) {
        ui.autoEndAt = 0;
        endActivation(s);
        drainEvents();
        ui.enemyAt = now + 550;
        ui.inspectId = activeUnit(s) ? activeUnit(s).uid : null;
      }
    } else rewardBattle();
  }
  ui.buttons = [];
  if (ui.screen === 'title') drawTitle(ctx, ui);
  else if (ui.screen === 'campaign') drawCampaign(ctx, ui);
  else if (ui.screen === 'arsenal') drawArsenal(ctx, ui);
  else if (ui.screen === 'battle' && s) {
    drawBattle(ctx, ui);
    if (s.status !== 'playing') drawEnd(ctx, ui);
    else if (ui.pause) drawPause(ctx, ui);
  }
  if (ui.help) drawHelp(ctx, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
