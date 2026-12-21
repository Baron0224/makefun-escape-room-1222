// state.js — the whole game state and every action that can change it.
// Pure logic only: no canvas, no DOM, no audio. The renderer reads this state,
// the input layer calls these actions, and the node test solves the game through them.

import {
  addItemToInventory, removeItemFromInventory, inventoryHas, createEmptyInventory,
} from './inventory.js';
import {
  checkKeypadCode, checkDialSequence, canForgeBrassKey, checkBrassKeyLock,
  cabinetIsUnlocked, drawerIsUnlocked, doorCanOpen, DIAL_SYMBOLS,
  isDecoyKeypadCode, isRotationOfRugRing,
} from './puzzles.js';
import { createEmptyJournal, recordClueInJournal } from './journal.js';
import { computeEscapeRating } from './rating.js';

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
  'set-dial': 'Objective: open Lock 2 (ring + spring stamp)',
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
    journal: createEmptyJournal(),
    found: { note: false, cabinetSearched: false, drawerSearched: false },
    rugRevealedByUv: false,
    escaped: false,
    clicks: 0,
    hintsUsed: 0,
    wrongAttempts: 0,
    rating: null,
    elapsedMs: 0,
    lastProgressMs: 0,
    panel: null, // null | 'inspect' | 'keypad' | 'dial' | 'journal' | 'win'
    inspectTitle: '',
    inspectText: '',
    message: 'The archive door is locked three ways. The night shift is yours to end.',
    messageKind: 'info',
    selectedItem: null,
    hoverHotspotId: null,
    shotFrozen: false,
    // Animation progress the renderer reads (0..1 unless noted). tickGameClock
    // advances these toward their targets, so clicks answer with motion.
    anim: {
      cabinetSlide: 0,   // cabinet door swings open after Lock 1
      drawerSlide: 0,    // desk drawer slides out after Lock 2
      uvGlow: 0,         // violet bloom on the rug after the torch
      doorLight: 0,      // morning light spilling through the opened door
      wheelSpin: [0, 0, 0], // per-wheel spin offset in radians, decays to 0
      shakeMs: 0,        // remaining panel-shake time after a wrong attempt
      redFlashMs: 0,     // remaining red-flash time after a wrong attempt
    },
  };
}

export function tickGameClock(state, deltaMs) {
  if (state.shotFrozen) return;
  const step = Math.max(0, deltaMs);
  if (!state.escaped) state.elapsedMs += step;
  // Animations keep breathing even on the win screen (the light keeps spilling).
  const anim = state.anim;
  const easeToward = (value, target, ratePerSecond) => {
    const move = (step / 1000) * ratePerSecond;
    if (value < target) return Math.min(target, value + move);
    return Math.max(target, value - move);
  };
  anim.cabinetSlide = easeToward(anim.cabinetSlide, state.locks.keypad.open ? 1 : 0, 2.2);
  anim.drawerSlide = easeToward(anim.drawerSlide, state.locks.dial.open ? 1 : 0, 2.2);
  anim.uvGlow = easeToward(anim.uvGlow, state.rugRevealedByUv ? 1 : 0, 1.6);
  anim.doorLight = easeToward(anim.doorLight, state.escaped ? 1 : 0, 0.9);
  anim.wheelSpin = anim.wheelSpin.map((spin) => {
    const decayed = spin * Math.pow(0.0015, step / 1000);
    return Math.abs(decayed) < 0.002 ? 0 : decayed;
  });
  anim.shakeMs = Math.max(0, anim.shakeMs - step);
  anim.redFlashMs = Math.max(0, anim.redFlashMs - step);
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

// A wrong attempt shakes the panel and flashes it red, and counts against the rating.
function registerWrongAttempt(state) {
  state.wrongAttempts += 1;
  state.anim.shakeMs = 380;
  state.anim.redFlashMs = 420;
}

// The hint button calls this when a hint is actually shown, so the rating can count it.
export function recordHintUsed(state) {
  state.hintsUsed += 1;
  return { sound: 'chime' };
}

export function openJournalPanel(state) {
  countClick(state);
  state.panel = 'journal';
  return { sound: 'click' };
}

// --- Hotspot actions -------------------------------------------------------

export function inspectDesk(state) {
  countClick(state);
  if (!state.found.note) {
    state.found.note = true;
    addItemToInventory(state.inventory, 'desk-note');
    recordClueInJournal(state.journal, 'note-season-order');
    recordClueInJournal(state.journal, 'note-margin-verse');
    recordClueInJournal(state.journal, 'decoy-clock-code-ruled-out');
    openInspect(state, 'DESK NOTE — TAKEN',
      'A note in the archivist’s hand:\n“Shelve by the seasons, archivist: spring first, then summer, autumn, winter. The spines remember what the door forgets.”\nIn the margin, a verse: “Begin where the year begins — the first season’s sign opens the ring.”\nBelow it, “1147” — scratched into the desk, crossed out here: “The clock lies. Trust the spines.”\nThe note is in your inventory. Its clues are in your journal (J).');
    say(state, 'Picked up: DESK NOTE. Three clues written into your journal.', 'pickup');
    markProgress(state, 'read-books');
    return { sound: 'pickup' };
  }
  if (drawerIsUnlocked(state.locks) && !state.found.drawerSearched) {
    return searchDrawer(state);
  }
  if (!drawerIsUnlocked(state.locks)) {
    recordClueInJournal(state.journal, 'drawer-two-locks');
    openInspect(state, 'DESK',
      'Ledgers, a flickering lamp, and one locked drawer. A small plate reads: “The drawer answers to two open locks.”\nScratched into the desktop, then crossed out with a harder hand: 1147.');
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
  recordClueInJournal(state.journal, 'spine-digits');
  recordClueInJournal(state.journal, 'spring-spine-symbol');
  const lines = [
    'Four season volumes stand out of order. Each spine carries one digit and one stamped symbol:',
    'WINTER — 1 · WAVE    SPRING — 7 · MOON    AUTUMN — 9 · STAR    SUMMER — 3 · EYE',
  ];
  if (inventoryHas(state.inventory, 'desk-note')) {
    lines.push('The note says: spring first, then summer, autumn, winter.');
    lines.push('Read in that order, the digits give the keypad its code: 7 3 9 1.');
    lines.push('And the verse — “begin where the year begins”: spring’s stamp is the MOON.');
    if (state.stage === 'read-books') markProgress(state, 'enter-keypad');
  } else {
    lines.push('Without an order to read them in, the digits are just four numbers.');
    lines.push('The stamps look like decoration. For now.');
  }
  openInspect(state, 'BOOKSHELF — SEASON VOLUMES', lines.join('\n'));
  say(state, 'Four books: digits for Lock 1, and a spring stamp for later. Journal updated.');
  return { sound: 'click' };
}

export function inspectPainting(state) {
  countClick(state);
  recordClueInJournal(state.journal, 'painting-ring');
  openInspect(state, 'PAINTING — A RING OF THREE',
    'A star, a crescent moon and a watching eye chase each other in a painted circle, each one leading to the next.\nA ring has no beginning. Whatever this is a picture of, something else must say where it starts.');
  say(state, 'Star, moon, eye — in a ring, with no beginning marked. Journal updated.');
  return { sound: 'click' };
}

export function inspectClock(state) {
  countClick(state);
  openInspect(state, 'WALL CLOCK — STOPPED',
    'The hands froze at 11:47. Whoever locked this room left in a hurry — or never left at all.\n11:47. The same four digits scratched into the desk… and crossed out in the archivist’s note.');
  say(state, '11:47. The note already judged this clock: it lies.');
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
  recordClueInJournal(state.journal, 'rug-ring-under-uv');
  openInspect(state, 'RUG — UNDER UV LIGHT',
    'Hidden ink blooms violet across the weave: three symbols in a ring, arrows running around it:\nSTAR  →  MOON  →  EYE  →  back to STAR\nA ring has no beginning. The dial needs a starting point — and the note’s verse says where the year begins. Check your journal (J): both clues are written there.');
  say(state, 'The rug glows: a ring of STAR, MOON, EYE. Where does it begin?', 'pickup');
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
  registerWrongAttempt(state);
  state.locks.keypad.entered = '';
  if (isDecoyKeypadCode(entered)) {
    say(state, 'The keypad buzzes red. 1147 — the clock’s lie, crossed out in the note. Trust the spines.', 'error');
  } else {
    say(state, 'The keypad buzzes red. The spines, read in season order, disagree.', 'error');
  }
  return { sound: 'error', accepted: false };
}

export function openDialPanel(state) {
  countClick(state);
  if (state.locks.dial.open) {
    say(state, 'Lock 2 is open. The dial rests on MOON, EYE, STAR — the ring, begun at spring.');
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
  // The wheel visibly spins into its new symbol, with weight: the renderer
  // draws this offset and tickGameClock decays it.
  state.anim.wheelSpin[wheelIndex] = direction * (Math.PI * 2 / DIAL_SYMBOLS.length);
  return { sound: 'tick' };
}

export function submitDialSequence(state) {
  if (checkDialSequence(state.locks.dial.wheels)) {
    state.locks.dial.open = true;
    state.panel = null;
    say(state, 'Lock 2 turns with a deep clunk — the ring, begun at the spring moon. The desk drawer’s latch releases.', 'unlock');
    markProgress(state, 'open-drawer');
    return { sound: 'unlock', accepted: true };
  }
  registerWrongAttempt(state);
  if (isRotationOfRugRing(state.locks.dial.wheels)) {
    // Right ring, wrong beginning: point at the second clue, not at guessing.
    say(state, 'The dial resists — but the ring is right. The beginning is wrong. “Begin where the year begins.”', 'error');
  } else {
    say(state, 'The dial resists. The rug’s ring and the spring stamp must agree — check your journal (J).', 'error');
  }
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
    state.rating = computeEscapeRating({
      elapsedMs: state.elapsedMs,
      hintsUsed: state.hintsUsed,
      wrongAttempts: state.wrongAttempts,
      moves: state.clicks,
    });
    say(state, 'Three locks open. The archive door swings into the morning.', 'unlock');
    markProgress(state, 'escaped');
    return { sound: 'win', accepted: true };
  }
  return { sound: 'clunk', refused: true };
}

export function selectInventoryItem(state, itemId) {
  countClick(state);
  if (!inventoryHas(state.inventory, itemId)) return { sound: 'clunk' };
  if (itemId === 'desk-note') {
    // The note is the journal's first page: clicking it reopens every clue.
    state.panel = 'journal';
    say(state, 'Your journal: every clue, written down as you found it.');
    return { sound: 'click' };
  }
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
