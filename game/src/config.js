// FUSEBOX shared constants: board geometry, heat economy, palette names.
export const COLS = 7;
export const ROWS = 5;
export const MAX_WORDS = 6;
export const MIN_LEN = 4;
export const MAX_LEN = 7;

export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

export const HEAT_PER_CONSONANT = 6;
export const HEAT_PER_VOWEL = -2;
export const HEAT_PER_SCORCH = 12;
export const HEAT_LIMIT = 100;

export const SCORE_BASE = 1000;
export const SCORE_PER_UNUSED_WORD = 250;
export const SCORE_PER_VOWEL_RELAY = 150;
export const SCORE_PER_HEAT_POINT = 10;

export function isVowel(letter) {
  return VOWELS.has(letter);
}

export function key(c, r) {
  return c + ',' + r;
}
