// rating.js — how a finished escape is judged: time is the spine of the grade,
// and every hint taken and every wrong attempt bends it down. Pure arithmetic,
// so the node test can prove the grades without playing the room.

export const RATING_GRADES = [
  { grade: 'S', title: 'Master Archivist — flawless night work' },
  { grade: 'A', title: 'Senior Archivist — clean and quick' },
  { grade: 'B', title: 'Archivist — out before the shelves woke' },
  { grade: 'C', title: 'Night Owl — out, eventually' },
];

// A perfect run starts at 1000. Minutes cost slowly; hints and wrong attempts
// cost more, because they are the two ways of not understanding the room.
export function computeEscapeScore({ elapsedMs = 0, hintsUsed = 0, wrongAttempts = 0, moves = 0 } = {}) {
  const minutes = elapsedMs / 60000;
  let score = 1000;
  score -= Math.floor(minutes) * 12;
  score -= hintsUsed * 90;
  score -= wrongAttempts * 45;
  score -= Math.max(0, moves - 40) * 2;
  return Math.max(0, score);
}

export function gradeForScore(score) {
  if (score >= 880) return RATING_GRADES[0];
  if (score >= 720) return RATING_GRADES[1];
  if (score >= 520) return RATING_GRADES[2];
  return RATING_GRADES[3];
}

export function computeEscapeRating(runStats) {
  const score = computeEscapeScore(runStats);
  const { grade, title } = gradeForScore(score);
  return { score, grade, title };
}
