// room.js — the archive room's layout: where everything stands in the single frame,
// and the clickable hotspots the player can touch. Coordinates are logical pixels
// on the 1280x720 canvas; the renderer draws to exactly these rectangles.

export const ROOM_WIDTH = 1280;
export const ROOM_HEIGHT = 720;
export const HUD_HEIGHT = 58;
export const INVENTORY_BAR_Y = 622;

export const FURNITURE = {
  bookshelf: { x: 36, y: 108, w: 268, h: 368 },
  painting: { x: 428, y: 96, w: 216, h: 150 },
  wallClock: { x: 706, y: 92, w: 96, h: 96 },
  wallCabinet: { x: 668, y: 238, w: 168, h: 196 },
  desk: { x: 338, y: 398, w: 300, h: 168 },
  rug: { x: 286, y: 548, w: 500, h: 68 },
  door: { x: 884, y: 84, w: 292, h: 528 },
};

export const DOOR_LOCKS = {
  keypad: { x: 908, y: 196, w: 244, h: 104, label: 'LOCK 1 · KEYPAD' },
  dial: { x: 908, y: 316, w: 244, h: 104, label: 'LOCK 2 · DIAL' },
  brassKey: { x: 908, y: 436, w: 244, h: 104, label: 'LOCK 3 · KEY' },
};

export const HOTSPOTS = [
  { id: 'bookshelf', label: 'Bookshelf — four season volumes', rect: FURNITURE.bookshelf },
  { id: 'painting', label: 'Painting — a ring of three', rect: FURNITURE.painting },
  { id: 'clock', label: 'Wall clock — stopped', rect: FURNITURE.wallClock },
  { id: 'cabinet', label: 'Wall cabinet', rect: FURNITURE.wallCabinet },
  { id: 'desk', label: 'Desk', rect: FURNITURE.desk },
  { id: 'rug', label: 'Rug — a woven pattern', rect: FURNITURE.rug },
  { id: 'lock-keypad', label: 'Lock 1 — keypad', rect: DOOR_LOCKS.keypad },
  { id: 'lock-dial', label: 'Lock 2 — symbol dial', rect: DOOR_LOCKS.dial },
  { id: 'lock-brass', label: 'Lock 3 — brass keyhole', rect: DOOR_LOCKS.brassKey },
];

export function hotspotAtPoint(x, y) {
  // Later hotspots win ties: the door locks sit inside the door's rectangle.
  for (let i = HOTSPOTS.length - 1; i >= 0; i--) {
    const h = HOTSPOTS[i];
    const r = h.rect;
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return h;
  }
  return null;
}

export function pointInsideRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
