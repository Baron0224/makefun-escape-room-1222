// hints.js — a hint exists for every step of the chain, but the room only offers one
// after the player has stalled: 45 seconds without progress. Help arrives late, on purpose.

export const STALL_MS_BEFORE_HINT = 45000;

export const HINT_BY_STAGE = {
  'find-note': 'The desk is the archivist’s own. Start with what the archivist left on it.',
  'read-books': 'The note names an order. The bookshelf’s four season volumes each carry one digit.',
  'enter-keypad': 'Spring, summer, autumn, winter. Read the spine digits in that order.',
  'open-cabinet': 'The keypad released the wall cabinet. Look inside it.',
  'use-torch': 'The torch makes hidden ink glow. The rug’s pattern looks too plain to be only decoration.',
  'set-dial': 'The rug gives a ring — STAR, MOON, EYE, no beginning. The note’s verse gives the beginning: the year begins at spring, and spring’s spine is stamped MOON. Start the ring there.',
  'open-drawer': 'Two locks open freed the desk drawer. Something brass waits in it.',
  'forge-key': 'A bow and a shaft are one key in two pieces. Join them in your inventory.',
  'use-key': 'Three locks, one door. The brass key turns the third.',
  'escaped': 'You are out. The archive keeps its secrets a little longer.',
};

export function millisecondsSinceProgress(state) {
  return state.elapsedMs - state.lastProgressMs;
}

export function isHintUnlocked(state) {
  return millisecondsSinceProgress(state) >= STALL_MS_BEFORE_HINT;
}

export function currentHintText(state) {
  if (!isHintUnlocked(state)) return null;
  return HINT_BY_STAGE[state.stage] ?? HINT_BY_STAGE['find-note'];
}

export function secondsUntilHintUnlocks(state) {
  const left = STALL_MS_BEFORE_HINT - millisecondsSinceProgress(state);
  return Math.max(0, Math.ceil(left / 1000));
}
