// puzzles.js — the three locks of the archive door and how each clue derives its answer.
// Every answer is computed from a clue the player can read in the room, never hard-coded
// into a lock without its derivation living here beside it.

// The four season volumes on the shelf, in the order they physically stand (left to right).
// Each spine carries one digit. The desk note gives the reading order: the seasons.
export const SEASON_BOOKS_ON_SHELF = [
  { season: 'WINTER', spineDigit: '1', title: 'Winter Ledgers' },
  { season: 'SPRING', spineDigit: '7', title: 'Spring Almanac' },
  { season: 'AUTUMN', spineDigit: '9', title: 'Autumn Index' },
  { season: 'SUMMER', spineDigit: '3', title: 'Summer Records' },
];

// The desk note's order: spring first, then summer, autumn, winter.
export const SEASON_READING_ORDER = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];

// Lock A: read the spine digits in season order -> 7, 3, 9, 1.
export function deriveKeypadCodeFromBooks() {
  return SEASON_READING_ORDER.map((season) => {
    const book = SEASON_BOOKS_ON_SHELF.find((b) => b.season === season);
    return book.spineDigit;
  }).join('');
}

export function checkKeypadCode(enteredDigits) {
  return enteredDigits === deriveKeypadCodeFromBooks();
}

// The six symbols a dial wheel can show.
export const DIAL_SYMBOLS = ['STAR', 'MOON', 'EYE', 'WAVE', 'SUN', 'LEAF'];

// Lock B: the sequence the UV torch reveals on the rug, top to bottom,
// which the painting's night sky quietly repeats (star over moon over watching eye).
export const RUG_SYMBOL_ORDER_UNDER_UV = ['STAR', 'MOON', 'EYE'];

export function deriveDialSequenceFromRug() {
  return [...RUG_SYMBOL_ORDER_UNDER_UV];
}

export function checkDialSequence(wheelSymbols) {
  const answer = deriveDialSequenceFromRug();
  return wheelSymbols.length === answer.length && wheelSymbols.every((s, i) => s === answer[i]);
}

// Lock C: the brass key is forged from two halves found in two different places.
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
