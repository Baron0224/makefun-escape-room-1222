// test_solve.mjs — proves the escape room is solvable and its locks refuse
// wrong answers, by playing the pure logic modules exactly as a player would.
// v2 adds: the two-clue dial (ring + spring stamp), the crossed-out decoy code,
// the clue journal, wrong-attempt/hint counting, and the escape rating.
// Run: node test_solve.mjs

import {
  createGameState, inspectDesk, inspectBookshelf, inspectPainting, openKeypadPanel,
  pressKeypadDigit, submitKeypadCode, inspectCabinet, shineTorchOnRug, openDialPanel,
  turnDialWheel, submitDialSequence, searchDrawer, forgeBrassKey, useBrassKeyOnDoor,
  closePanel, tickGameClock, recordHintUsed, openJournalPanel, selectInventoryItem,
} from './game/src/state.js';
import {
  deriveKeypadCodeFromBooks, deriveDialRingFromRug, deriveDialStartSymbolFromSpringSpine,
  deriveDialSequenceFromTwoClues, rotateRingToStartSymbol, checkDialSequence,
  isRotationOfRugRing, isDecoyKeypadCode, DECOY_KEYPAD_CODE_FROM_CLOCK,
} from './game/src/puzzles.js';
import { isHintUnlocked, currentHintText, STALL_MS_BEFORE_HINT } from './game/src/hints.js';
import { journalHasClue, journalHoldsBothDialClues } from './game/src/journal.js';
import { computeEscapeScore, computeEscapeRating } from './game/src/rating.js';

let passed = 0;
let failed = 0;
function check(name, condition) {
  if (condition) { passed++; console.log(`PASS  ${name}`); }
  else { failed++; console.log(`FAIL  ${name}`); }
}

function setDialWheels(state, target) {
  target.forEach((want, wheel) => {
    let guard = 0;
    while (state.locks.dial.wheels[wheel] !== want && guard++ < 12) turnDialWheel(state, wheel, 1);
  });
}

function reachDialStage(state) {
  inspectDesk(state); closePanel(state);
  inspectBookshelf(state); closePanel(state);
  openKeypadPanel(state);
  for (const d of ['7', '3', '9', '1']) pressKeypadDigit(state, d);
  submitKeypadCode(state);
  inspectCabinet(state); closePanel(state);
  shineTorchOnRug(state); closePanel(state);
}

// --- Clue derivations -------------------------------------------------------

check('keypad code derives from season spines as 7391', deriveKeypadCodeFromBooks() === '7391');
check('rug clue alone derives only the ring STAR MOON EYE',
  deriveDialRingFromRug().join(',') === 'STAR,MOON,EYE');
check('spring spine stamp derives the ring start as MOON',
  deriveDialStartSymbolFromSpringSpine() === 'MOON');
check('two clues combined derive MOON EYE STAR',
  deriveDialSequenceFromTwoClues().join(',') === 'MOON,EYE,STAR');
check('rotating the ring to MOON gives the two-clue answer',
  rotateRingToStartSymbol(['STAR', 'MOON', 'EYE'], 'MOON').join(',') === 'MOON,EYE,STAR');
check('the ring alone (STAR first) is NOT the dial answer',
  checkDialSequence(['STAR', 'MOON', 'EYE']) === false);
check('the other wrong rotation (EYE first) is NOT the dial answer',
  checkDialSequence(['EYE', 'STAR', 'MOON']) === false);
check('a non-ring symbol set is NOT the dial answer',
  checkDialSequence(['MOON', 'EYE', 'SUN']) === false);
check('STAR MOON EYE is recognized as a ring rotation (right ring, wrong start)',
  isRotationOfRugRing(['STAR', 'MOON', 'EYE']) === true);
check('MOON EYE SUN is not a ring rotation',
  isRotationOfRugRing(['MOON', 'EYE', 'SUN']) === false);
check('1147 is identified as the clock decoy code',
  isDecoyKeypadCode(DECOY_KEYPAD_CODE_FROM_CLOCK) === true && DECOY_KEYPAD_CODE_FROM_CLOCK === '1147');

// --- The decoy and wrong codes are refused, and counted ---------------------

{
  const s = createGameState();
  inspectDesk(s); closePanel(s);
  openKeypadPanel(s);
  for (const d of ['1', '1', '4', '7']) pressKeypadDigit(s, d);
  const decoyResult = submitKeypadCode(s);
  check('decoy code 1147 is rejected by the keypad',
    decoyResult.accepted === false && s.locks.keypad.open === false);
  check('decoy refusal names the crossed-out lie',
    s.message.includes('1147') && s.message.includes('crossed out'));
  check('a wrong attempt is counted and shakes the panel',
    s.wrongAttempts === 1 && s.anim.shakeMs > 0 && s.anim.redFlashMs > 0);
  openKeypadPanel(s);
  for (const d of ['1', '2', '3', '4']) pressKeypadDigit(s, d);
  check('an ordinary wrong code is also rejected', submitKeypadCode(s).accepted === false);
  check('wrong attempts accumulate', s.wrongAttempts === 2);
  check('cabinet refuses before Lock 1 opens', inspectCabinet(s).refused === true);
}

// --- The dial needs BOTH clues: right ring, wrong start is refused ---------

{
  const s = createGameState();
  reachDialStage(s);
  openDialPanel(s);
  setDialWheels(s, ['STAR', 'MOON', 'EYE']); // the ring, begun at the wrong place
  const ringOnly = submitDialSequence(s);
  check('ring with the wrong start is refused by the dial',
    ringOnly.accepted === false && s.locks.dial.open === false);
  check('wrong-start refusal points at the second clue',
    s.message.includes('beginning is wrong') && s.message.includes('year begins'));
  setDialWheels(s, ['EYE', 'STAR', 'MOON']); // the other wrong rotation
  check('the other wrong rotation is refused too', submitDialSequence(s).accepted === false);
  setDialWheels(s, ['MOON', 'EYE', 'SUN']); // not even the ring
  check('a non-ring sequence is refused', submitDialSequence(s).accepted === false);
  check('three dial refusals were counted', s.wrongAttempts === 3);
  check('drawer refuses before Lock 2 opens', searchDrawer(s).refused === true);
  check('brass lock refuses before the key is found', useBrassKeyOnDoor(s).refused === true);
  check('forging refuses with only one key half', forgeBrassKey(s).refused === true);
  // Wheel turns carry spin the renderer draws.
  turnDialWheel(s, 0, 1);
  check('turning a wheel sets its spin animation', s.anim.wheelSpin[0] !== 0);
}

// --- The journal records clues as they are found ----------------------------

{
  const s = createGameState();
  check('journal starts empty', s.journal.length === 0);
  inspectDesk(s); closePanel(s);
  check('taking the note journals the season order',
    journalHasClue(s.journal, 'note-season-order'));
  check('taking the note journals the margin verse',
    journalHasClue(s.journal, 'note-margin-verse'));
  check('taking the note journals the ruled-out decoy',
    journalHasClue(s.journal, 'decoy-clock-code-ruled-out'));
  inspectBookshelf(s); closePanel(s);
  check('reading the shelf journals the spine digits',
    journalHasClue(s.journal, 'spine-digits'));
  check('reading the shelf journals the spring stamp',
    journalHasClue(s.journal, 'spring-spine-symbol'));
  inspectPainting(s); closePanel(s);
  check('viewing the painting journals the ring',
    journalHasClue(s.journal, 'painting-ring'));
  check('both dial clues are not held before the UV reveal',
    journalHoldsBothDialClues(s.journal) === false);
  openKeypadPanel(s);
  for (const d of ['7', '3', '9', '1']) pressKeypadDigit(s, d);
  submitKeypadCode(s);
  inspectCabinet(s); closePanel(s);
  shineTorchOnRug(s); closePanel(s);
  check('the UV reveal journals the rug ring',
    journalHasClue(s.journal, 'rug-ring-under-uv'));
  check('after the UV reveal the journal holds both dial clues',
    journalHoldsBothDialClues(s.journal) === true);
  openJournalPanel(s);
  check('the journal panel opens on demand', s.panel === 'journal');
  closePanel(s);
  selectInventoryItem(s, 'desk-note');
  check('clicking the desk note reopens the journal', s.panel === 'journal');
  closePanel(s);
  inspectDesk(s); closePanel(s); // re-reading the desk must not duplicate clues
  const unique = new Set(s.journal);
  check('re-inspecting never duplicates a journal clue', unique.size === s.journal.length);
}

// --- Hints: stall-gated, and counted when used ------------------------------

{
  const s = createGameState();
  check('hint is locked at the start', isHintUnlocked(s) === false && currentHintText(s) === null);
  tickGameClock(s, STALL_MS_BEFORE_HINT - 1000);
  check('hint still locked just before the stall limit', isHintUnlocked(s) === false);
  tickGameClock(s, 2000);
  check('hint unlocks after 45s without progress',
    isHintUnlocked(s) === true && typeof currentHintText(s) === 'string');
  recordHintUsed(s);
  check('using a hint is counted for the rating', s.hintsUsed === 1);
  inspectDesk(s); // progress resets the stall clock
  check('progress locks the hint again', isHintUnlocked(s) === false);
}

// --- Rating arithmetic -------------------------------------------------------

check('a flawless fast run scores 1000 and grades S',
  computeEscapeScore({ elapsedMs: 0, hintsUsed: 0, wrongAttempts: 0, moves: 20 }) === 1000
  && computeEscapeRating({ elapsedMs: 0, hintsUsed: 0, wrongAttempts: 0, moves: 20 }).grade === 'S');
check('hints and wrong attempts lower the score',
  computeEscapeScore({ elapsedMs: 0, hintsUsed: 2, wrongAttempts: 3, moves: 20 }) === 1000 - 180 - 135);
check('a slow, hint-heavy run grades below S',
  computeEscapeRating({ elapsedMs: 20 * 60000, hintsUsed: 3, wrongAttempts: 4, moves: 80 }).grade !== 'S');
check('the score never goes negative',
  computeEscapeScore({ elapsedMs: 999 * 60000, hintsUsed: 99, wrongAttempts: 99, moves: 9999 }) === 0);

// --- Animations advance with the clock ---------------------------------------

{
  const s = createGameState();
  reachDialStage(s); // Lock 1 open, rug revealed
  tickGameClock(s, 1000);
  check('cabinet slide animates open after Lock 1', s.anim.cabinetSlide > 0);
  check('UV glow animates in after the torch', s.anim.uvGlow > 0);
  check('drawer stays shut before Lock 2', s.anim.drawerSlide === 0);
}

// --- The full solve chain, start to escape, in the order the clues demand ---

{
  const s = createGameState();
  inspectDesk(s); closePanel(s);
  check('desk note is in the inventory', s.inventory.includes('desk-note'));
  inspectBookshelf(s); closePanel(s);
  openKeypadPanel(s);
  for (const d of deriveKeypadCodeFromBooks()) pressKeypadDigit(s, d);
  check('derived keypad code opens Lock 1', submitKeypadCode(s).accepted === true);
  inspectCabinet(s); closePanel(s);
  check('cabinet yields torch and key bow',
    s.inventory.includes('uv-torch') && s.inventory.includes('key-bow'));
  shineTorchOnRug(s); closePanel(s);
  check('torch reveals the rug ring', s.rugRevealedByUv === true);
  openDialPanel(s);
  // The intended solve reads BOTH clues: the ring from the rug, the start
  // (MOON) from the spring spine stamp named by the note's verse.
  const target = deriveDialSequenceFromTwoClues();
  setDialWheels(s, target);
  check('dial wheels reach the two-clue answer MOON EYE STAR',
    s.locks.dial.wheels.join(',') === 'MOON,EYE,STAR');
  check('two-clue dial sequence opens Lock 2', submitDialSequence(s).accepted === true);
  searchDrawer(s); closePanel(s);
  check('drawer yields the key shaft', s.inventory.includes('key-shaft'));
  forgeBrassKey(s); closePanel(s);
  check('two halves forge the brass key', s.inventory.includes('brass-key'));
  const win = useBrassKeyOnDoor(s);
  check('brass key opens Lock 3 and the archivist escapes',
    win.accepted === true && s.escaped === true && s.panel === 'win' && s.stage === 'escaped');
  check('escaping computes a rating', s.rating !== null && typeof s.rating.grade === 'string');
  check('a clean solve rates S', s.rating.grade === 'S');
  check('the clean solve used no hints and made no wrong attempts',
    s.hintsUsed === 0 && s.wrongAttempts === 0);
  tickGameClock(s, 3000);
  check('morning light spills through the opened door', s.anim.doorLight > 0);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
