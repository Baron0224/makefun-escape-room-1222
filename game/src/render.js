// render.js — draws the whole game on one 1280x720 canvas: the archive room in a
// single frame, the three door locks, the inventory bar, and the panels for
// inspecting, keypad entry, dial turning, and escape. It only reads state.

import { FURNITURE, DOOR_LOCKS, HOTSPOTS, HUD_HEIGHT, INVENTORY_BAR_Y } from './room.js';
import { SEASON_BOOKS_ON_SHELF } from './puzzles.js';
import { describeInventory } from './inventory.js';
import { OBJECTIVE_BY_STAGE, formatElapsedClock, openLocksCount } from './state.js';
import { isHintUnlocked, secondsUntilHintUnlocks } from './hints.js';

export const HINT_BUTTON = { x: 1012, y: 10, w: 118, h: 38 };
export const RESTART_BUTTON = { x: 1142, y: 10, w: 118, h: 38 };
export const PANEL_RECT = { x: 400, y: 138, w: 480, h: 424 };
export const INSPECT_PANEL = { x: 230, y: 166, w: 820, h: 316 };
export const PANEL_CLOSE_BUTTON = { x: 804, y: 150, w: 64, h: 32 };
export const INSPECT_CLOSE_BUTTON = { x: 580, y: 412, w: 120, h: 44 };
export const KEYPAD_SUBMIT_BUTTON = { x: 672, y: 496, w: 168, h: 48 };
export const KEYPAD_CLEAR_BUTTON = { x: 440, y: 496, w: 120, h: 48 };
export const DIAL_TRY_BUTTON = { x: 556, y: 470, w: 168, h: 56 };
export const PLAY_AGAIN_BUTTON = { x: 556, y: 452, w: 168, h: 56 };

export function keypadDigitButtonRect(digit) {
  const order = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
  const index = order.indexOf(String(digit));
  const col = index % 3;
  const row = Math.floor(index / 3);
  if (digit === '0' || digit === 0) return { x: 548, y: 442, w: 96, h: 44 };
  return { x: 440 + col * 108, y: 286 + row * 52, w: 96, h: 44 };
}

export function dialWheelRect(wheelIndex) {
  return { x: 452 + wheelIndex * 140, y: 252, w: 116, h: 150 };
}

export function inventorySlotRect(slotIndex) {
  return { x: 196 + slotIndex * 132, y: 634, w: 120, h: 74 };
}

const INK = '#f3ead8';
const DIM_INK = '#b9c4c9';
const BRASS = '#d9a441';
const GREEN = '#43d17c';
const RED = '#e0524d';
const VIOLET = '#b78cff';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fillRounded(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  roundedRect(ctx, x, y, w, h, r);
  ctx.fill();
}

function drawText(ctx, text, x, y, { size = 16, color = INK, weight = 'bold', align = 'left' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function wrapTextLines(ctx, text, maxWidth, size) {
  ctx.font = `600 ${size}px "Segoe UI", Arial, sans-serif`;
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    const words = paragraph.split(' ');
    let line = '';
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (ctx.measureText(trial).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    }
    lines.push(line);
  }
  return lines;
}

export function drawDialSymbol(ctx, symbol, cx, cy, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.09);
  if (symbol === 'STAR') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? size : size * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (symbol === 'MOON') {
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.85, Math.PI * 0.35, Math.PI * 1.65);
    ctx.arc(cx + size * 0.42, cy, size * 0.68, Math.PI * 1.5, Math.PI * 0.5, true);
    ctx.closePath();
    ctx.fill();
  } else if (symbol === 'EYE') {
    ctx.beginPath();
    ctx.ellipse(cx, cy, size, size * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
    ctx.fill();
  } else if (symbol === 'SUN') {
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * size * 0.62, cy + Math.sin(a) * size * 0.62);
      ctx.lineTo(cx + Math.cos(a) * size * 0.95, cy + Math.sin(a) * size * 0.95);
      ctx.stroke();
    }
  } else if (symbol === 'WAVE') {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const px = cx - size + (i / 24) * size * 2;
      const py = cy + Math.sin((i / 24) * Math.PI * 3) * size * 0.35;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (symbol === 'LEAF') {
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.7, cy + size * 0.7);
    ctx.quadraticCurveTo(cx - size * 0.7, cy - size * 0.7, cx + size * 0.75, cy - size * 0.75);
    ctx.quadraticCurveTo(cx + size * 0.7, cy + size * 0.7, cx - size * 0.7, cy + size * 0.7);
    ctx.fill();
    ctx.strokeStyle = '#10181f';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.7, cy + size * 0.7);
    ctx.lineTo(cx + size * 0.6, cy - size * 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRoomWallsAndFloor(ctx) {
  const wall = ctx.createLinearGradient(0, HUD_HEIGHT, 0, 540);
  wall.addColorStop(0, '#22364a');
  wall.addColorStop(0.7, '#1a2a3a');
  wall.addColorStop(1, '#14202e');
  ctx.fillStyle = wall;
  ctx.fillRect(0, HUD_HEIGHT, 1280, 482);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  for (let x = 80; x < 1280; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, HUD_HEIGHT);
    ctx.lineTo(x, 540);
    ctx.stroke();
  }
  ctx.fillStyle = '#0f1a26';
  ctx.fillRect(0, 528, 1280, 14);
  const floor = ctx.createLinearGradient(0, 542, 0, INVENTORY_BAR_Y);
  floor.addColorStop(0, '#3a2a1c');
  floor.addColorStop(1, '#241a10');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 542, 1280, INVENTORY_BAR_Y - 542);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  for (let x = -100; x < 1400; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, INVENTORY_BAR_Y);
    ctx.lineTo(x + 40, 542);
    ctx.stroke();
  }
  // A pool of lamplight over the desk, and a cold spill under the door.
  const lampGlow = ctx.createRadialGradient(520, 430, 10, 520, 430, 300);
  lampGlow.addColorStop(0, 'rgba(255,190,90,0.28)');
  lampGlow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(200, 120, 640, 500);
  const doorSpill = ctx.createLinearGradient(884, 0, 1176, 0);
  doorSpill.addColorStop(0, 'rgba(120,170,220,0)');
  doorSpill.addColorStop(1, 'rgba(120,170,220,0.13)');
  ctx.fillStyle = doorSpill;
  ctx.fillRect(884, HUD_HEIGHT, 292, 540);
}

function drawBookshelfWithSeasonVolumes(ctx, state) {
  const b = FURNITURE.bookshelf;
  fillRounded(ctx, b.x, b.y, b.w, b.h, 6, '#2c1d10');
  ctx.strokeStyle = '#4a3018';
  ctx.lineWidth = 4;
  roundedRect(ctx, b.x, b.y, b.w, b.h, 6);
  ctx.stroke();
  const shelfRows = [b.y + 14, b.y + 132, b.y + 250];
  const fillerColors = ['#5a3b4d', '#33523f', '#6b5636', '#3c4a6b', '#704838', '#2f5a5e', '#63506e', '#7a5c2e'];
  shelfRows.forEach((rowY, rowIndex) => {
    ctx.fillStyle = '#1d1208';
    ctx.fillRect(b.x + 10, rowY, b.w - 20, 104);
    let x = b.x + 16;
    for (let i = 0; i < 9 && x < b.x + b.w - 30; i++) {
      const w = 16 + ((i * 7 + rowIndex * 3) % 10);
      ctx.fillStyle = fillerColors[(i + rowIndex * 3) % fillerColors.length];
      ctx.fillRect(x, rowY + 8 + (i % 3) * 3, w, 92 - (i % 3) * 3);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 3, rowY + 16, w - 6, 3);
      x += w + 3;
    }
    ctx.fillStyle = '#4a3018';
    ctx.fillRect(b.x + 8, rowY + 104, b.w - 16, 8);
  });
  // The four season volumes stand proud on the middle shelf, digits in plain sight.
  const seasonColors = { WINTER: '#7fa6c9', SPRING: '#8fc97f', AUTUMN: '#d98a4b', SUMMER: '#e3c95c' };
  const midY = shelfRows[1];
  SEASON_BOOKS_ON_SHELF.forEach((book, i) => {
    const x = b.x + 22 + i * 60;
    fillRounded(ctx, x, midY + 2, 52, 100, 4, seasonColors[book.season]);
    ctx.strokeStyle = '#10181f';
    ctx.lineWidth = 2;
    roundedRect(ctx, x, midY + 2, 52, 100, 4);
    ctx.stroke();
    ctx.save();
    ctx.translate(x + 26, midY + 40);
    ctx.rotate(-Math.PI / 2);
    drawText(ctx, book.season, 0, 0, { size: 13, color: '#10181f', align: 'center' });
    ctx.restore();
    ctx.fillStyle = '#10181f';
    ctx.beginPath();
    ctx.arc(x + 26, midY + 84, 13, 0, Math.PI * 2);
    ctx.fill();
    drawText(ctx, book.spineDigit, x + 26, midY + 85, { size: 17, color: '#ffffff', align: 'center' });
  });
  drawText(ctx, 'SEASON VOLUMES', b.x + b.w / 2, b.y + b.h - 12, { size: 13, color: BRASS, align: 'center' });
}

function drawPaintingNightSky(ctx) {
  const p = FURNITURE.painting;
  fillRounded(ctx, p.x - 8, p.y - 8, p.w + 16, p.h + 16, 6, '#6e5322');
  const sky = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
  sky.addColorStop(0, '#0d1b33');
  sky.addColorStop(1, '#27405e');
  ctx.fillStyle = sky;
  ctx.fillRect(p.x, p.y, p.w, p.h);
  drawDialSymbol(ctx, 'STAR', p.x + 58, p.y + 36, 17, '#ffe9a3');
  drawDialSymbol(ctx, 'MOON', p.x + 118, p.y + 42, 17, '#e8eef7');
  drawDialSymbol(ctx, 'EYE', p.x + 172, p.y + 38, 17, '#cfe3ff');
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  [[30, 80], [90, 100], [150, 88], [196, 110], [60, 122]].forEach(([dx, dy]) => {
    ctx.beginPath();
    ctx.arc(p.x + dx, p.y + dy, 2, 0, Math.PI * 2);
    ctx.fill();
  });
  drawText(ctx, 'STAR · MOON · EYE', p.x + p.w / 2, p.y + p.h - 14, { size: 12, color: DIM_INK, align: 'center' });
}

function drawStoppedWallClock(ctx) {
  const c = FURNITURE.wallClock;
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;
  ctx.fillStyle = '#e9e2cf';
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a3018';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#10181f';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 36, cy + Math.sin(a) * 36);
    ctx.lineTo(cx + Math.cos(a) * 41, cy + Math.sin(a) * 41);
    ctx.stroke();
  }
  // Stopped at 11:47 — hour hand near 12, minute hand on 47 minutes.
  const hourAngle = ((11 + 47 / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  const minuteAngle = (47 / 60) * Math.PI * 2 - Math.PI / 2;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(hourAngle) * 22, cy + Math.sin(hourAngle) * 22);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(minuteAngle) * 33, cy + Math.sin(minuteAngle) * 33);
  ctx.stroke();
  drawText(ctx, '11:47', cx, cy + 62, { size: 13, color: DIM_INK, align: 'center' });
}

function drawWallCabinet(ctx, state) {
  const c = FURNITURE.wallCabinet;
  const open = state.locks.keypad.open;
  fillRounded(ctx, c.x, c.y, c.w, c.h, 6, '#33414f');
  ctx.strokeStyle = '#5a7186';
  ctx.lineWidth = 3;
  roundedRect(ctx, c.x, c.y, c.w, c.h, 6);
  ctx.stroke();
  if (open) {
    ctx.fillStyle = '#0d141c';
    ctx.fillRect(c.x + 12, c.y + 12, c.w - 24, c.h - 24);
    if (!state.found.cabinetSearched) {
      // The torch glows violet inside; the key bow glints brass beside it.
      const glow = ctx.createRadialGradient(c.x + 55, c.y + 80, 4, c.x + 55, c.y + 80, 60);
      glow.addColorStop(0, 'rgba(183,140,255,0.75)');
      glow.addColorStop(1, 'rgba(183,140,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(c.x + 10, c.y + 15, 90, 130);
      fillRounded(ctx, c.x + 42, c.y + 62, 26, 44, 4, '#7c5cd6');
      drawText(ctx, 'UV', c.x + 55, c.y + 84, { size: 13, color: '#ffffff', align: 'center' });
      ctx.strokeStyle = BRASS;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(c.x + 118, c.y + 86, 16, 0, Math.PI * 2);
      ctx.stroke();
      drawText(ctx, 'TORCH + KEY BOW', c.x + c.w / 2, c.y + c.h - 20, { size: 12, color: VIOLET, align: 'center' });
    } else {
      ctx.strokeStyle = '#22303f';
      ctx.lineWidth = 3;
      [c.y + 70, c.y + 124].forEach((shelfY) => {
        ctx.beginPath();
        ctx.moveTo(c.x + 14, shelfY);
        ctx.lineTo(c.x + c.w - 14, shelfY);
        ctx.stroke();
      });
      drawText(ctx, 'CABINET — EMPTY', c.x + c.w / 2, c.y + 44, { size: 13, color: DIM_INK, align: 'center' });
      drawText(ctx, 'searched ✓', c.x + c.w / 2, c.y + 152, { size: 12, color: GREEN, align: 'center' });
    }
    // Door swung open to the left.
    fillRounded(ctx, c.x - 26, c.y + 6, 22, c.h - 12, 4, '#42566b');
  } else {
    ctx.strokeStyle = '#22303f';
    ctx.lineWidth = 3;
    ctx.strokeRect(c.x + 12, c.y + 12, c.w - 24, c.h - 24);
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.arc(c.x + c.w / 2, c.y + 78, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10181f';
    ctx.beginPath();
    ctx.arc(c.x + c.w / 2, c.y + 74, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(c.x + c.w / 2 - 3, c.y + 76, 6, 12);
    drawText(ctx, 'CABINET', c.x + c.w / 2, c.y + 122, { size: 14, color: INK, align: 'center' });
    drawText(ctx, 'WIRED TO LOCK 1', c.x + c.w / 2, c.y + 144, { size: 11, color: RED, align: 'center' });
  }
}

function drawDeskWithDrawer(ctx, state) {
  const d = FURNITURE.desk;
  fillRounded(ctx, d.x, d.y, d.w, 26, 4, '#5a3d20');
  ctx.fillStyle = '#3d2812';
  ctx.fillRect(d.x + 10, d.y + 26, 26, d.h - 26);
  ctx.fillRect(d.x + d.w - 36, d.y + 26, 26, d.h - 26);
  // Lamp with a warm shade.
  ctx.strokeStyle = '#2c1d10';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(d.x + 250, d.y);
  ctx.lineTo(d.x + 238, d.y - 42);
  ctx.stroke();
  ctx.fillStyle = '#e8b45a';
  ctx.beginPath();
  ctx.moveTo(d.x + 214, d.y - 38);
  ctx.lineTo(d.x + 262, d.y - 38);
  ctx.lineTo(d.x + 250, d.y - 66);
  ctx.lineTo(d.x + 226, d.y - 66);
  ctx.closePath();
  ctx.fill();
  // The archivist's note waits on the desk until taken.
  if (!state.found.note) {
    ctx.save();
    ctx.translate(d.x + 84, d.y - 8);
    ctx.rotate(-0.06);
    fillRounded(ctx, -34, -16, 68, 30, 2, '#f3ead8');
    ctx.strokeStyle = '#8a7a5a';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-26, -8 + i * 8);
      ctx.lineTo(26, -8 + i * 8);
      ctx.stroke();
    }
    ctx.restore();
    drawText(ctx, 'A NOTE', d.x + 84, d.y + 30, { size: 11, color: '#ffe9a3', align: 'center' });
  }
  // Ledger stack.
  fillRounded(ctx, d.x + 140, d.y - 14, 52, 12, 2, '#33523f');
  fillRounded(ctx, d.x + 146, d.y - 26, 44, 12, 2, '#5a3b4d');
  // Drawer front.
  const drawer = { x: d.x + 56, y: d.y + 44, w: d.w - 112, h: 74 };
  const drawerOpen = state.locks.keypad.open && state.locks.dial.open;
  fillRounded(ctx, drawer.x, drawer.y, drawer.w, drawer.h, 4, drawerOpen ? '#241708' : '#4a3018');
  ctx.strokeStyle = '#6e4a24';
  ctx.lineWidth = 3;
  roundedRect(ctx, drawer.x, drawer.y, drawer.w, drawer.h, 4);
  ctx.stroke();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(d.x + d.w / 2, drawer.y + 26, 12, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  if (drawerOpen && !state.found.drawerSearched) {
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(drawer.x + 60, drawer.y + 52);
    ctx.lineTo(drawer.x + 118, drawer.y + 52);
    ctx.stroke();
    ctx.fillStyle = BRASS;
    ctx.fillRect(drawer.x + 104, drawer.y + 52, 6, 10);
    ctx.fillRect(drawer.x + 114, drawer.y + 52, 6, 13);
    drawText(ctx, 'KEY SHAFT INSIDE', d.x + d.w / 2, drawer.y + drawer.h - 10, { size: 11, color: BRASS, align: 'center' });
  } else {
    drawText(ctx, drawerOpen ? 'DRAWER — OPEN' : 'DRAWER — TWO LOCKS HOLD IT', d.x + d.w / 2, drawer.y + drawer.h - 12,
      { size: 11, color: drawerOpen ? GREEN : RED, align: 'center' });
  }
}

function drawRugWithHiddenSymbols(ctx, state) {
  const r = FURNITURE.rug;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r.x + 24, r.y + r.h);
  ctx.lineTo(r.x + 60, r.y);
  ctx.lineTo(r.x + r.w - 60, r.y);
  ctx.lineTo(r.x + r.w - 24, r.y + r.h);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#5e2b2b';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = '#4a2222';
  for (let i = 0; i < 6; i++) {
    const cx = r.x + 70 + i * 72;
    ctx.beginPath();
    ctx.moveTo(cx, r.y + 8);
    ctx.lineTo(cx + 26, r.y + r.h / 2);
    ctx.lineTo(cx, r.y + r.h - 8);
    ctx.lineTo(cx - 26, r.y + r.h / 2);
    ctx.closePath();
    ctx.fill();
  }
  if (state.rugRevealedByUv) {
    const glow = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h / 2, 8, r.x + r.w / 2, r.y + r.h / 2, 230);
    glow.addColorStop(0, 'rgba(183,140,255,0.4)');
    glow.addColorStop(1, 'rgba(183,140,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    drawDialSymbol(ctx, 'STAR', r.x + 170, r.y + r.h / 2, 20, VIOLET);
    drawDialSymbol(ctx, 'MOON', r.x + 250, r.y + r.h / 2, 20, VIOLET);
    drawDialSymbol(ctx, 'EYE', r.x + 330, r.y + r.h / 2, 20, VIOLET);
    drawText(ctx, 'STAR → MOON → EYE', r.x + 250, r.y + r.h - 9, { size: 12, color: '#e4d4ff', align: 'center' });
  }
  ctx.restore();
  ctx.strokeStyle = '#2c1414';
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x + 24, r.y + 2, r.w - 48, r.h - 2);
}

function drawLockPlate(ctx, rect, isOpen, drawFace) {
  fillRounded(ctx, rect.x, rect.y, rect.w, rect.h, 8, isOpen ? '#1d3325' : '#2a2f38');
  ctx.strokeStyle = isOpen ? GREEN : '#5a7186';
  ctx.lineWidth = 3;
  roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
  ctx.stroke();
  drawText(ctx, rect.label, rect.x + 14, rect.y + 20, { size: 14, color: INK });
  ctx.fillStyle = isOpen ? GREEN : RED;
  ctx.beginPath();
  ctx.arc(rect.x + rect.w - 22, rect.y + 20, 9, 0, Math.PI * 2);
  ctx.fill();
  drawText(ctx, isOpen ? 'OPEN' : 'LOCKED', rect.x + rect.w - 42, rect.y + 20,
    { size: 12, color: isOpen ? GREEN : RED, align: 'right' });
  drawFace(rect);
}

function drawDoorWithThreeLocks(ctx, state) {
  const d = FURNITURE.door;
  if (state.escaped) {
    // The door stands open: morning light floods the frame.
    const light = ctx.createLinearGradient(d.x, 0, d.x + d.w, 0);
    light.addColorStop(0, '#ffe9a3');
    light.addColorStop(1, '#fff7dd');
    ctx.fillStyle = light;
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.fillStyle = '#8a6a3a';
    ctx.beginPath();
    ctx.moveTo(d.x + d.w, d.y);
    ctx.lineTo(d.x + d.w + 46, d.y + 40);
    ctx.lineTo(d.x + d.w + 46, d.y + d.h - 30);
    ctx.lineTo(d.x + d.w, d.y + d.h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6e4a24';
    ctx.lineWidth = 5;
    ctx.strokeRect(d.x, d.y, d.w, d.h);
    drawDialSymbol(ctx, 'SUN', d.x + d.w / 2, d.y + 110, 30, '#d98a1f');
    drawText(ctx, 'OPEN — MORNING', d.x + d.w / 2, d.y + 168, { size: 22, color: '#6e5322', align: 'center' });
    drawText(ctx, '3 / 3 LOCKS OPEN', d.x + d.w / 2, d.y + d.h - 26, { size: 15, color: '#6e5322', align: 'center' });
    return;
  }
  fillRounded(ctx, d.x, d.y, d.w, d.h, 8, '#3a2a18');
  ctx.strokeStyle = '#6e4a24';
  ctx.lineWidth = 4;
  roundedRect(ctx, d.x, d.y, d.w, d.h, 8);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  ctx.strokeRect(d.x + 16, d.y + 16, d.w - 32, 120);
  drawText(ctx, 'ARCHIVE DOOR', d.x + d.w / 2, d.y + 44, { size: 20, color: BRASS, align: 'center' });
  drawText(ctx, 'three locks · one way out', d.x + d.w / 2, d.y + 70, { size: 12, color: DIM_INK, align: 'center', weight: '600' });

  drawLockPlate(ctx, DOOR_LOCKS.keypad, state.locks.keypad.open, (r) => {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 5; col++) {
        fillRounded(ctx, r.x + 18 + col * 26, r.y + 42 + row * 24, 20, 18, 3, '#10181f');
      }
    }
    const entered = state.locks.keypad.entered;
    drawText(ctx, state.locks.keypad.open ? '7 3 9 1 ✓' : `CODE: ${'•'.repeat(entered.length)}${'·'.repeat(4 - entered.length)}`,
      r.x + 160, r.y + 66, { size: 15, color: state.locks.keypad.open ? GREEN : '#ffe9a3' });
  });

  drawLockPlate(ctx, DOOR_LOCKS.dial, state.locks.dial.open, (r) => {
    state.locks.dial.wheels.forEach((symbol, i) => {
      const cx = r.x + 46 + i * 54;
      const cy = r.y + 64;
      ctx.fillStyle = '#10181f';
      ctx.beginPath();
      ctx.arc(cx, cy, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = BRASS;
      ctx.lineWidth = 2;
      ctx.stroke();
      drawDialSymbol(ctx, symbol, cx, cy, 12, state.locks.dial.open ? GREEN : '#ffe9a3');
    });
    drawText(ctx, state.locks.dial.open ? 'STAR MOON EYE ✓' : '3 SYMBOLS', r.x + r.w - 14, r.y + 88,
      { size: 11, color: state.locks.dial.open ? GREEN : DIM_INK, align: 'right' });
  });

  drawLockPlate(ctx, DOOR_LOCKS.brassKey, state.locks.brassKey.open, (r) => {
    ctx.fillStyle = '#10181f';
    ctx.beginPath();
    ctx.arc(r.x + 52, r.y + 62, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = BRASS;
    ctx.fillRect(r.x + 48, r.y + 66, 8, 16);
    const hasKey = state.inventory.includes('brass-key');
    drawText(ctx, state.locks.brassKey.open ? 'KEY TURNED ✓' : hasKey ? 'KEY READY — CLICK' : 'NEEDS BRASS KEY',
      r.x + 86, r.y + 66, { size: 13, color: state.locks.brassKey.open ? GREEN : hasKey ? '#ffe9a3' : DIM_INK });
  });

  drawText(ctx, `${openLocksCount(state)} / 3 LOCKS OPEN`, d.x + d.w / 2, d.y + d.h - 22,
    { size: 14, color: openLocksCount(state) === 3 ? GREEN : '#ffe9a3', align: 'center' });
}

function drawHoverHighlight(ctx, state) {
  if (!state.hoverHotspotId || state.panel) return;
  const spot = HOTSPOTS.find((h) => h.id === state.hoverHotspotId);
  if (!spot) return;
  const r = spot.rect;
  ctx.save();
  ctx.strokeStyle = '#ffe9a3';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 5]);
  roundedRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  const labelW = ctx.measureText(spot.label).width + 20;
  const labelX = Math.min(Math.max(r.x, 8), 1280 - labelW - 8);
  const labelY = Math.max(HUD_HEIGHT + 4, r.y - 32);
  fillRounded(ctx, labelX, labelY, labelW, 24, 6, 'rgba(16,24,31,0.92)');
  drawText(ctx, spot.label, labelX + labelW / 2, labelY + 13, { size: 13, color: '#ffe9a3', align: 'center' });
  ctx.restore();
}

function drawHudBar(ctx, state) {
  ctx.fillStyle = '#0d141c';
  ctx.fillRect(0, 0, 1280, HUD_HEIGHT);
  ctx.fillStyle = BRASS;
  ctx.fillRect(0, HUD_HEIGHT - 2, 1280, 2);
  drawText(ctx, 'THE NIGHT ARCHIVIST', 18, 29, { size: 19, color: BRASS });
  drawText(ctx, OBJECTIVE_BY_STAGE[state.stage], 318, 29, { size: 15, color: INK });
  drawText(ctx, `LOCKS ${openLocksCount(state)}/3`, 640, 29, { size: 15, color: '#ffe9a3' });
  drawText(ctx, `⏱ ${formatElapsedClock(state.elapsedMs)}`, 742, 29, { size: 15, color: INK });
  drawText(ctx, `CLICKS ${state.clicks}`, 848, 29, { size: 15, color: DIM_INK });
  const hintReady = isHintUnlocked(state);
  fillRounded(ctx, HINT_BUTTON.x, HINT_BUTTON.y, HINT_BUTTON.w, HINT_BUTTON.h, 7, hintReady ? '#6e5322' : '#1d2833');
  ctx.strokeStyle = hintReady ? '#ffe9a3' : '#3a4a5a';
  ctx.lineWidth = 2;
  roundedRect(ctx, HINT_BUTTON.x, HINT_BUTTON.y, HINT_BUTTON.w, HINT_BUTTON.h, 7);
  ctx.stroke();
  drawText(ctx, hintReady ? '💡 HINT' : `HINT ${secondsUntilHintUnlocks(state)}s`,
    HINT_BUTTON.x + HINT_BUTTON.w / 2, HINT_BUTTON.y + 20,
    { size: 13, color: hintReady ? '#ffe9a3' : '#7d8b96', align: 'center' });
  fillRounded(ctx, RESTART_BUTTON.x, RESTART_BUTTON.y, RESTART_BUTTON.w, RESTART_BUTTON.h, 7, '#1d2833');
  ctx.strokeStyle = '#3a4a5a';
  roundedRect(ctx, RESTART_BUTTON.x, RESTART_BUTTON.y, RESTART_BUTTON.w, RESTART_BUTTON.h, 7);
  ctx.stroke();
  drawText(ctx, '↺ RESTART', RESTART_BUTTON.x + RESTART_BUTTON.w / 2, RESTART_BUTTON.y + 20,
    { size: 13, color: INK, align: 'center' });
}

function drawItemIcon(ctx, itemId, cx, cy) {
  ctx.save();
  if (itemId === 'desk-note') {
    fillRounded(ctx, cx - 16, cy - 20, 32, 40, 3, '#f3ead8');
    ctx.strokeStyle = '#8a7a5a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 12 + i * 8);
      ctx.lineTo(cx + 10, cy - 12 + i * 8);
      ctx.stroke();
    }
  } else if (itemId === 'uv-torch') {
    fillRounded(ctx, cx - 9, cy - 8, 18, 30, 3, '#7c5cd6');
    ctx.fillStyle = VIOLET;
    ctx.beginPath();
    ctx.arc(cx, cy - 14, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(183,140,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 18);
    ctx.lineTo(cx + 8, cy - 18);
    ctx.lineTo(cx + 20, cy - 34);
    ctx.lineTo(cx - 20, cy - 34);
    ctx.closePath();
    ctx.fill();
  } else if (itemId === 'key-bow') {
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.stroke();
  } else if (itemId === 'key-shaft') {
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy);
    ctx.lineTo(cx + 20, cy);
    ctx.stroke();
    ctx.fillStyle = BRASS;
    ctx.fillRect(cx + 8, cy, 5, 11);
    ctx.fillRect(cx + 16, cy, 5, 14);
  } else if (itemId === 'brass-key') {
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx - 14, cy, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 3, cy);
    ctx.lineTo(cx + 22, cy);
    ctx.stroke();
    ctx.fillStyle = BRASS;
    ctx.fillRect(cx + 12, cy, 5, 10);
    ctx.fillRect(cx + 19, cy, 5, 13);
  }
  ctx.restore();
}

function drawInventoryBarAndMessage(ctx, state) {
  ctx.fillStyle = '#0d141c';
  ctx.fillRect(0, INVENTORY_BAR_Y, 1280, 720 - INVENTORY_BAR_Y);
  ctx.fillStyle = BRASS;
  ctx.fillRect(0, INVENTORY_BAR_Y, 1280, 2);
  drawText(ctx, 'INVENTORY', 18, INVENTORY_BAR_Y + 46, { size: 15, color: BRASS });
  drawText(ctx, 'found items', 18, INVENTORY_BAR_Y + 68, { size: 11, color: DIM_INK, weight: '600' });
  const items = describeInventory(state.inventory);
  for (let i = 0; i < 5; i++) {
    const slot = inventorySlotRect(i);
    const item = items[i];
    const selected = item && state.selectedItem === item.id;
    fillRounded(ctx, slot.x, slot.y, slot.w, slot.h, 8, item ? '#1d2833' : '#131c26');
    ctx.strokeStyle = selected ? '#ffe9a3' : item ? BRASS : '#2c3a48';
    ctx.lineWidth = selected ? 3 : 2;
    roundedRect(ctx, slot.x, slot.y, slot.w, slot.h, 8);
    ctx.stroke();
    if (item) {
      drawItemIcon(ctx, item.id, slot.x + slot.w / 2, slot.y + 26);
      drawText(ctx, item.name, slot.x + slot.w / 2, slot.y + 60, { size: 11, color: INK, align: 'center' });
    } else {
      drawText(ctx, '· · ·', slot.x + slot.w / 2, slot.y + 38, { size: 14, color: '#3a4a5a', align: 'center' });
    }
  }
  // Message strip: what just happened, in words.
  const msgX = 872;
  fillRounded(ctx, msgX, INVENTORY_BAR_Y + 10, 392, 78, 8, '#131c26');
  ctx.strokeStyle = state.messageKind === 'error' ? RED : state.messageKind === 'unlock' ? GREEN : '#2c3a48';
  ctx.lineWidth = 2;
  roundedRect(ctx, msgX, INVENTORY_BAR_Y + 10, 392, 78, 8);
  ctx.stroke();
  const lines = wrapTextLines(ctx, state.message, 368, 13).slice(0, 3);
  lines.forEach((line, i) => {
    drawText(ctx, line, msgX + 12, INVENTORY_BAR_Y + 26 + i * 18, { size: 13, color: INK, weight: '600' });
  });
}

function drawPanelShell(ctx, rect, title, accent = BRASS) {
  ctx.fillStyle = 'rgba(5,9,14,0.62)';
  ctx.fillRect(0, HUD_HEIGHT, 1280, INVENTORY_BAR_Y - HUD_HEIGHT);
  fillRounded(ctx, rect.x, rect.y, rect.w, rect.h, 12, '#16222e');
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.stroke();
  drawText(ctx, title, rect.x + rect.w / 2, rect.y + 32, { size: 21, color: accent, align: 'center' });
}

function drawButton(ctx, rect, label, { fill = '#22364a', color = INK, size = 15 } = {}) {
  fillRounded(ctx, rect.x, rect.y, rect.w, rect.h, 8, fill);
  ctx.strokeStyle = '#5a7186';
  ctx.lineWidth = 2;
  roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
  ctx.stroke();
  drawText(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, { size, color, align: 'center' });
}

function drawInspectPanel(ctx, state) {
  drawPanelShell(ctx, INSPECT_PANEL, state.inspectTitle);
  const lines = wrapTextLines(ctx, state.inspectText, INSPECT_PANEL.w - 64, 17);
  lines.forEach((line, i) => {
    drawText(ctx, line, INSPECT_PANEL.x + 32, INSPECT_PANEL.y + 82 + i * 26,
      { size: 17, color: INK, weight: '600' });
  });
  drawButton(ctx, INSPECT_CLOSE_BUTTON, 'CLOSE  (Esc)', { fill: '#6e5322', color: '#ffe9a3' });
}

function drawKeypadPanel(ctx, state) {
  drawPanelShell(ctx, PANEL_RECT, 'LOCK 1 · KEYPAD');
  drawText(ctx, 'Four digits. The season spines know them.', PANEL_RECT.x + PANEL_RECT.w / 2, PANEL_RECT.y + 64,
    { size: 13, color: DIM_INK, align: 'center', weight: '600' });
  const entered = state.locks.keypad.entered;
  for (let i = 0; i < 4; i++) {
    const x = PANEL_RECT.x + 128 + i * 60;
    fillRounded(ctx, x, PANEL_RECT.y + 82, 48, 56, 6, '#0d141c');
    ctx.strokeStyle = entered[i] ? '#ffe9a3' : '#3a4a5a';
    ctx.lineWidth = 2;
    roundedRect(ctx, x, PANEL_RECT.y + 82, 48, 56, 6);
    ctx.stroke();
    drawText(ctx, entered[i] ?? '·', x + 24, PANEL_RECT.y + 111, { size: 28, color: '#ffe9a3', align: 'center' });
  }
  for (const digit of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) {
    drawButton(ctx, keypadDigitButtonRect(digit), digit, { size: 20 });
  }
  drawButton(ctx, KEYPAD_CLEAR_BUTTON, 'CLEAR', { size: 14 });
  drawButton(ctx, KEYPAD_SUBMIT_BUTTON, 'ENTER ⏎', { fill: '#1d5c38', color: '#d9ffe6', size: 16 });
  drawButton(ctx, PANEL_CLOSE_BUTTON, '✕', { size: 16 });
}

function drawDialPanel(ctx, state) {
  drawPanelShell(ctx, PANEL_RECT, 'LOCK 2 · SYMBOL DIAL', VIOLET);
  drawText(ctx, 'Three wheels. Click a wheel to turn it.', PANEL_RECT.x + PANEL_RECT.w / 2, PANEL_RECT.y + 64,
    { size: 13, color: DIM_INK, align: 'center', weight: '600' });
  drawText(ctx, state.rugRevealedByUv ? 'The rug glowed: STAR → MOON → EYE' : 'Something in this room knows the order…',
    PANEL_RECT.x + PANEL_RECT.w / 2, PANEL_RECT.y + 88,
    { size: 14, color: state.rugRevealedByUv ? VIOLET : DIM_INK, align: 'center' });
  state.locks.dial.wheels.forEach((symbol, i) => {
    const wheel = dialWheelRect(i);
    fillRounded(ctx, wheel.x, wheel.y, wheel.w, wheel.h, 10, '#0d141c');
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 3;
    roundedRect(ctx, wheel.x, wheel.y, wheel.w, wheel.h, 10);
    ctx.stroke();
    drawDialSymbol(ctx, symbol, wheel.x + wheel.w / 2, wheel.y + 58, 30, '#ffe9a3');
    drawText(ctx, symbol, wheel.x + wheel.w / 2, wheel.y + 108, { size: 15, color: INK, align: 'center' });
    drawText(ctx, '▲ click to turn', wheel.x + wheel.w / 2, wheel.y + 130, { size: 11, color: DIM_INK, align: 'center', weight: '600' });
  });
  drawButton(ctx, DIAL_TRY_BUTTON, 'TRY THE DIAL', { fill: '#4a2f7a', color: '#e4d4ff', size: 15 });
  drawButton(ctx, PANEL_CLOSE_BUTTON, '✕', { size: 16 });
}

function drawWinPanel(ctx, state) {
  drawPanelShell(ctx, PANEL_RECT, 'YOU ESCAPED!', GREEN);
  drawText(ctx, '🌅', PANEL_RECT.x + PANEL_RECT.w / 2, PANEL_RECT.y + 104, { size: 44, align: 'center' });
  const lines = [
    'Three locks. One archivist. Zero brute force.',
    'The spines spoke in seasons, the rug glowed',
    'in symbols, and the key was whole at last.',
  ];
  lines.forEach((line, i) => {
    drawText(ctx, line, PANEL_RECT.x + PANEL_RECT.w / 2, PANEL_RECT.y + 156 + i * 26,
      { size: 16, color: INK, align: 'center', weight: '600' });
  });
  drawText(ctx, `TIME  ${formatElapsedClock(state.elapsedMs)}`, PANEL_RECT.x + PANEL_RECT.w / 2, PANEL_RECT.y + 238,
    { size: 22, color: '#ffe9a3', align: 'center' });
  drawText(ctx, `CLICKS  ${state.clicks}`, PANEL_RECT.x + PANEL_RECT.w / 2, PANEL_RECT.y + 270,
    { size: 22, color: '#ffe9a3', align: 'center' });
  drawText(ctx, 'LOCKS OPENED  3 / 3', PANEL_RECT.x + PANEL_RECT.w / 2, PANEL_RECT.y + 300,
    { size: 16, color: GREEN, align: 'center' });
  drawButton(ctx, PLAY_AGAIN_BUTTON, 'PLAY AGAIN', { fill: '#1d5c38', color: '#d9ffe6', size: 16 });
}

export function renderGameFrame(ctx, state) {
  ctx.clearRect(0, 0, 1280, 720);
  drawRoomWallsAndFloor(ctx);
  drawRugWithHiddenSymbols(ctx, state);
  drawBookshelfWithSeasonVolumes(ctx, state);
  drawPaintingNightSky(ctx);
  drawStoppedWallClock(ctx);
  drawWallCabinet(ctx, state);
  drawDeskWithDrawer(ctx, state);
  drawDoorWithThreeLocks(ctx, state);
  drawHoverHighlight(ctx, state);
  drawHudBar(ctx, state);
  drawInventoryBarAndMessage(ctx, state);
  if (state.panel === 'inspect') drawInspectPanel(ctx, state);
  else if (state.panel === 'keypad') drawKeypadPanel(ctx, state);
  else if (state.panel === 'dial') drawDialPanel(ctx, state);
  else if (state.panel === 'win') drawWinPanel(ctx, state);
}
