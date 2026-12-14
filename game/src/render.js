// All canvas drawing: terrain, units (silhouette + weapon per class/family),
// range overlays, initiative bar, damage preview, and every screen.
// Buttons are registered into ui.buttons each frame; main.js dispatches clicks.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, TERRAIN, COUNTS_LINE, STATUS_INFO, statusLabel } from './config.js';
import { CLASSES, ABILITY_BY_ID } from './classes.js';
import { MAPS, REALMS, OBJECTIVE_TEXT } from './maps.js';
import { ITEMS, ITEM_BY_ID } from './items.js';
import { MEDALS, earnedMedals } from './medals.js';
import { activeUnit, upcomingQueue, reachableTiles, attackTiles, terrainAt, unitAt, objectiveLine, effAtk, effDef, effMove, effRange, previewAbilityAoE, previewItemAoE, previewTeleportStrike } from './engine.js';

export const tileCenter = (x, y, ox = BOARD_X, oy = BOARD_Y) => ({ cx: ox + x * TILE + TILE / 2, cy: oy + y * TILE + TILE / 2 });

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size = 14, color = '#f2ead8', align = 'left', bold = false) {
  ctx.fillStyle = color; ctx.font = `${bold ? '700 ' : ''}${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function button(ctx, ui, x, y, w, h, label, id, opts = {}) {
  const dis = !!opts.disabled;
  ctx.fillStyle = dis ? '#3a3f4d' : opts.primary ? '#c9862a' : opts.danger ? '#8c3a2a' : '#2e3a52';
  rr(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffd166' : '#5a6b8c'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2, opts.size || 15, dis ? '#8a8f9d' : '#ffffff', 'center', true);
  if (!dis) ui.buttons.push({ x, y, w, h, id, data: opts.data });
}
// Shrink-to-fit single line (ellipsis only as a last resort).
function textFit(ctx, str, x, y, maxW, size = 14, color = '#f2ead8', align = 'left', bold = false) {
  let sz = size;
  ctx.font = `${bold ? '700 ' : ''}${sz}px system-ui, sans-serif`;
  while (ctx.measureText(str).width > maxW && sz > 10) {
    sz -= 0.5;
    ctx.font = `${bold ? '700 ' : ''}${sz}px system-ui, sans-serif`;
  }
  let out = str;
  while (ctx.measureText(out).width > maxW && out.length > 4) out = out.slice(0, -2) + '…';
  text(ctx, out, x, y, sz, color, align, bold);
  return sz;
}
function wrapLines(ctx, str, maxW, size, bold = false) {
  ctx.font = `${bold ? '700 ' : ''}${size}px system-ui, sans-serif`;
  const lines = [];
  let line = '';
  for (const word of str.split(' ')) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width <= maxW || !line) line = trial;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}
// Wrapped text that shrinks until it fits maxLines — never truncates.
function textWrap(ctx, str, x, y, maxW, size, lineH, color, bold = false, maxLines = 2, align = 'left') {
  let sz = size, lines = wrapLines(ctx, str, maxW, sz, bold);
  while (lines.length > maxLines && sz > 8.5) { sz -= 0.5; lines = wrapLines(ctx, str, maxW, sz, bold); }
  lines.slice(0, maxLines).forEach((line, i) => text(ctx, line, x, y + i * lineH, sz, color, align, bold));
  return lines.length;
}
// Item menu pagination: every carried kind is reachable, 12 per page.
export function itemMenuPage(owned, page, perPage = 12) {
  const pages = Math.max(1, Math.ceil(owned.length / perPage));
  const p = Math.max(0, Math.min(pages - 1, page || 0));
  return { items: owned.slice(p * perPage, p * perPage + perPage), page: p, pages };
}
function panel(ctx, x, y, w, h, fill = 'rgba(18,22,36,0.92)') {
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#46557a'; ctx.lineWidth = 1.5; ctx.stroke();
}

// ---------- terrain ----------
function drawTile(ctx, key, x, y, ox, oy, realmTint) {
  const t = TERRAIN[key];
  const px = ox + x * TILE, py = oy + y * TILE;
  ctx.fillStyle = (x + y) % 2 ? t.color : t.dark;
  ctx.fillRect(px, py, TILE, TILE);
  if (realmTint && (key === 'plain' || key === 'road')) {
    ctx.fillStyle = realmTint; ctx.globalAlpha = 0.16; ctx.fillRect(px, py, TILE, TILE); ctx.globalAlpha = 1;
  }
  const cx = px + TILE / 2, cy = py + TILE / 2;
  ctx.save();
  if (key === 'forest') {
    for (const [dx, dy, s] of [[-13, 6, 15], [12, 8, 17], [0, -8, 19]]) {
      ctx.fillStyle = '#5a3d22'; ctx.fillRect(cx + dx - 2, cy + dy + s * 0.5, 4, 7);
      ctx.fillStyle = '#265c2a';
      ctx.beginPath(); ctx.moveTo(cx + dx, cy + dy - s); ctx.lineTo(cx + dx - s * 0.62, cy + dy + s * 0.62); ctx.lineTo(cx + dx + s * 0.62, cy + dy + s * 0.62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#35753a';
      ctx.beginPath(); ctx.moveTo(cx + dx, cy + dy - s); ctx.lineTo(cx + dx - s * 0.4, cy + dy + s * 0.2); ctx.lineTo(cx + dx + s * 0.4, cy + dy + s * 0.2); ctx.closePath(); ctx.fill();
    }
  } else if (key === 'hill') {
    ctx.fillStyle = '#c4a06a';
    ctx.beginPath(); ctx.moveTo(px + 6, py + TILE - 8); ctx.quadraticCurveTo(cx, py + 4, px + TILE - 6, py + TILE - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8d8b0';
    ctx.beginPath(); ctx.moveTo(cx - 9, py + 20); ctx.quadraticCurveTo(cx, py + 6, cx + 9, py + 20); ctx.quadraticCurveTo(cx, py + 15, cx - 9, py + 20); ctx.fill();
  } else if (key === 'water') {
    ctx.strokeStyle = 'rgba(220,245,255,0.75)'; ctx.lineWidth = 2;
    for (const dy of [-12, 0, 12]) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) { const wx = px + 7 + i * 10, wy = cy + dy + (i % 2 ? -3 : 3); i ? ctx.lineTo(wx, wy) : ctx.moveTo(wx, wy); }
      ctx.stroke();
    }
  } else if (key === 'wall') {
    ctx.fillStyle = '#6e7285'; ctx.fillRect(px + 3, py + 6, TILE - 6, TILE - 12);
    ctx.fillStyle = '#83879b';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 5 + i * 12, py + 2, 8, 9);
    ctx.strokeStyle = '#454957'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 3, py + 6, TILE - 6, TILE - 12);
    ctx.beginPath(); ctx.moveTo(px + 3, cy); ctx.lineTo(px + TILE - 3, cy); ctx.stroke();
  } else if (key === 'lava') {
    ctx.fillStyle = '#ff8a3d';
    for (const [dx, dy, r] of [[-12, -8, 9], [10, 2, 12], [-4, 14, 8]]) { ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#ffd166';
    for (const [dx, dy, r] of [[-12, -8, 4], [10, 2, 5], [-4, 14, 3]]) { ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, 7); ctx.fill(); }
  } else if (key === 'fort') {
    ctx.fillStyle = '#a8abc0'; ctx.fillRect(px + 8, py + 12, TILE - 16, TILE - 20);
    ctx.fillStyle = '#c4c7da';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 9 + i * 13, py + 6, 8, 9);
    ctx.fillStyle = '#46557a'; ctx.fillRect(cx - 5, cy + 2, 10, 14);
    text(ctx, '⚑', cx, py + 2, 13, '#ffd166', 'center', true);
  } else if (key === 'shrine') {
    ctx.fillStyle = '#f2e6c9';
    ctx.fillRect(px + 10, py + 14, 6, 28); ctx.fillRect(px + TILE - 16, py + 14, 6, 28);
    ctx.fillRect(px + 7, py + 9, TILE - 14, 6);
    text(ctx, '✦', cx, cy + 4, 22, '#e8b64c', 'center', true);
  } else if (key === 'swamp') {
    ctx.strokeStyle = '#3f5a34'; ctx.lineWidth = 2.5;
    for (const dx of [-16, -5, 7, 17]) { ctx.beginPath(); ctx.moveTo(cx + dx, py + TILE - 6); ctx.quadraticCurveTo(cx + dx + 3, cy, cx + dx - 2, py + 12); ctx.stroke(); }
    ctx.fillStyle = 'rgba(140,200,160,0.5)'; ctx.beginPath(); ctx.ellipse(cx, cy + 12, 16, 6, 0, 0, 7); ctx.fill();
  } else if (key === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
    for (const [dx, dy] of [[-14, -10], [12, 6], [-2, 14]]) {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.moveTo(cx + dx - Math.cos(a) * 6, cy + dy - Math.sin(a) * 6); ctx.lineTo(cx + dx + Math.cos(a) * 6, cy + dy + Math.sin(a) * 6); }
      ctx.stroke();
    }
  } else if (key === 'sand') {
    ctx.fillStyle = 'rgba(160,125,60,0.55)';
    for (const [dx, dy] of [[-14, -8], [8, -14], [14, 10], [-8, 14], [0, 0]]) { ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 2.4, 0, 7); ctx.fill(); }
  } else if (key === 'road') {
    ctx.fillStyle = 'rgba(255,246,220,0.6)';
    ctx.fillRect(px + 6, cy - 2, 12, 4); ctx.fillRect(px + TILE - 18, cy - 2, 12, 4);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,14,24,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ---------- units ----------
function drawWeapon(ctx, weapon, cx, cy, s, accent) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.strokeStyle = '#e8ecf4'; ctx.fillStyle = '#e8ecf4'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const hx = 13, hy = 2; // hand
  if (weapon === 'sword' || weapon === 'katana') {
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 13, hy - 17); ctx.stroke();
    ctx.strokeStyle = accent; ctx.beginPath(); ctx.moveTo(hx - 4, hy + 3); ctx.lineTo(hx + 4, hy - 4); ctx.stroke();
  } else if (weapon === 'axe') {
    ctx.strokeStyle = '#8a5a2a'; ctx.beginPath(); ctx.moveTo(hx, hy + 6); ctx.lineTo(hx + 10, hy - 14); ctx.stroke();
    ctx.fillStyle = '#c9ced6'; ctx.beginPath(); ctx.arc(hx + 12, hy - 13, 8, -1.4, 1.2); ctx.lineTo(hx + 9, hy - 13); ctx.closePath(); ctx.fill();
  } else if (weapon === 'mace' || weapon === 'sceptre' || weapon === 'totem') {
    ctx.strokeStyle = '#8a5a2a'; ctx.beginPath(); ctx.moveTo(hx, hy + 6); ctx.lineTo(hx + 8, hy - 12); ctx.stroke();
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(hx + 9, hy - 15, 6, 0, 7); ctx.fill();
  } else if (weapon === 'bow') {
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(hx + 4, hy - 6, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(hx + 4 + Math.cos(-1.25) * 15, hy - 6 + Math.sin(-1.25) * 15);
    ctx.lineTo(hx + 4 + Math.cos(1.25) * 15, hy - 6 + Math.sin(1.25) * 15); ctx.stroke();
  } else if (weapon === 'crossbow') {
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hx - 4, hy + 4); ctx.lineTo(hx + 15, hy - 8); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx + 6, hy - 15); ctx.lineTo(hx + 16, hy + 1); ctx.stroke();
  } else if (weapon === 'staff' || weapon === 'wand' || weapon === 'scythe') {
    ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(hx, hy + 12); ctx.lineTo(hx + 7, hy - 20); ctx.stroke();
    if (weapon === 'scythe') { ctx.strokeStyle = '#e8ecf4'; ctx.beginPath(); ctx.arc(hx + 16, hy - 18, 10, 2.6, 5.6); ctx.stroke(); }
    else { ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(hx + 8, hy - 23, 5.5, 0, 7); ctx.fill(); }
  } else if (weapon === 'orb' || weapon === 'flask') {
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(hx + 4, hy - 6, 7, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(hx + 2, hy - 9, 2.4, 0, 7); ctx.fill();
  } else if (weapon === 'dagger') {
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 11, hy - 9); ctx.stroke();
  } else if (weapon === 'lance') {
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(hx - 8, hy + 10); ctx.lineTo(hx + 18, hy - 20); ctx.stroke();
    ctx.fillStyle = '#e8ecf4'; ctx.beginPath(); ctx.moveTo(hx + 18, hy - 20); ctx.lineTo(hx + 12, hy - 15); ctx.lineTo(hx + 19, hy - 12); ctx.closePath(); ctx.fill();
  } else if (weapon === 'shield') {
    ctx.fillStyle = accent; rr(ctx, hx - 2, hy - 14, 17, 24, 5); ctx.fill();
    ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '✦', hx + 6.5, hy - 2, 13, '#2e3a52', 'center', true);
  } else if (weapon === 'lute') {
    ctx.fillStyle = '#b87a3a'; ctx.beginPath(); ctx.ellipse(hx + 2, hy + 2, 10, 12, 0.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(hx + 6, hy - 6); ctx.lineTo(hx + 17, hy - 19); ctx.stroke();
  } else if (weapon === 'fists') {
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath(); ctx.arc(hx + 5, hy - 5, 5.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(hx - 2, hy + 3, 5.5, 0, 7); ctx.fill();
  } else if (weapon === 'claw') {
    ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 2.4;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(hx + 2, hy + i * 4); ctx.lineTo(hx + 13, hy + i * 6 - 3); ctx.stroke(); }
  }
  ctx.restore();
}

function drawHeadgear(ctx, shape, cx, cy, s, color, accent) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (shape === 'helm') {
    ctx.beginPath(); ctx.arc(0, -1, 10.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-10.5, -2, 21, 4);
    ctx.fillStyle = accent; ctx.fillRect(-1.6, -15, 3.2, 8);
  } else if (shape === 'crest' || shape === 'plume' || shape === 'mohawk' || shape === 'feather') {
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(-3, -8); ctx.quadraticCurveTo(2, -24, 12, -20); ctx.quadraticCurveTo(4, -14, 4, -7); ctx.closePath(); ctx.fill();
  } else if (shape === 'horns') {
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-8, -7); ctx.quadraticCurveTo(-17, -14, -15, -22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -7); ctx.quadraticCurveTo(17, -14, 15, -22); ctx.stroke();
  } else if (shape === 'hood' || shape === 'void' || shape === 'mask') {
    ctx.beginPath(); ctx.arc(0, -2, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(9, 6); ctx.lineTo(-9, 6); ctx.closePath(); ctx.fill();
    if (shape === 'void') text(ctx, '✦', 0, -13, 11, accent, 'center', true);
    if (shape === 'mask') { ctx.fillStyle = '#e8ecf4'; ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 9, 0, 0, 7); ctx.fill(); }
  } else if (shape === 'pointed') {
    ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(3, -30); ctx.lineTo(11, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(-12, -8, 24, 4);
  } else if (shape === 'crown') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-10, -6); ctx.lineTo(-10, -16); ctx.lineTo(-5, -10); ctx.lineTo(0, -19); ctx.lineTo(5, -10); ctx.lineTo(10, -16); ctx.lineTo(10, -6); ctx.closePath(); ctx.fill();
  } else if (shape === 'halo') {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -16, 10, 3.6, 0, 0, 7); ctx.stroke();
  } else if (shape === 'antlers') {
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(dir * 6, -8); ctx.quadraticCurveTo(dir * 14, -18, dir * 12, -27); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(dir * 11, -17); ctx.lineTo(dir * 18, -21); ctx.stroke();
    }
  } else if (shape === 'ears') {
    for (const dir of [-1, 1]) { ctx.beginPath(); ctx.moveTo(dir * 5, -8); ctx.lineTo(dir * 15, -22); ctx.lineTo(dir * 12, -5); ctx.closePath(); ctx.fill(); }
  } else if (shape === 'fin') {
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(9, -12, 3, -6); ctx.lineTo(-3, -6); ctx.quadraticCurveTo(-9, -12, 0, -24); ctx.fill();
  } else if (shape === 'cap' || shape === 'bun' || shape === 'goggles' || shape === 'leaf') {
    ctx.beginPath(); ctx.arc(0, -4, 10, Math.PI, 0); ctx.fill();
    if (shape === 'bun') { ctx.beginPath(); ctx.arc(0, -15, 5, 0, 7); ctx.fill(); }
    if (shape === 'goggles') { ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(-4.5, -6, 3.6, 0, 7); ctx.arc(4.5, -6, 3.6, 0, 7); ctx.fill(); }
    if (shape === 'leaf') { ctx.fillStyle = '#7be495'; ctx.beginPath(); ctx.ellipse(7, -14, 7, 3.4, -0.7, 0, 7); ctx.fill(); }
  } else if (shape === 'gear') {
    ctx.fillStyle = '#c9a86a';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.save(); ctx.rotate(a); ctx.fillRect(-2.4, -17, 4.8, 6); ctx.restore(); }
    ctx.beginPath(); ctx.arc(0, -4, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a4a2a'; ctx.beginPath(); ctx.arc(0, -4, 4.5, 0, 7); ctx.fill();
  } else if (shape === 'skull') {
    ctx.fillStyle = '#ece8da'; ctx.beginPath(); ctx.arc(0, -3, 10, 0, 7); ctx.fill();
    ctx.fillRect(-5, 3, 10, 6);
    ctx.fillStyle = '#22222e';
    ctx.beginPath(); ctx.arc(-3.6, -3, 2.6, 0, 7); ctx.arc(3.6, -3, 2.6, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawUnit(ctx, u, cx, cy, scale = 1, opts = {}) {
  const s = scale * (u.boss ? 1.45 : 1);
  ctx.save();
  // base ring by side
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 21 * s, 17 * s, 6 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#57b6ff' : '#ff5a5a';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(cx, cy + 21 * s, 17 * s, 6 * s, 0, 0, 7); ctx.stroke();
  if (u.crystal) {
    ctx.fillStyle = '#8be9fd';
    ctx.beginPath(); ctx.moveTo(cx, cy - 30 * s); ctx.lineTo(cx + 15 * s, cy); ctx.lineTo(cx, cy + 24 * s); ctx.lineTo(cx - 15 * s, cy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.moveTo(cx, cy - 30 * s); ctx.lineTo(cx + 7 * s, cy - 2 * s); ctx.lineTo(cx, cy + 10 * s); ctx.lineTo(cx - 7 * s, cy - 2 * s); ctx.closePath(); ctx.fill();
    text(ctx, '✦', cx, cy - 2 * s, 18 * s, '#ffffff', 'center', true);
  } else if (u.shape === 'beast') {
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.ellipse(cx, cy + 6 * s, 19 * s, 12 * s, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 15 * s, cy - 4 * s, 10 * s, 0, 7); ctx.fill();
    for (const dir of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + 15 * s + dir * 5 * s, cy - 12 * s); ctx.lineTo(cx + 15 * s + dir * 8 * s, cy - 22 * s); ctx.lineTo(cx + 15 * s + dir * 11 * s, cy - 11 * s); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = u.color; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 18 * s, cy + 2 * s); ctx.quadraticCurveTo(cx - 27 * s, cy - 8 * s, cx - 23 * s, cy - 16 * s); ctx.stroke();
    ctx.fillStyle = '#1c1c26';
    ctx.beginPath(); ctx.arc(cx + 19 * s, cy - 6 * s, 2 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(cx + 21 * s, cy + 2 * s); ctx.lineTo(cx + 23 * s, cy + 8 * s); ctx.lineTo(cx + 18 * s, cy + 5 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.color;
    ctx.fillRect(cx - 13 * s, cy + 14 * s, 5 * s, 9 * s); ctx.fillRect(cx + 8 * s, cy + 14 * s, 5 * s, 9 * s);
  } else {
    // cloak / body
    ctx.fillStyle = u.color;
    ctx.beginPath();
    ctx.moveTo(cx - 13 * s, cy + 21 * s);
    ctx.quadraticCurveTo(cx - 15 * s, cy - 2 * s, cx - 8 * s, cy - 8 * s);
    ctx.lineTo(cx + 8 * s, cy - 8 * s);
    ctx.quadraticCurveTo(cx + 15 * s, cy - 2 * s, cx + 13 * s, cy + 21 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.moveTo(cx, cy - 8 * s); ctx.lineTo(cx + 8 * s, cy - 8 * s);
    ctx.quadraticCurveTo(cx + 15 * s, cy - 2 * s, cx + 13 * s, cy + 21 * s); ctx.lineTo(cx, cy + 21 * s); ctx.closePath(); ctx.fill();
    // belt + accent sash
    ctx.fillStyle = u.accent || '#ffd166';
    ctx.fillRect(cx - 11 * s, cy + 7 * s, 22 * s, 4 * s);
    // head
    ctx.fillStyle = u.side === 'enemy' && u.shape === 'skull' ? '#ece8da' : '#f0c8a0';
    ctx.beginPath(); ctx.arc(cx, cy - 15 * s, 9.5 * s, 0, 7); ctx.fill();
    drawHeadgear(ctx, u.shape, cx, cy - 15 * s, s, u.color, u.accent || '#ffd166');
    // eyes
    if (u.shape !== 'mask' && u.shape !== 'skull' && u.shape !== 'gear') {
      ctx.fillStyle = '#22222e';
      ctx.beginPath(); ctx.arc(cx - 3.4 * s, cy - 15 * s, 1.5 * s, 0, 7); ctx.arc(cx + 3.4 * s, cy - 15 * s, 1.5 * s, 0, 7); ctx.fill();
    }
    drawWeapon(ctx, u.weapon, cx, cy, s, u.accent || '#ffd166');
  }
  if (u.shield > 0) {
    ctx.strokeStyle = 'rgba(140,200,255,0.9)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, cy - 2 * s, 24 * s, 0, 7); ctx.stroke();
  }
  if (opts.acted) {
    ctx.fillStyle = 'rgba(20,24,36,0.45)';
    ctx.beginPath(); ctx.arc(cx, cy - 2 * s, 23 * s, 0, 7); ctx.fill();
    text(ctx, '✓', cx, cy - 4 * s, 20 * s, '#c9ced6', 'center', true);
  }
  ctx.restore();
  if (!opts.noBar) {
    const w = 42 * scale, x = cx - w / 2, y = cy + 26 * scale;
    ctx.fillStyle = 'rgba(10,12,20,0.8)'; rr(ctx, x - 1, y - 1, w + 2, 8, 3); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#5fd35f' : frac > 0.25 ? '#ffc94d' : '#ff5a5a';
    if (frac > 0) { rr(ctx, x, y, w * frac, 6, 3); ctx.fill(); }
    if (u.shield > 0) { ctx.fillStyle = '#8cc8ff'; rr(ctx, x, y - 4, Math.min(w, u.shield), 3, 2); ctx.fill(); }
  }
  // status pips
  const statuses = Object.keys(u.statuses || {});
  statuses.slice(0, 4).forEach((st, i) => {
    const info = STATUS_INFO[st];
    if (!info) return;
    const px = cx - 18 * scale + i * 12 * scale, py = cy - 34 * scale;
    ctx.fillStyle = info.color; ctx.beginPath(); ctx.arc(px, py, 5.5 * scale, 0, 7); ctx.fill();
    text(ctx, st[0].toUpperCase(), px, py + 0.5, 8 * scale, '#141824', 'center', true);
  });
  if (u.boss && !opts.noBar) { ctx.fillStyle = 'rgba(20,10,28,0.88)'; rr(ctx, cx - 46, cy - 72 * scale, 92, 18, 6); ctx.fill(); ctx.strokeStyle = '#ff9ff3'; ctx.lineWidth = 1.4; ctx.stroke(); text(ctx, u.phase === 2 ? '♛ PHASE 2' : '♛ BOSS', cx, cy - 63 * scale, 12, '#ff9ff3', 'center', true); }
}

// ---------- board ----------
export function drawBoard(ctx, s, ui, ox = BOARD_X, oy = BOARD_Y) {
  const realm = REALMS[s.map.realm];
  ctx.fillStyle = '#141824';
  rr(ctx, ox - 6, oy - 6, COLS * TILE + 12, ROWS * TILE + 12, 10); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, s.grid[y][x], x, y, ox, oy, realm.tint);

  const active = activeUnit(s);
  // Move (blue) and attack-range (red) overlays stay up while a damage
  // preview or targeting is open, and on the title-screen demo board.
  const showRanges = active && active.side === 'player' && s.status === 'playing'
    && (ui.screen === 'battle' || ui.screen === 'title');
  if (showRanges) {
    if (!active.hasMoved && !active.hasActed) {
      for (const t of reachableTiles(s, active)) {
        ctx.fillStyle = 'rgba(50,150,255,0.46)';
        ctx.fillRect(ox + t.x * TILE + 1, oy + t.y * TILE + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = 'rgba(160,225,255,0.95)'; ctx.lineWidth = 2;
        ctx.strokeRect(ox + t.x * TILE + 1.5, oy + t.y * TILE + 1.5, TILE - 3, TILE - 3);
      }
    }
    if (!active.hasActed) {
      for (const t of attackTiles(s, active)) {
        const occ = unitAt(s, t.x, t.y);
        if (occ && occ.side === 'enemy') {
          ctx.fillStyle = 'rgba(255,60,60,0.34)';
          ctx.fillRect(ox + t.x * TILE + 1, oy + t.y * TILE + 1, TILE - 2, TILE - 2);
          ctx.strokeStyle = '#ff4040'; ctx.lineWidth = 3.6;
          ctx.strokeRect(ox + t.x * TILE + 2.5, oy + t.y * TILE + 2.5, TILE - 5, TILE - 5);
          text(ctx, '⚔', ox + t.x * TILE + TILE - 11, oy + t.y * TILE + 11, 15, '#ffffff', 'center', true);
        } else {
          ctx.fillStyle = 'rgba(255,70,70,0.27)';
          ctx.fillRect(ox + t.x * TILE + 1, oy + t.y * TILE + 1, TILE - 2, TILE - 2);
          ctx.strokeStyle = 'rgba(255,110,110,0.65)'; ctx.lineWidth = 1.4;
          ctx.strokeRect(ox + t.x * TILE + 1.5, oy + t.y * TILE + 1.5, TILE - 3, TILE - 3);
        }
      }
    }
  }
  if (ui.targeting && ui.screen === 'battle') {
    const range = ui.targeting.range;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - active.x) + Math.abs(y - active.y);
      if (d >= 1 && d <= range) {
        ctx.fillStyle = ui.targeting.friendly ? 'rgba(110,230,140,0.22)' : 'rgba(255,90,90,0.20)';
        ctx.fillRect(ox + x * TILE + 2, oy + y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    const hov = ui.hoverTile || ui.targeting.tile;
    if (hov && ui.targeting.aoe > 0) {
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (Math.abs(x - hov.x) + Math.abs(y - hov.y) <= ui.targeting.aoe) {
          ctx.fillStyle = 'rgba(255,140,30,0.52)';
          ctx.fillRect(ox + x * TILE + 1, oy + y * TILE + 1, TILE - 2, TILE - 2);
          ctx.strokeStyle = '#ffb35e'; ctx.lineWidth = 2;
          ctx.strokeRect(ox + x * TILE + 1, oy + y * TILE + 1, TILE - 2, TILE - 2);
        }
      }
      text(ctx, 'AoE', ox + hov.x * TILE + TILE / 2, oy + hov.y * TILE - 8, 13, '#ffb35e', 'center', true);
    }
  }
  if (s.seizeTile) {
    const { cx, cy } = tileCenter(s.seizeTile.x, s.seizeTile.y, ox, oy);
    const pulse = 1 + Math.sin(ui.time / 280) * 0.12;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(cx, cy, 21 * pulse, 0, 7); ctx.stroke();
    text(ctx, '⚑ SEIZE', cx, cy - 32, 13, '#ffd166', 'center', true);
  }
  if (ui.hoverTile && ui.screen === 'battle') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.strokeRect(ox + ui.hoverTile.x * TILE + 1, oy + ui.hoverTile.y * TILE + 1, TILE - 2, TILE - 2);
  }
  // fallen heroes (revivable)
  for (const u of s.units) {
    if (u.hp <= 0 && u.side === 'player' && !u.crystal && !u.summon) {
      const { cx, cy } = tileCenter(u.x, u.y, ox, oy);
      ctx.globalAlpha = 0.55; drawUnit(ctx, u, cx, cy + 6, 0.8, { noBar: true }); ctx.globalAlpha = 1;
      text(ctx, '✕ fallen', cx, cy + 24, 11, '#ff8a8a', 'center', true);
    }
  }
  const sorted = s.units.filter((u) => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const { cx, cy } = tileCenter(u.x, u.y, ox, oy);
    const isActive = active && u.uid === active.uid && s.status === 'playing';
    if (isActive) {
      const pulse = 1 + Math.sin(ui.time / 200) * 0.08;
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 21, 22 * pulse, 8.5 * pulse, 0, 0, 7); ctx.stroke();
      text(ctx, '▼', cx, cy - 46, 16, '#ffd166', 'center', true);
    }
    if (ui.inspectId === u.uid && !isActive) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
      ctx.strokeRect(ox + u.x * TILE + 3, oy + u.y * TILE + 3, TILE - 6, TILE - 6);
    }
    drawUnit(ctx, u, cx, cy - 2, 0.92, { acted: s.queueDone && s.queueDone.has(u.uid) && !isActive });
  }
  // floaters
  for (const f of ui.floaters) {
    const age = (ui.time - f.born) / 1100;
    if (age > 1) continue;
    const { cx, cy } = tileCenter(f.x, f.y, ox, oy);
    ctx.globalAlpha = 1 - age;
    text(ctx, f.text, cx, cy - 30 - age * 34, f.big ? 24 : 17, f.color, 'center', true);
    ctx.globalAlpha = 1;
  }
}

// ---------- screens ----------
function bg(ctx, ui) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#1a2138'); grad.addColorStop(0.55, '#141a2c'); grad.addColorStop(1, '#0e1220');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  // starfield
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 173) % 1280, y = (i * 97) % 720;
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 18;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

export function drawTitle(ctx, ui) {
  bg(ctx, ui);
  if (ui.demo) drawBoard(ctx, ui.demo, { ...ui, screen: 'title' }, 316, 158);
  panel(ctx, 90, 12, 1100, 138, 'rgba(14,18,32,0.94)');
  text(ctx, '✦ STARFORGE TACTICS ✦', 640, 52, 52, '#ffd166', 'center', true);
  text(ctx, COUNTS_LINE, 640, 98, 27, '#ffffff', 'center', true);
  text(ctx, 'Turn-based tactics: positioning, cover, flanking, boss phases — every number previewed before you commit.',
    640, 130, 16, '#b8c4de', 'center');
  const save = ui.save;
  const cleared = save.cleared.length;
  const medals = earnedMedals(save.stats).length;
  const btns = [
    [`▶ CAMPAIGN  ${cleared}/24 maps`, 'goto-campaign', true],
    ['⚔ SKIRMISH (seeded)', 'start-skirmish', false],
    ['☀ DAILY SEED', 'start-daily', false],
    [`♾ ENDLESS${save.endlessBest ? ` · wave ${save.endlessBest}` : ' ASCENSION'}`, 'start-endless', false],
    [`⚒ ARSENAL · ${medals}/66 medals`, 'goto-arsenal', false],
    ['? HOW TO PLAY', 'toggle-help', false],
  ];
  btns.forEach(([label, id, primary], i) => {
    button(ctx, ui, 24 + i * 208, 664, 196, 44, label, id, { primary, size: 14.5 });
  });
  button(ctx, ui, 1052, 158, 204, 36, `Difficulty: ${ui.difficultyName}`, 'cycle-difficulty', { size: 14 });
  text(ctx, `Gold ${save.gold} · Squad: ${save.squad.length} heroes · Click a hero, blue = move, red = attack, preview every strike.`,
    24, 648, 15, '#d8e2f4', 'left', true);
}

export function drawCampaign(ctx, ui) {
  bg(ctx, ui);
  text(ctx, 'CAMPAIGN — 24 MAPS · 6 REALMS · 12 BOSSES', 640, 34, 30, '#ffd166', 'center', true);
  text(ctx, 'Clear a map to unlock the next. Bosses wait on maps 2 and 4 of every realm.', 640, 64, 15, '#b8c4de', 'center');
  REALMS.forEach((realm, r) => {
    const y = 92 + r * 96;
    text(ctx, realm.name.toUpperCase(), 28, y + 40, 16, realm.accent, 'left', true);
    for (let i = 0; i < 4; i++) {
      const m = MAPS[r * 4 + i];
      const x = 238 + i * 258;
      const unlocked = m.index <= ui.save.unlocked;
      const cleared = ui.save.cleared.includes(m.index);
      panel(ctx, x, y, 246, 84, unlocked ? 'rgba(30,40,66,0.95)' : 'rgba(24,27,38,0.9)');
      if (m.bossId) { ctx.strokeStyle = '#ff9ff3'; ctx.lineWidth = 2; rr(ctx, x, y, 246, 84, 10); ctx.stroke(); }
      text(ctx, `${m.index + 1}. ${m.name}`, x + 12, y + 17, m.name.length > 24 ? 14.5 : 16.5, unlocked ? '#ffffff' : '#6e7484', 'left', true);
      text(ctx, `${OBJECTIVE_TEXT[m.objective]} · ${m.enemyCount} foes${m.bossId ? ' + BOSS ♛' : ''}`, x + 12, y + 40, 13.5, m.bossId ? '#ff9ff3' : '#b8c4de');
      text(ctx, unlocked ? m.flavour.slice(0, 38) : '🔒 Locked — clear the previous map', x + 12, y + 62, 12, unlocked ? '#8fa3c4' : '#5a5f6e');
      if (cleared) text(ctx, '✓ CLEARED', x + 234, y + 17, 13, '#7be495', 'right', true);
      if (unlocked) ui.buttons.push({ x, y, w: 246, h: 84, id: 'start-campaign-map', data: m.index });
    }
  });
  button(ctx, ui, 24, 672, 160, 38, '← Title', 'goto-title');
  button(ctx, ui, 1096, 672, 160, 38, '⚒ Arsenal', 'goto-arsenal');
  text(ctx, `Gold ${ui.save.gold} · Difficulty: ${ui.difficultyName}`, 640, 691, 15, '#d8e2f4', 'center', true);
}

export function drawArsenal(ctx, ui) {
  bg(ctx, ui);
  const save = ui.save;
  text(ctx, 'ARSENAL — 18 CLASSES · 90 SKILLS · 42 ITEMS · 66 MEDALS', 640, 30, 27, '#ffd166', 'center', true);
  const tabs = [['classes', '18 Classes (pick squad of 6)'], ['items', '42 Items (buy with gold)'], ['medals', '66 Medals']];
  tabs.forEach(([id, label], i) => {
    button(ctx, ui, 24 + i * 272, 52, 260, 38, label, 'arsenal-tab', { data: id, primary: ui.arsenalTab === id, size: 15 });
  });
  text(ctx, `Gold: ${save.gold}`, 880, 71, 19, '#ffd166', 'left', true);
  button(ctx, ui, 1096, 52, 160, 38, '← Title', 'goto-title');

  if (ui.arsenalTab === 'classes') {
    CLASSES.forEach((c, i) => {
      const x = 24 + (i % 6) * 142, y = 104 + Math.floor(i / 6) * 196;
      const inSquad = save.squad.includes(c.id);
      panel(ctx, x, y, 134, 188, inSquad ? 'rgba(46,64,40,0.96)' : 'rgba(24,32,52,0.94)');
      if (inSquad) { ctx.strokeStyle = '#7be495'; ctx.lineWidth = 2.6; rr(ctx, x, y, 134, 188, 10); ctx.stroke(); }
      drawUnit(ctx, { ...c, side: 'player', hp: c.hp, maxHp: c.hp, statuses: {}, shield: 0 }, x + 67, y + 44, 0.92, { noBar: true });
      text(ctx, c.name, x + 67, y + 84, 16, '#ffffff', 'center', true);
      text(ctx, `HP ${c.hp} ATK ${c.atk} DEF ${c.def}`, x + 67, y + 101, 12, '#b8c4de', 'center');
      text(ctx, `SPD ${c.spd} MOV ${c.move} RNG ${c.range}`, x + 67, y + 116, 12, '#b8c4de', 'center');
      c.abilities.forEach((id, j) => textFit(ctx, ABILITY_BY_ID[id].name, x + 67, y + 132 + j * 12.5, 126, 10.5, '#8fa3c4', 'center'));
      if (inSquad) text(ctx, '★ IN SQUAD', x + 67, y + 13, 12.5, '#7be495', 'center', true);
      ui.buttons.push({ x, y, w: 134, h: 188, id: 'toggle-squad', data: c.id });
    });
  } else if (ui.arsenalTab === 'items') {
    ITEMS.forEach((item, i) => {
      const x = 24 + (i % 6) * 142, y = 104 + Math.floor(i / 6) * 84;
      const owned = save.inventory[item.id] || 0;
      panel(ctx, x, y, 134, 80, 'rgba(24,32,52,0.94)');
      text(ctx, item.icon, x + 17, y + 15, 20, item.color, 'center', true);
      textFit(ctx, `${item.price}g${owned ? ` · own ${owned}` : ''} · rng ${item.range}`,
        x + 34, y + 15, 94, 11.5, owned ? '#7be495' : '#ffd166', 'left', true);
      textWrap(ctx, item.name, x + 10, y + 32, 114, 12, 13, '#ffffff', true, 2);
      textWrap(ctx, item.desc, x + 10, y + 59, 114, 10, 11.5, '#8fa3c4', false, 2);
      ui.buttons.push({ x, y, w: 134, h: 80, id: 'buy-item', data: item.id });
    });
  } else {
    // medals: 11 deeds x 6 ranks
    const deeds = [...new Set(MEDALS.map((m) => m.deed))];
    deeds.forEach((deed, r) => {
      const y = 112 + r * 52;
      const row = MEDALS.filter((m) => m.deed === deed);
      const value = save.stats[row[0].stat] || 0;
      text(ctx, deed, 28, y + 16, 16, '#ffffff', 'left', true);
      text(ctx, `${value} ${row[0].unit}`, 28, y + 36, 12.5, '#8fa3c4', 'left');
      row.forEach((m, i) => {
        const x = 330 + i * 92;
        const earned = m.test(save.stats);
        ctx.fillStyle = earned ? m.color : '#2c3247';
        ctx.beginPath(); ctx.arc(x + 22, y + 22, 19, 0, 7); ctx.fill();
        ctx.strokeStyle = earned ? '#ffffff' : '#46557a'; ctx.lineWidth = 1.6; ctx.stroke();
        text(ctx, earned ? '★' : '☆', x + 22, y + 23, 19, earned ? '#141824' : '#6e7a96', 'center', true);
        text(ctx, `${m.rankName} ${m.threshold}`, x + 22, y + 47, 10.5, earned ? '#d8e2f4' : '#6e7a96', 'center');
      });
    });
  }

  // right rail: squad + medals dots + counts
  panel(ctx, 896, 104, 360, 588);
  text(ctx, `YOUR SQUAD (${save.squad.length}/6)`, 1076, 128, 18, '#ffd166', 'center', true);
  save.squad.forEach((cid, i) => {
    const c = CLASSES.find((x) => x.id === cid);
    const x = 920 + (i % 3) * 116, y = 196 + Math.floor(i / 3) * 104;
    drawUnit(ctx, { ...c, side: 'player', hp: c.hp, maxHp: c.hp, statuses: {}, shield: 0 }, x + 48, y, 0.95, { noBar: true });
    text(ctx, c.name, x + 48, y + 44, 13.5, '#ffffff', 'center', true);
  });
  const earned = earnedMedals(save.stats);
  text(ctx, `MEDALS ${earned.length}/66`, 1076, 432, 18, '#ffd166', 'center', true);
  MEDALS.forEach((m, i) => {
    const x = 924 + (i % 11) * 30, y = 462 + Math.floor(i / 11) * 30;
    ctx.fillStyle = m.test(save.stats) ? m.color : '#2c3247';
    ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
    text(ctx, '★', x, y + 1, 12, m.test(save.stats) ? '#141824' : '#46557a', 'center', true);
  });
  text(ctx, '24 maps · 18 classes · 54 foes · 12 bosses', 1076, 654, 14, '#ffffff', 'center', true);
  text(ctx, '90 skills · 42 items · 66 medals', 1076, 676, 14, '#ffffff', 'center', true);
}

function unitCard(ctx, ui, s, u, x, y, w) {
  panel(ctx, x, y, w, 118);
  drawUnit(ctx, u, x + 52, y + 56, 1.15, { noBar: true });
  text(ctx, u.name, x + 104, y + 22, 20, '#ffffff', 'left', true);
  const sub = u.boss ? `${u.title || 'Boss'} · Phase ${u.phase}/2 · special: ${u.special}`
    : u.side === 'player' ? (CLASSES.find((c) => c.id === u.classId)?.title || u.role)
    : `${u.behaviour || ''} foe`;
  text(ctx, sub, x + 104, y + 44, 13, u.boss ? '#ff9ff3' : '#b8c4de', 'left');
  // hp bar
  const bw = w - 124;
  ctx.fillStyle = '#222a42'; rr(ctx, x + 104, y + 56, bw, 14, 5); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#5fd35f' : frac > 0.25 ? '#ffc94d' : '#ff5a5a';
  if (frac > 0) { rr(ctx, x + 104, y + 56, bw * frac, 14, 5); ctx.fill(); }
  text(ctx, `HP ${u.hp}/${u.maxHp}${u.shield ? ` +${u.shield} shield` : ''}`, x + 104 + bw / 2, y + 63, 13, '#ffffff', 'center', true);
  text(ctx, `ATK ${effAtk(u)} · DEF ${effDef(u)} · SPD ${u.spd} · MOV ${effMove(u)} · RNG ${effRange(s, u)} · ACC ${u.acc}% · CRIT ${u.crit}%`,
    x + 104, y + 86, 14, '#d8e2f4', 'left', true);
  const t = terrainAt(s, u.x, u.y);
  const statuses = Object.keys(u.statuses);
  textFit(ctx, `On ${t.name}${t.cover ? ` (cover ${t.cover}%)` : ''}${t.elev ? ' (high ground: ranged +10% hit, +1 range)' : ''}${statuses.length ? ` · ${statuses.map(statusLabel).join(', ')}` : ''}`,
    x + 104, y + 105, w - 124, 13, '#8fa3c4', 'left');
}

// Numeric preview rows for the currently targeted blast / teleport strike.
function blastPreview(s, ui, active) {
  const tile = ui.hoverTile || ui.targeting.tile;
  if (!tile) return null;
  const t = ui.targeting;
  let rows = null, title = '', footer = '', emptyText = 'No targets in the blast — choose another tile.';
  if (t.type === 'ability') {
    const ab = ABILITY_BY_ID[t.id];
    if (ab.kind === 'aoe' || (ab.kind === 'heal' && ab.aoe > 0)) {
      rows = previewAbilityAoE(s, active, ab, tile.x, tile.y);
      title = `✸ ${ab.name} — blast preview (radius ${ab.aoe})`;
      if (ab.status) footer = `Applies ${statusLabel(ab.status)} for ${ab.statusTurns} turns on hit.`;
      if (ab.kind === 'heal') emptyText = 'No allies in the circle — choose another tile.';
    } else if (ab.kind === 'teleport' && ab.power > 0) {
      rows = previewTeleportStrike(s, active, ab, tile.x, tile.y);
      title = `◎ ${ab.name} — landing strike preview`;
      footer = 'Strike always lands on every adjacent foe.';
      emptyText = 'No foes adjacent to the landing tile — safe landing.';
    }
  } else if (t.type === 'item') {
    const item = ITEM_BY_ID[t.id];
    if (item.kind === 'aoe') {
      rows = previewItemAoE(s, active, item, tile.x, tile.y);
      title = `✸ ${item.name} — blast preview (radius ${item.aoe})`;
      footer = `Damage = ${item.power} − half target defence, always lands${item.status ? `, applies ${statusLabel(item.status)} 2t` : ''}.`;
    }
  }
  if (!rows) return null;
  return {
    title, footer, emptyText,
    rows: rows.map((r) => ({
      unit: r.unit,
      text: r.heal !== undefined ? `heal +${r.heal} HP`
        : r.hit !== null ? `hit ${r.hit}% · dmg ${r.dmgMin}–${r.dmgMax} · crit ${r.crit}%`
        : `dmg ${r.dmgMin}${r.dmgMax !== r.dmgMin ? `–${r.dmgMax}` : ''} (guaranteed)`,
    })),
  };
}

export function drawBattle(ctx, ui) {
  bg(ctx, ui);
  const s = ui.battle;
  const active = activeUnit(s);
  // top bar
  panel(ctx, 8, 6, 1264, 48, 'rgba(14,18,32,0.94)');
  text(ctx, '✦ STARFORGE', 22, 19, 17, '#ffd166', 'left', true);
  textFit(ctx, `${s.map.name} · ${s.map.realmName}`, 186, 19, 764, 17, '#ffffff', 'left', true);
  textFit(ctx, `Objective: ${objectiveLine(s)}`, 22, 42, 700, 14.5, '#7be495', 'left', true);
  textFit(ctx, `Round ${s.round}${s.mode === 'endless' ? ` · Wave ${s.wave}` : ''} · Gold +${s.goldEarned}`,
    952, 42, 220, 14.5, '#ffd166', 'right', true);
  button(ctx, ui, 968, 13, 70, 34, ui.muted ? '🔇' : '🔊', 'toggle-sound', { size: 16 });
  button(ctx, ui, 1046, 13, 70, 34, '? Help', 'toggle-help', { size: 14 });
  button(ctx, ui, 1124, 13, 66, 34, '⏸', 'toggle-pause', { size: 16 });
  button(ctx, ui, 1198, 13, 66, 34, 'Menu', 'goto-title', { size: 14 });

  drawBoard(ctx, s, ui);

  // right panel
  const px = 676, pw = 590;
  const shown = (ui.inspectId && s.units.find((u) => u.uid === ui.inspectId)) || active;
  if (shown) unitCard(ctx, ui, s, shown, px, 62, pw);
  let y = 188;
  if (ui.preview) {
    const { att, def, pv, ability } = ui.preview;
    panel(ctx, px, y, pw, 252, 'rgba(40,26,20,0.96)');
    ctx.strokeStyle = '#ffb35e'; ctx.lineWidth = 2.4; rr(ctx, px, y, pw, 252, 10); ctx.stroke();
    text(ctx, `⚔ DAMAGE PREVIEW${ability ? ` — ${ability.name}` : ''}`, px + pw / 2, y + 26, 21, '#ffb35e', 'center', true);
    drawUnit(ctx, att, px + 90, y + 92, 1.1, { noBar: true });
    drawUnit(ctx, def, px + pw - 90, y + 92, 1.1, { noBar: true });
    textFit(ctx, att.name, px + 90, y + 146, 170, 15, '#57b6ff', 'center', true);
    textFit(ctx, def.name, px + pw - 90, y + 146, 170, 15, '#ff8a8a', 'center', true);
    text(ctx, '➜', px + pw / 2, y + 88, 34, '#ffd166', 'center', true);
    text(ctx, `Hit ${pv.hit}% · Damage ${pv.dmgMin}–${pv.dmgMax} · Crit ${pv.crit}% (up to ${pv.critDmg})${pv.lethal ? ' · LETHAL!' : ''}`,
      px + pw / 2, y + 172, 19, '#ffffff', 'center', true);
    text(ctx, pv.mods.length ? pv.mods.join(' · ') : 'No terrain modifiers — clean shot.',
      px + pw / 2, y + 196, 14.5, '#b8c4de', 'center');
    text(ctx, pv.counter ? `Counterattack: ${pv.counter.hit}% for ${pv.counter.dmgMin}–${pv.counter.dmgMax}` : 'No counterattack.',
      px + pw / 2, y + 218, 14.5, pv.counter ? '#ff8a8a' : '#7be495', 'center', true);
    button(ctx, ui, px + 60, y + 262, 220, 48, '✓ CONFIRM [Enter]', 'confirm-preview', { primary: true, size: 17 });
    button(ctx, ui, px + pw - 280, y + 262, 220, 48, '✕ Cancel [Esc]', 'cancel-preview', { size: 17 });
    y += 330;
  } else if (ui.itemMenu) {
    panel(ctx, px, y, pw, 330);
    const owned = ITEMS.filter((i) => (s.inventory[i.id] || 0) > 0);
    const menu = itemMenuPage(owned, ui.itemPage || 0);
    text(ctx, `🎒 ITEMS (${owned.length} kinds) — click to use, spends the action`, px + pw / 2, y + 22, 17, '#ffd166', 'center', true);
    if (!owned.length) text(ctx, 'No items carried. Buy some in the Arsenal!', px + pw / 2, y + 90, 16, '#b8c4de', 'center');
    menu.items.forEach((item, i) => {
      const bx = px + 16 + (i % 2) * 284, by = y + 42 + Math.floor(i / 2) * 40;
      button(ctx, ui, bx, by, 274, 36, `${item.icon} ${item.name} ×${s.inventory[item.id]} · rng ${item.range}`, 'use-item', { data: item.id, size: 13 });
    });
    button(ctx, ui, px + 16, y + 286, 120, 36, '◀ Prev', 'item-page', { data: -1, disabled: menu.page <= 0, size: 14 });
    text(ctx, `Page ${menu.page + 1}/${menu.pages}`, px + pw / 2, y + 304, 15, '#b8c4de', 'center', true);
    button(ctx, ui, px + pw - 136, y + 286, 120, 36, 'Next ▶', 'item-page', { data: 1, disabled: menu.page >= menu.pages - 1, size: 14 });
    button(ctx, ui, px + pw / 2 - 70, y + 286, 140, 36, '← Back', 'close-items', { size: 14 });
    y += 342;
  } else if (ui.targeting && active && active.side === 'player' && s.status === 'playing'
      && (ui.hoverTile || ui.targeting.tile) && blastPreview(s, ui, active)) {
    const bp = blastPreview(s, ui, active);
    panel(ctx, px, y, pw, 330, 'rgba(40,26,20,0.96)');
    ctx.strokeStyle = '#ffb35e'; ctx.lineWidth = 2.4; rr(ctx, px, y, pw, 330, 10); ctx.stroke();
    textFit(ctx, bp.title, px + pw / 2, y + 26, pw - 32, 19, '#ffb35e', 'center', true);
    text(ctx, 'Hover a tile to preview every number — click to unleash, Esc to cancel.',
      px + pw / 2, y + 52, 13.5, '#b8c4de', 'center');
    if (!bp.rows.length) {
      text(ctx, bp.emptyText, px + pw / 2, y + 110, 16, '#d8e2f4', 'center', true);
    }
    bp.rows.slice(0, 9).forEach((row, i) => {
      const ry = y + 84 + i * 24;
      textFit(ctx, row.unit.name, px + 28, ry, 240, 15, row.unit.side === 'enemy' ? '#ff8a8a' : '#7be495', 'left', true);
      text(ctx, row.text, px + pw - 28, ry, 15, '#ffffff', 'right', true);
    });
    if (bp.rows.length > 9) text(ctx, `…and ${bp.rows.length - 9} more`, px + 28, y + 84 + 9 * 24, 14, '#b8c4de', 'left');
    if (bp.footer) textFit(ctx, bp.footer, px + pw / 2, y + 262, pw - 32, 14.5, '#ffd166', 'center', true);
    button(ctx, ui, px + pw / 2 - 110, y + 280, 220, 40, '✕ Cancel [Esc]', 'cancel-targeting', { size: 15 });
    y += 342;
  } else if (active && active.side === 'player' && s.status === 'playing') {
    text(ctx, ui.targeting ? `Choose a target for ${ui.targeting.label} — Esc to cancel`
      : `${active.name}'s turn — blue tiles move, red foes can be attacked`,
      px + pw / 2, y + 4, 16, '#ffd166', 'center', true);
    y += 24;
    const foesInRange = s.units.filter((u) => u.side === 'enemy' && u.hp > 0
      && Math.abs(u.x - active.x) + Math.abs(u.y - active.y) <= effRange(s, active));
    button(ctx, ui, px, y, 288, 44, `⚔ Attack (range ${effRange(s, active)})${foesInRange.length ? ` · ${foesInRange.length} in range` : ''}`,
      'target-attack', { primary: foesInRange.length > 0, disabled: active.hasActed || !foesInRange.length, size: 15 });
    button(ctx, ui, px + 302, y, 288, 44, '🎒 Item', 'open-items', { disabled: active.hasActed, size: 15 });
    y += 54;
    active.abilities.forEach((id, i) => {
      const ab = ABILITY_BY_ID[id];
      const cd = active.cds[id] || 0;
      const bx = px + (i % 2) * 302, by = y + Math.floor(i / 2) * 62;
      const w = i === 4 ? pw : 288;
      ctx.fillStyle = cd > 0 || active.hasActed ? '#2c3247' : '#2e3a52';
      rr(ctx, bx, by, w, 54, 8); ctx.fill();
      ctx.strokeStyle = ui.targeting && ui.targeting.id === id ? '#ffd166' : '#5a6b8c'; ctx.lineWidth = 1.6; ctx.stroke();
      textFit(ctx, `${i + 1}. ${ab.name} · CD ${ab.cd}${cd > 0 ? ` (${cd} left)` : ''}`, bx + 14, by + 17, w - 28, 16, cd > 0 ? '#8a8f9d' : '#ffffff', 'left', true);
      textFit(ctx, ab.desc, bx + 14, by + 38, w - 28, 12.5, '#a8b8d4', 'left');
      if (cd <= 0 && !active.hasActed) ui.buttons.push({ x: bx, y: by, w, h: 54, id: 'target-ability', data: id });
    });
    y += 3 * 62 + 8;
    button(ctx, ui, px, y, 190, 44, '↩ Undo move [U]', 'undo-move', { disabled: !active.prevPos || active.hasActed, size: 14 });
    button(ctx, ui, px + 202, y, 190, 44, '⏳ Wait', 'wait', { size: 15 });
    button(ctx, ui, px + 404, y, 186, 44, 'END TURN [E] ▶', 'wait', { primary: true, size: 15 });
    y += 54;
  } else if (s.status === 'playing') {
    panel(ctx, px, y, pw, 90);
    text(ctx, '⚔ Enemy turn — watch the initiative bar…', px + pw / 2, y + 34, 19, '#ff8a8a', 'center', true);
    text(ctx, 'Cover, flanking and status effects decide every exchange.', px + pw / 2, y + 62, 14.5, '#b8c4de', 'center');
    y += 102;
  }

  // terrain / hover info
  const infoY = 548;
  panel(ctx, px, infoY, pw, 52, 'rgba(18,22,36,0.9)');
  if (ui.hoverTile) {
    const t = terrainAt(s, ui.hoverTile.x, ui.hoverTile.y);
    const occ = unitAt(s, ui.hoverTile.x, ui.hoverTile.y);
    textFit(ctx, `${t.name}: move cost ${t.cost >= 99 ? 'impassable' : t.cost}${t.cover ? ` · cover ${t.cover}%` : ''}${t.def ? ` · DEF ${t.def > 0 ? '+' : ''}${t.def}` : ''}${t.elev ? ' · high ground (ranged +10% hit, +1 range)' : ''}${t.hazard ? ` · ${t.hazard} dmg/turn` : ''}${t.heal ? ` · heals ${t.heal}/turn` : ''}${occ ? ` · ${occ.name} HP ${occ.hp}/${occ.maxHp}` : ''}`,
      px + 16, infoY + 26, pw - 32, 14.5, '#d8e2f4', 'left', true);
  } else {
    text(ctx, 'Hover a tile: forest/fort = cover · hill = ranged high ground · flank +10%.',
      px + 16, infoY + 26, 14.5, '#b8c4de', 'left');
  }

  // bottom: initiative + log
  panel(ctx, 8, 556, 652, 156, 'rgba(14,18,32,0.94)');
  text(ctx, 'TURN ORDER', 22, 576, 13, '#8fa3c4', 'left', true);
  upcomingQueue(s, 10).forEach((u, i) => {
    const x = 132 + i * 52;
    ctx.fillStyle = i === 0 ? '#c9862a' : u.side === 'player' ? '#274a6e' : '#6e2a2a';
    rr(ctx, x - 24, 560, 48, 48, 9); ctx.fill();
    ctx.strokeStyle = i === 0 ? '#ffd166' : '#46557a'; ctx.lineWidth = i === 0 ? 2.6 : 1.2; ctx.stroke();
    drawUnit(ctx, u, x, 580, 0.52, { noBar: true });
    text(ctx, `${u.hp}`, x, 600, 11, '#ffffff', 'center', true);
    if (i < 9) text(ctx, '›', x + 26, 584, 16, '#5a6b8c', 'center', true);
  });
  const lines = s.log.slice(-4);
  lines.forEach((line, i) => {
    text(ctx, line.length > 92 ? line.slice(0, 91) + '…' : line, 22, 632 + i * 20, 14,
      i === lines.length - 1 ? '#ffffff' : '#93a5c4', 'left', i === lines.length - 1);
  });
  text(ctx, COUNTS_LINE, px + pw, 628, 15, '#8fa3c4', 'right', true);
  text(ctx, 'Keys: 1–5 skills · A attack · I item · U undo · E end turn · H help · M sound',
    px + pw, 654, 13.5, '#6e7a96', 'right');
}

export function drawHelp(ctx, ui) {
  ctx.fillStyle = 'rgba(8,10,18,0.82)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 190, 60, 900, 600);
  text(ctx, 'HOW TO PLAY — STARFORGE TACTICS', 640, 96, 28, '#ffd166', 'center', true);
  const lines = [
    'Goal: complete each map objective — rout, defeat the boss, survive, seize the gate, or protect the crystal.',
    'Turn order: units act by speed (initiative bar, bottom). Your hero is ringed in gold when active.',
    'Move: blue tiles. Forest/swamp/water cost more; walls block; foes block your path, allies do not.',
    'Attack: click a red-ringed foe to see the DAMAGE PREVIEW — hit %, damage range, crit, cover,',
    '        flanking and counterattack — then Confirm or Cancel. Nothing is a surprise.',
    'Positioning: forest cover -20% hit, fort -30%, hill = ranged +10% hit and +1 range, flanking +10% hit/+2 dmg.',
    'Skills: 5 per class (damage, AoE, heal, buff, debuff, teleport, summon, shield) with cooldowns.',
    'Status: poison/burn tick, stun skips a turn, slow/haste change move, shield absorbs, regen heals.',
    'Bosses: at half health they enter PHASE 2 (enrage, summon, teleport, shield, heal, haste) plus a special.',
    'Items: buy 42 items in the Arsenal, spend one as a hero action — each only reaches its printed range.',
    'Blasts: hover an AoE skill/item tile to preview hit % and damage for every target before you commit.',
    'Modes: Campaign 24 maps · Skirmish seeded · Daily seed · Endless Ascension waves that scale.',
    'Keys: 1–5 skills · A attack · I item · U undo move · E end turn · Enter confirm · Esc cancel · H help · M sound.',
  ];
  lines.forEach((line, i) => text(ctx, line, 240, 140 + i * 30, 16.5, '#e8eef8', 'left'));
  text(ctx, COUNTS_LINE, 640, 540, 19, '#ffffff', 'center', true);
  button(ctx, ui, 540, 580, 200, 46, '✓ Got it', 'toggle-help', { primary: true, size: 17 });
}

export function drawPause(ctx, ui) {
  ctx.fillStyle = 'rgba(8,10,18,0.78)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 440, 190, 400, 340);
  text(ctx, '⏸ PAUSED', 640, 240, 34, '#ffd166', 'center', true);
  button(ctx, ui, 510, 282, 260, 48, '▶ Resume', 'toggle-pause', { primary: true, size: 17 });
  button(ctx, ui, 510, 344, 260, 48, '↻ Restart battle', 'restart-battle', { size: 17 });
  button(ctx, ui, 510, 406, 260, 48, ui.muted ? '🔇 Sound off' : '🔊 Sound on', 'toggle-sound', { size: 17 });
  button(ctx, ui, 510, 468, 260, 48, 'Menu', 'goto-title', { size: 17 });
}

export function drawEnd(ctx, ui) {
  const s = ui.battle;
  const won = s.status === 'won';
  ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 150, 600, 420);
  text(ctx, won ? '★ VICTORY ★' : '✕ DEFEAT', 640, 206, 48, won ? '#ffd166' : '#ff8a8a', 'center', true);
  text(ctx, `${s.map.name} · ${s.round} rounds · ${s.stats.kills} foes felled · ${s.stats.crits} crits`,
    640, 252, 17, '#d8e2f4', 'center');
  text(ctx, won ? `Gold earned: ${s.goldEarned}${s.flawless ? ' · FLAWLESS — no hero fell!' : ''}` : 'The banner can rise again. Reposition, use cover, preview every strike.',
    640, 284, 17, won ? '#7be495' : '#b8c4de', 'center', true);
  if (ui.newMedals && ui.newMedals.length) {
    text(ctx, `🏅 New medals: ${ui.newMedals.map((m) => m.name).join(', ')}`, 640, 318, 15.5, '#ffd166', 'center', true);
  }
  const endlessNext = won && s.mode === 'endless';
  const campaignNext = won && s.mode === 'campaign' && s.map.index < 23;
  if (endlessNext) button(ctx, ui, 470, 352, 340, 52, `♾ Next wave ${s.wave + 1} ▶`, 'next-wave', { primary: true, size: 18 });
  else if (campaignNext) button(ctx, ui, 470, 352, 340, 52, `Next map: ${MAPS[s.map.index + 1].name} ▶`, 'next-map', { primary: true, size: 17 });
  button(ctx, ui, 470, 420, 340, 48, won ? '↻ Replay map' : '↻ Retry battle', 'restart-battle', { size: 17 });
  button(ctx, ui, 470, 482, 164, 48, 'Campaign', 'goto-campaign', { size: 16 });
  button(ctx, ui, 646, 482, 164, 48, 'Title', 'goto-title', { size: 16 });
}

export { button, panel, text, bg };
