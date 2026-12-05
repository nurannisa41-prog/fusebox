// Build-time board checker: replays each board's stated solution through
// the shipped rules engine and asserts a win inside the word/heat budget.
import { BOARDS } from '../game/src/boards.js';
import { newGame, applyPlacement, scoreOf } from '../game/src/rules.js';
import { dictionarySize } from '../game/src/dictionary.js';

console.log('dictionary size:', dictionarySize());
let failed = 0;
for (const board of BOARDS) {
  const game = newGame(board);
  for (const [word, c, r, dir] of board.solution) {
    const res = applyPlacement(game, word, c, r, dir);
    if (!res.ok) {
      console.log(`board ${board.id}: ${word} rejected: ${res.message}`);
      failed += 1;
      break;
    }
    console.log(`board ${board.id}: ${word} +${res.volts}V heat=${Math.round(game.heat)}% relays=${game.relaysLit.size}/3 status=${game.status}`);
  }
  if (game.status !== 'won') {
    console.log(`board ${board.id}: NOT WON (status=${game.status})`);
    failed += 1;
  } else {
    console.log(`board ${board.id}: WIN in ${game.wordsUsed} words, score ${scoreOf(game)}`);
  }
}
// Shot-state sanity: cover placements + RUST preview validity.
import { validatePlacement } from '../game/src/rules.js';
const cover = newGame(BOARDS[0]);
applyPlacement(cover, 'NUCLEAR', 0, 1, 'H');
applyPlacement(cover, 'OCEAN', 2, 0, 'V');
const rust = validatePlacement(cover, 'RUST', 6, 1, 'V');
console.log('cover RUST preview valid:', rust.ok, 'relays:', cover.relaysLit.size, 'grounded:', cover.grounded);
// Feedback state (Rev 3): BOARD 02 POWER -> RUSTY -> GLYPH scorches and
// drives heat to 90% while still playing; EATER preview must be the
// winning move (grounds + lights the last relay).
const fb = newGame(BOARDS[1]);
let fbRes = null;
for (const [w, c, r, d] of [['POWER', 0, 0, 'H'], ['RUSTY', 4, 0, 'V'], ['GLYPH', 2, 4, 'H']]) {
  fbRes = applyPlacement(fb, w, c, r, d);
  console.log('feedback', w, fbRes.ok ? `heat=${Math.round(fb.heat)} scorches=${fbRes.scorches} status=${fb.status}` : fbRes.message);
  if (!fbRes.ok) failed += 1;
}
if (!(fb.heat >= 80 && fb.status === 'playing')) { console.log('feedback: heat/status wrong'); failed += 1; }
const eater = validatePlacement(fb, 'EATER', 2, 3, 'H');
console.log('feedback EATER preview valid:', eater.ok);
if (!eater.ok) failed += 1;
// Campaign ledger arithmetic: replay all 3 solutions, grade par stars,
// and assert the ledger totals the win frame prints (3210 PTS, 9/9).
import { parOf, starsFor } from '../game/src/boards.js';
let ledgerScore = 0;
let ledgerStars = 0;
for (const board of BOARDS) {
  const g = newGame(board);
  for (const [w, c, r, d] of board.solution) applyPlacement(g, w, c, r, d);
  const stars = starsFor(board, g.wordsUsed);
  ledgerScore += scoreOf(g);
  ledgerStars += stars;
  console.log(`ledger board ${board.id}: ${g.wordsUsed}/${parOf(board)} words, ${stars} stars, ${scoreOf(g)} PTS`);
  if (g.status !== 'won' || stars !== 3) failed += 1;
}
console.log(`ledger total: ${ledgerScore} PTS, ${ledgerStars}/9 stars`);
if (ledgerScore !== 3210 || ledgerStars !== 9) failed += 1;
// Lose-by-heat path used by the playtest.
const lose = newGame(BOARDS[0]);
for (const [w, c, r, d] of [['RHYTHMS', 0, 2, 'H'], ['ECHO', 1, 0, 'V'], ['ECHO', 4, 0, 'V'], ['WISP', 6, 0, 'V'], ['ORCA', 0, 1, 'V']]) {
  const res = applyPlacement(lose, w, c, r, d);
  console.log('lose path', w, res.ok ? `heat=${Math.round(lose.heat)} status=${lose.status}` : res.message);
}
console.log(failed === 0 ? 'BOARDS OK' : 'BOARDS FAILED');
process.exitCode = failed === 0 ? 0 : 1;
