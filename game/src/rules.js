// FUSEBOX rules engine. Pure logic, no DOM: the browser game and the
// build-time board checker both import this module, so a board that the
// checker calls solvable is solvable in the shipped game.
//
// Board model: 7x5 pegs. LIVE rail energizes column 0 for the first word.
// A placement is a word laid across ('H') or down ('V') from a start peg.
// It is valid when every cell is on the board, no cell is a blown fuse,
// every already-soldered letter it covers matches, and it touches the
// energized network: the start peg is energized, or the word crosses an
// energized peg, or (first word) it starts in column 0.
// Vowels conduct (+2V, cool the wire). Consonants resist (+1V, +heat).
// Three consonants in a row scorch the third peg: it stays bridged but
// can no longer anchor a new word. Win: a soldered letter reaches column
// 6 (the GROUND rail) with all 3 gold relays wired through, inside 6
// words and before heat hits 100%.
import {
  COLS, ROWS, MAX_WORDS, MIN_LEN, MAX_LEN, isVowel, key,
  HEAT_PER_CONSONANT, HEAT_PER_VOWEL, HEAT_PER_SCORCH, HEAT_LIMIT,
  SCORE_BASE, SCORE_PER_UNUSED_WORD, SCORE_PER_VOWEL_RELAY, SCORE_PER_HEAT_POINT,
} from './config.js';
import { isWord } from './dictionary.js';

export function newGame(board) {
  return {
    board,
    pegs: new Map(), // key -> { letter, scorched }
    relaysLit: new Set(), // relay index
    vowelRelays: 0,
    heat: 0,
    volts: 0,
    wordsUsed: 0,
    log: [], // { word, volts, heatDelta, scorches, relays }
    status: 'playing', // playing | won | meltdown | blackout
    grounded: false,
  };
}

export function cellsOf(word, c, r, dir) {
  const cells = [];
  for (let i = 0; i < word.length; i++) {
    cells.push({ c: dir === 'H' ? c + i : c, r: dir === 'H' ? r : r + i, letter: word[i] });
  }
  return cells;
}

function relayIndexAt(board, c, r) {
  return board.relays.findIndex(([rc, rr]) => rc === c && rr === r);
}

// Returns { ok:true, cells } or { ok:false, code, message }.
export function validatePlacement(game, word, c, r, dir) {
  if (game.status !== 'playing') return { ok: false, code: 'OVER', message: 'ROUND OVER' };
  if (!word || word.length < MIN_LEN || word.length > MAX_LEN) {
    return { ok: false, code: 'LENGTH', message: 'WORDS RUN 4-7 LETTERS' };
  }
  if (!isWord(word)) return { ok: false, code: 'DICT', message: 'NOT IN DICTIONARY' };
  const cells = cellsOf(word, c, r, dir);
  for (const cell of cells) {
    if (cell.c < 0 || cell.c >= COLS || cell.r < 0 || cell.r >= ROWS) {
      return { ok: false, code: 'EDGE', message: 'OFF THE BOARD' };
    }
  }
  const fuseSet = new Set(game.board.fuses.map(([fc, fr]) => key(fc, fr)));
  for (const cell of cells) {
    if (fuseSet.has(key(cell.c, cell.r))) {
      return { ok: false, code: 'FUSE', message: 'BLOCKED BY BLOWN FUSE' };
    }
  }
  for (const cell of cells) {
    const peg = game.pegs.get(key(cell.c, cell.r));
    if (peg && peg.letter !== cell.letter) {
      return { ok: false, code: 'CLASH', message: 'LETTER CLASH AT ' + peg.letter };
    }
  }
  const startPeg = game.pegs.get(key(c, r));
  if (startPeg && startPeg.scorched) {
    return { ok: false, code: 'SCORCHED', message: 'PEG SCORCHED - NO BRANCH' };
  }
  const touches = cells.some((cell) => game.pegs.has(key(cell.c, cell.r)));
  const liveStart = game.wordsUsed === 0 && c === 0;
  if (!touches && !liveStart) {
    return { ok: false, code: 'FLOATING', message: 'WIRE MUST TOUCH LIVE CURRENT' };
  }
  const fresh = cells.some((cell) => !game.pegs.has(key(cell.c, cell.r)));
  if (!fresh) return { ok: false, code: 'DUPLICATE', message: 'ALREADY SOLDERED' };
  return { ok: true, cells };
}

// Applies a validated placement. Returns a report of what happened.
export function applyPlacement(game, word, c, r, dir) {
  const check = validatePlacement(game, word, c, r, dir);
  if (!check.ok) return check;
  const cells = check.cells;
  let volts = 0;
  let heatDelta = 0;
  let consonantRun = 0;
  const scorches = [];
  const relaysHit = [];
  for (const cell of cells) {
    const k = key(cell.c, cell.r);
    if (isVowel(cell.letter)) {
      volts += 2;
      heatDelta += HEAT_PER_VOWEL;
      consonantRun = 0;
    } else {
      volts += 1;
      heatDelta += HEAT_PER_CONSONANT;
      consonantRun += 1;
      if (consonantRun === 3) {
        scorches.push(k);
        heatDelta += HEAT_PER_SCORCH;
        consonantRun = 0;
      }
    }
    if (!game.pegs.has(k)) game.pegs.set(k, { letter: cell.letter, scorched: false });
    const ri = relayIndexAt(game.board, cell.c, cell.r);
    if (ri >= 0 && !game.relaysLit.has(ri)) {
      game.relaysLit.add(ri);
      relaysHit.push(ri);
      if (isVowel(cell.letter)) game.vowelRelays += 1;
    }
    if (cell.c === COLS - 1) game.grounded = true;
  }
  for (const k of scorches) game.pegs.get(k).scorched = true;
  game.heat = Math.max(0, game.heat + heatDelta);
  game.volts += volts;
  game.wordsUsed += 1;
  const entry = { word, volts, heatDelta, scorches: scorches.length, relays: relaysHit.length, cells };
  game.log.push(entry);
  if (game.heat >= HEAT_LIMIT) game.status = 'meltdown';
  else if (game.grounded && game.relaysLit.size === game.board.relays.length) game.status = 'won';
  else if (game.wordsUsed >= MAX_WORDS) game.status = 'blackout';
  return { ok: true, ...entry, cells, status: game.status };
}

export function scoreOf(game) {
  if (game.status !== 'won') return 0;
  const unused = MAX_WORDS - game.wordsUsed;
  return SCORE_BASE
    + unused * SCORE_PER_UNUSED_WORD
    + game.vowelRelays * SCORE_PER_VOWEL_RELAY
    - Math.round(game.heat) * SCORE_PER_HEAT_POINT;
}

export function scoreBreakdown(game) {
  const unused = MAX_WORDS - game.wordsUsed;
  return [
    ['BASE VOLTAGE', SCORE_BASE],
    ['UNUSED WORDS x' + unused, unused * SCORE_PER_UNUSED_WORD],
    ['RELAY OVERCHARGE x' + game.vowelRelays, game.vowelRelays * SCORE_PER_VOWEL_RELAY],
    ['HEAT PENALTY ' + Math.round(game.heat) + '%', -Math.round(game.heat) * SCORE_PER_HEAT_POINT],
  ];
}
