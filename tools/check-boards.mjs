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
// Feedback state: RHYTHMS scorches.
const fb = newGame(BOARDS[0]);
const fbRes = applyPlacement(fb, 'RHYTHMS', 0, 2, 'H');
console.log('feedback RHYTHMS:', fbRes.ok, 'heat', Math.round(fb.heat), 'scorches', fbRes.scorches, 'volts', fbRes.volts);
// Lose-by-heat path used by the playtest.
const lose = newGame(BOARDS[0]);
for (const [w, c, r, d] of [['RHYTHMS', 0, 2, 'H'], ['ECHO', 1, 0, 'V'], ['ECHO', 4, 0, 'V'], ['WISP', 6, 0, 'V'], ['ORCA', 0, 1, 'V']]) {
  const res = applyPlacement(lose, w, c, r, d);
  console.log('lose path', w, res.ok ? `heat=${Math.round(lose.heat)} status=${lose.status}` : res.message);
}
console.log(failed === 0 ? 'BOARDS OK' : 'BOARDS FAILED');
process.exitCode = failed === 0 ? 0 : 1;
