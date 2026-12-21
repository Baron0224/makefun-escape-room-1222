// state.js — the whole game state and every action that can change it.
// Pure logic only: no canvas, no DOM, no audio. The renderer reads this state,
// the input layer calls these actions, and the node test solves the game through them.

import {
  addItemToInventory, removeItemFromInventory, inventoryHas, createEmptyInventory,
} from './inventory.js';
import {
  checkKeypadCode, checkDialSequence, canForgeBrassKey, checkBrassKeyLock,
  cabinetIsUnlocked, drawerIsUnlocked, doorCanOpen, DIAL_SYMBOLS,
} from './puzzles.js';

export const STAGES = [
  'find-note', 'read-books', 'enter-keypad', 'open-cabinet', 'use-torch',
  'set-dial', 'open-drawer', 'forge-key', 'use-key', 'escaped',
];

export const OBJECTIVE_BY_STAGE = {
  'find-note': 'Objective: search the desk',
  'read-books': 'Objective: read the season books',
  'enter-keypad': 'Objective: open Lock 1 (keypad)',
  'open-cabinet': 'Objective: search the wall cabinet',
  'use-torch': 'Objective: shine the torch on the rug',
  'set-dial': 'Objective: open Lock 2 (dial)',
  'open-drawer': 'Objective: search the desk drawer',
  'forge-key': 'Objective: join the two key halves',
  'use-key': 'Objective: open Lock 3 (brass key)',
  'escaped': 'Objective: escaped!',
};

export function createGameState() {
  return {
    stage: 'find-note',
    locks: {
      keypad: { open: false, entered: '' },
      dial: { open: false, wheels: ['SUN', 'WAVE', 'LEAF'] },
      brassKey: { open: false },
    },
    inventory: createEmptyInventory(),
    found: { note: false, cabinetSearched: false, drawerSearched: false },
    rugRevealedByUv: false,
    escaped: false,
    clicks: 0,
    elapsedMs: 0,
    lastProgressMs: 0,
    panel: null, // null | 'inspect' | 'keypad' | 'dial' | 'win'
    inspectTitle: '',
    inspectText: '',
    message: 'The archive door is locked three ways. The night shift is yours to end.',
    messageKind: 'info',
    selectedItem: null,
    hoverHotspotId: null,
    shotFrozen: false,
  };
}

export function tickGameClock(state, deltaMs) {
  if (state.escaped || state.shotFrozen) return;
  state.elapsedMs += Math.max(0, deltaMs);
}

export function formatElapsedClock(elapsedMs) {
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const mm = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const ss = String(totalSeconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function markProgress(state, nextStage) {
  state.stage = nextStage;
  state.lastProgressMs = state.elapsedMs;
}

function say(state, text, kind = 'info') {
  state.message = text;
  state.messageKind = kind;
}

function openInspect(state, title, text) {
  state.panel = 'inspect';
  state.inspectTitle = title;
  state.inspectText = text;
}

export function closePanel(state) {
  if (state.panel === 'win') return;
  state.panel = null;
}

export function countClick(state) {
  state.clicks += 1;
}

// --- Hotspot actions -------------------------------------------------------

export function inspectDesk(state) {
  countClick(state);
  if (!state.found.note) {
    state.found.note = true;
    addItemToInventory(state.inventory, 'desk-note');
    openInspect(state, 'DESK NOTE — TAKEN',
      'A note in the archivist’s hand:\n“Shelve by the seasons, archivist: spring first, then summer, autumn, winter. The spines remember what the door forgets.”\nThe note is in your inventory.');
    say(state, 'Picked up: DESK NOTE. The spines remember…', 'pickup');
    markProgress(state, 'read-books');
    return { sound: 'pickup' };
  }
  if (drawerIsUnlocked(state.locks) && !state.found.drawerSearched) {
    return searchDrawer(state);
  }
  if (!drawerIsUnlocked(state.locks)) {
    openInspect(state, 'DESK',
      'Ledgers, a cold lamp, and one locked drawer. A small plate reads: “The drawer answers to two open locks.”');
    say(state, 'The desk drawer will not move. It answers to two open locks.');
    return { sound: 'clunk' };
  }
  openInspect(state, 'DESK', 'The drawer is empty now. The desk has given all it can.');
  return { sound: 'click' };
}

export function searchDrawer(state) {
  if (!drawerIsUnlocked(state.locks)) {
    say(state, 'The drawer is locked fast. Two locks must open first.', 'error');
    return { sound: 'clunk', refused: true };
  }
  state.found.drawerSearched = true;
  addItemToInventory(state.inventory, 'key-shaft');
  openInspect(state, 'DESK DRAWER — OPEN',
    'Inside, wrapped in cloth: the toothed shaft of a brass key. It is in your inventory.');
  say(state, 'Picked up: KEY SHAFT. A bow without teeth is only half a key…', 'pickup');
  markProgress(state, 'forge-key');
  return { sound: 'pickup' };
}

export function inspectBookshelf(state) {
  countClick(state);
  const lines = [
    'Four season volumes stand out of order. Each spine carries one digit:',
    'WINTER — 1    SPRING — 7    AUTUMN — 9    SUMMER — 3',
  ];
  if (inventoryHas(state.inventory, 'desk-note')) {
    lines.push('The note says: spring first, then summer, autumn, winter.');
    lines.push('Read in that order, the spines give the keypad its code.');
    if (state.stage === 'read-books') markProgress(state, 'enter-keypad');
  } else {
    lines.push('Without an order to read them in, the digits are just four numbers.');
  }
  openInspect(state, 'BOOKSHELF — SEASON VOLUMES', lines.join('\n'));
  say(state, 'Four books, four digits, one order hidden in plain sight.');
  return { sound: 'click' };
}

export function inspectPainting(state) {
  countClick(state);
  openInspect(state, 'PAINTING — NIGHT SKY',
    'A star hangs over a crescent moon, and below them both, a single watching eye.\nThree symbols, in that order, painted by someone who liked riddles.');
  say(state, 'Star, moon, eye. The painting keeps the same secret as something else here.');
  return { sound: 'click' };
}

export function inspectClock(state) {
  countClick(state);
  openInspect(state, 'WALL CLOCK — STOPPED',
    'The hands froze at 11:47. Whoever locked this room left in a hurry — or never left at all.');
  say(state, '11:47. A stopped clock is a witness that cannot speak.');
  return { sound: 'click' };
}

export function inspectCabinet(state) {
  countClick(state);
  if (!cabinetIsUnlocked(state.locks)) {
    openInspect(state, 'WALL CABINET — LOCKED',
      'A steel cabinet. Its latch is wired to the door’s first lock: “No keypad, no cabinet.”');
    say(state, 'The cabinet is wired to Lock 1. Open the keypad first.', 'error');
    return { sound: 'clunk', refused: true };
  }
  if (!state.found.cabinetSearched) {
    state.found.cabinetSearched = true;
    addItemToInventory(state.inventory, 'uv-torch');
    addItemToInventory(state.inventory, 'key-bow');
    openInspect(state, 'WALL CABINET — OPEN',
      'Inside: a violet UV torch, and the round bow of a brass key — a handle with no teeth.\nBoth are in your inventory.');
    say(state, 'Picked up: UV TORCH and KEY BOW.', 'pickup');
    markProgress(state, 'use-torch');
    return { sound: 'pickup' };
  }
  openInspect(state, 'WALL CABINET', 'Empty shelves and a smell of dust. The cabinet has given all it can.');
  return { sound: 'click' };
}

export function inspectRug(state) {
  countClick(state);
  if (!inventoryHas(state.inventory, 'uv-torch')) {
    openInspect(state, 'RUG',
      'A woven diamond pattern in dull red and grey. It looks too plain to be only decoration — but plain eyes see nothing more.');
    say(state, 'The rug hides something plain eyes cannot see.');
    return { sound: 'click' };
  }
  return shineTorchOnRug(state);
}

export function shineTorchOnRug(state) {
  if (!inventoryHas(state.inventory, 'uv-torch')) {
    say(state, 'You need the UV torch first.', 'error');
    return { sound: 'clunk', refused: true };
  }
  state.rugRevealedByUv = true;
  openInspect(state, 'RUG — UNDER UV LIGHT',
    'Hidden ink blooms violet across the weave, three symbols in a column:\nSTAR  →  MOON  →  EYE\nThe painting’s night sky shows the same three, in the same order.');
  say(state, 'The rug glows: STAR, MOON, EYE. The dial is waiting.', 'pickup');
  markProgress(state, 'set-dial');
  return { sound: 'chime' };
}

// --- Lock actions ----------------------------------------------------------

export function openKeypadPanel(state) {
  countClick(state);
  if (state.locks.keypad.open) {
    say(state, 'Lock 1 is open. The keypad rests, its green light steady.');
    return { sound: 'click' };
  }
  state.panel = 'keypad';
  return { sound: 'click' };
}

export function pressKeypadDigit(state, digit) {
  if (state.locks.keypad.open) return { sound: 'click' };
  if (state.locks.keypad.entered.length >= 4) return { sound: 'clunk' };
  state.locks.keypad.entered += String(digit);
  return { sound: 'beep' };
}

export function clearKeypadEntry(state) {
  state.locks.keypad.entered = '';
  return { sound: 'click' };
}

export function submitKeypadCode(state) {
  const entered = state.locks.keypad.entered;
  if (checkKeypadCode(entered)) {
    state.locks.keypad.open = true;
    state.locks.keypad.entered = '';
    state.panel = null;
    say(state, 'Lock 1 clicks open — and somewhere, the wall cabinet’s latch releases.', 'unlock');
    markProgress(state, 'open-cabinet');
    return { sound: 'unlock', accepted: true };
  }
  state.locks.keypad.entered = '';
  say(state, 'The keypad buzzes red. The spines, read in season order, disagree.', 'error');
  return { sound: 'error', accepted: false };
}

export function openDialPanel(state) {
  countClick(state);
  if (state.locks.dial.open) {
    say(state, 'Lock 2 is open. The dial rests on STAR, MOON, EYE.');
    return { sound: 'click' };
  }
  if (!state.locks.keypad.open) {
    say(state, 'The dial’s cover is sealed until Lock 1 opens. One lock at a time.', 'error');
    return { sound: 'clunk', refused: true };
  }
  state.panel = 'dial';
  return { sound: 'click' };
}

export function turnDialWheel(state, wheelIndex, direction = 1) {
  if (state.locks.dial.open) return { sound: 'click' };
  const wheels = state.locks.dial.wheels;
  const at = DIAL_SYMBOLS.indexOf(wheels[wheelIndex]);
  const next = (at + direction + DIAL_SYMBOLS.length) % DIAL_SYMBOLS.length;
  wheels[wheelIndex] = DIAL_SYMBOLS[next];
  return { sound: 'tick' };
}

export function submitDialSequence(state) {
  if (checkDialSequence(state.locks.dial.wheels)) {
    state.locks.dial.open = true;
    state.panel = null;
    say(state, 'Lock 2 turns with a deep clunk — and the desk drawer’s latch releases.', 'unlock');
    markProgress(state, 'open-drawer');
    return { sound: 'unlock', accepted: true };
  }
  say(state, 'The dial resists. Three symbols, in the order the room insists on.', 'error');
  return { sound: 'error', accepted: false };
}

export function forgeBrassKey(state) {
  countClick(state);
  if (!canForgeBrassKey(state.inventory)) {
    say(state, 'Two halves make the key: a bow and a shaft. You do not hold both yet.', 'error');
    return { sound: 'clunk', refused: true };
  }
  removeItemFromInventory(state.inventory, 'key-bow');
  removeItemFromInventory(state.inventory, 'key-shaft');
  addItemToInventory(state.inventory, 'brass-key');
  openInspect(state, 'BRASS KEY — FORGED',
    'The shaft clicks into the bow. One whole brass key, heavy and warm from your hands.');
  say(state, 'Forged: BRASS KEY. The third lock is waiting.', 'pickup');
  markProgress(state, 'use-key');
  return { sound: 'chime' };
}

export function useBrassKeyOnDoor(state) {
  countClick(state);
  if (!checkBrassKeyLock(state.inventory)) {
    say(state, 'The keyhole is empty brass. You need the whole brass key — bow and shaft joined.', 'error');
    return { sound: 'clunk', refused: true };
  }
  if (!state.locks.keypad.open || !state.locks.dial.open) {
    say(state, 'The key turns, but two locks still hold the door. Open them first.', 'error');
    return { sound: 'clunk', refused: true };
  }
  state.locks.brassKey.open = true;
  if (doorCanOpen(state.locks)) {
    state.escaped = true;
    state.panel = 'win';
    say(state, 'Three locks open. The archive door swings into the morning.', 'unlock');
    markProgress(state, 'escaped');
    return { sound: 'win', accepted: true };
  }
  return { sound: 'clunk', refused: true };
}

export function selectInventoryItem(state, itemId) {
  countClick(state);
  if (!inventoryHas(state.inventory, itemId)) return { sound: 'clunk' };
  if (itemId === 'key-bow' || itemId === 'key-shaft') {
    if (canForgeBrassKey(state.inventory)) return forgeBrassKey(state);
    state.selectedItem = itemId;
    say(state, 'One half of a key. Find its other half to join them.');
    return { sound: 'click' };
  }
  if (itemId === 'uv-torch') {
    state.selectedItem = itemId;
    say(state, 'UV torch in hand. Click the rug to shine it.');
    return { sound: 'click' };
  }
  if (itemId === 'brass-key') {
    state.selectedItem = itemId;
    say(state, 'Brass key in hand. Click Lock 3 on the door.');
    return { sound: 'click' };
  }
  state.selectedItem = itemId;
  return { sound: 'click' };
}

export function useSelectedItemOnHotspot(state, hotspotId) {
  if (state.selectedItem === 'uv-torch' && hotspotId === 'rug') {
    state.selectedItem = null;
    return shineTorchOnRug(state);
  }
  if (state.selectedItem === 'brass-key' && hotspotId === 'lock-brass') {
    state.selectedItem = null;
    return useBrassKeyOnDoor(state);
  }
  return null;
}

export function openLocksCount(state) {
  return [state.locks.keypad.open, state.locks.dial.open, state.locks.brassKey.open]
    .filter(Boolean).length;
}

export function restartGame(state) {
  const fresh = createGameState();
  Object.assign(state, fresh);
  return state;
}
