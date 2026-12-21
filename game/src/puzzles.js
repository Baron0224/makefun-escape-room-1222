// puzzles.js — the three locks of the archive door and how each clue derives its answer.
// Every answer is computed from clues the player can read in the room, never hard-coded
// into a lock without its derivation living here beside it. Lock 2 is the deep one: it
// needs TWO clues combined — the rug gives the ring, the spring spine gives the start.

// The four season volumes on the shelf, in the order they physically stand (left to right).
// Each spine carries one digit AND one small stamped symbol. The desk note gives the
// reading order (the seasons) and a margin verse about where the ring begins.
export const SEASON_BOOKS_ON_SHELF = [
  { season: 'WINTER', spineDigit: '1', spineSymbol: 'WAVE', title: 'Winter Ledgers' },
  { season: 'SPRING', spineDigit: '7', spineSymbol: 'MOON', title: 'Spring Almanac' },
  { season: 'AUTUMN', spineDigit: '9', spineSymbol: 'STAR', title: 'Autumn Index' },
  { season: 'SUMMER', spineDigit: '3', spineSymbol: 'EYE', title: 'Summer Records' },
];

// The desk note's order: spring first, then summer, autumn, winter.
export const SEASON_READING_ORDER = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];

// Lock 1: read the spine digits in season order -> 7, 3, 9, 1.
export function deriveKeypadCodeFromBooks() {
  return SEASON_READING_ORDER.map((season) => {
    const book = SEASON_BOOKS_ON_SHELF.find((b) => b.season === season);
    return book.spineDigit;
  }).join('');
}

// The red herring: the stopped clock reads 11:47, and someone scratched "1147"
// into the desk. The desk note crosses it out in the margin — the clock lies.
export const DECOY_KEYPAD_CODE_FROM_CLOCK = '1147';

export function isDecoyKeypadCode(enteredDigits) {
  return enteredDigits === DECOY_KEYPAD_CODE_FROM_CLOCK;
}

export function checkKeypadCode(enteredDigits) {
  if (isDecoyKeypadCode(enteredDigits)) return false;
  return enteredDigits === deriveKeypadCodeFromBooks();
}

// The six symbols a dial wheel can show.
export const DIAL_SYMBOLS = ['STAR', 'MOON', 'EYE', 'WAVE', 'SUN', 'LEAF'];

// Lock 2, clue one (the UV rug): hidden ink forms a RING of three symbols with
// arrows running around it — STAR leads to MOON, MOON to EYE, EYE back to STAR.
// A ring has no beginning, so this clue alone fixes the cycle, not the sequence:
// three rotations fit it, and the dial refuses two of them.
export const RUG_RING_ORDER_UNDER_UV = ['STAR', 'MOON', 'EYE'];

export function deriveDialRingFromRug() {
  return [...RUG_RING_ORDER_UNDER_UV];
}

// Lock 2, clue two (the margin verse + the spring spine): the note's verse says
// "Begin where the year begins" — spring is the year's first season, and the
// spring volume's spine is stamped with the MOON. The ring starts at the MOON.
export function deriveDialStartSymbolFromSpringSpine() {
  const spring = SEASON_BOOKS_ON_SHELF.find((b) => b.season === SEASON_READING_ORDER[0]);
  return spring.spineSymbol;
}

// The two clues combined: walk the rug's ring starting from the spring symbol.
// MOON -> EYE -> STAR. Neither clue alone reaches this answer.
export function rotateRingToStartSymbol(ringOrder, startSymbol) {
  const at = ringOrder.indexOf(startSymbol);
  if (at === -1) return null;
  return ringOrder.map((_, i) => ringOrder[(at + i) % ringOrder.length]);
}

export function deriveDialSequenceFromTwoClues() {
  return rotateRingToStartSymbol(deriveDialRingFromRug(), deriveDialStartSymbolFromSpringSpine());
}

export function checkDialSequence(wheelSymbols) {
  const answer = deriveDialSequenceFromTwoClues();
  return wheelSymbols.length === answer.length && wheelSymbols.every((s, i) => s === answer[i]);
}

// Is this wheel setting a rotation of the rug's ring (right cycle, maybe wrong start)?
// The dial's refusal message uses this to tell the player the ring is right but
// the beginning is wrong — feedback that points at the second clue, not at guessing.
export function isRotationOfRugRing(wheelSymbols) {
  const ring = deriveDialRingFromRug();
  if (wheelSymbols.length !== ring.length) return false;
  return ring.some((start) => {
    const rotated = rotateRingToStartSymbol(ring, start);
    return rotated.every((s, i) => s === wheelSymbols[i]);
  });
}

// Lock 3: the brass key is forged from two halves found in two different places.
export function canForgeBrassKey(inventoryItemIds) {
  return inventoryItemIds.includes('key-bow') && inventoryItemIds.includes('key-shaft');
}

export function checkBrassKeyLock(inventoryItemIds) {
  return inventoryItemIds.includes('brass-key');
}

// The chain gates: each lock's reward is locked behind the previous lock.
export function cabinetIsUnlocked(locks) {
  return locks.keypad.open === true;
}

export function drawerIsUnlocked(locks) {
  return locks.keypad.open === true && locks.dial.open === true;
}

export function doorCanOpen(locks) {
  return locks.keypad.open && locks.dial.open && locks.brassKey.open;
}
