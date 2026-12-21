// journal.js — the archivist's clue journal: every clue the player discovers is
// written down here, in the order it was found, so it can be reopened at any time
// instead of held in memory. The dial panel reads it too: Lock 2 needs two clues
// held side by side, and the journal is where they sit together.

export const CLUE_CATALOG = {
  'note-season-order': {
    id: 'note-season-order',
    title: 'Desk note — season order',
    text: '“Shelve by the seasons: spring first, then summer, autumn, winter. The spines remember what the door forgets.”',
  },
  'note-margin-verse': {
    id: 'note-margin-verse',
    title: 'Desk note — margin verse',
    text: '“Begin where the year begins — the first season’s sign opens the ring.”',
  },
  'decoy-clock-code-ruled-out': {
    id: 'decoy-clock-code-ruled-out',
    title: 'Desk note — a crossed-out code',
    text: '“1147” is scratched into the desk, then crossed out in the note’s margin: “The clock lies. Trust the spines.”',
  },
  'spine-digits': {
    id: 'spine-digits',
    title: 'Bookshelf — spine digits',
    text: 'WINTER 1 · SPRING 7 · AUTUMN 9 · SUMMER 3. Read in season order: 7 3 9 1.',
  },
  'spring-spine-symbol': {
    id: 'spring-spine-symbol',
    title: 'Bookshelf — spring spine stamp',
    text: 'Each season spine is stamped with a symbol. SPRING, the year’s first season, is stamped MOON.',
  },
  'painting-ring': {
    id: 'painting-ring',
    title: 'Painting — a ring of three',
    text: 'STAR, MOON and EYE chase each other in a circle. The painting marks no beginning.',
  },
  'rug-ring-under-uv': {
    id: 'rug-ring-under-uv',
    title: 'Rug — hidden ink under UV',
    text: 'A ring in violet ink: STAR → MOON → EYE → back to STAR. A ring has no beginning — something else must say where it starts.',
  },
  'drawer-two-locks': {
    id: 'drawer-two-locks',
    title: 'Desk drawer — two locks hold it',
    text: 'A plate on the drawer: “The drawer answers to two open locks.”',
  },
};

export function createEmptyJournal() {
  return [];
}

// Records a clue once; returns true only when it is newly written down.
export function recordClueInJournal(journal, clueId) {
  if (!CLUE_CATALOG[clueId]) return false;
  if (journal.includes(clueId)) return false;
  journal.push(clueId);
  return true;
}

export function journalHasClue(journal, clueId) {
  return journal.includes(clueId);
}

export function describeJournal(journal) {
  return journal.map((id) => CLUE_CATALOG[id]);
}

// The two clues Lock 2 combines, and whether the player holds both yet.
export const DIAL_CLUE_IDS = ['rug-ring-under-uv', 'spring-spine-symbol'];

export function journalHoldsBothDialClues(journal) {
  return DIAL_CLUE_IDS.every((id) => journalHasClue(journal, id));
}
