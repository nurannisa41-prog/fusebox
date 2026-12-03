// Hand-designed FUSEBOX boards. Each board lists a verified solution:
// a sequence of [word, col, row, dir] placements that wins under rules.js
// (replayed by the build-time checker; an unsolvable board is a defect).
// dir: 'H' = across (right), 'V' = down.
export const BOARDS = [
  {
    id: 1,
    name: 'BOARD 01 · FIRST LIGHT',
    relays: [[2, 2], [5, 1], [6, 3]],
    fuses: [[0, 0], [3, 3], [1, 4], [5, 4]],
    solution: [
      ['NUCLEAR', 0, 1, 'H'],
      ['OCEAN', 2, 0, 'V'],
      ['RUST', 6, 1, 'V'],
    ],
  },
  {
    id: 2,
    name: 'BOARD 02 · RIVER WORKS',
    relays: [[2, 0], [4, 4], [6, 3]],
    fuses: [[1, 2], [5, 0], [0, 3], [3, 1]],
    solution: [
      ['POWER', 0, 0, 'H'],
      ['WIRE', 2, 0, 'V'],
      ['EARTH', 2, 3, 'H'],
      ['FIRE', 4, 1, 'V'],
    ],
  },
  {
    id: 3,
    name: 'BOARD 03 · SIGNAL HILL',
    relays: [[5, 0], [3, 4], [6, 4]],
    fuses: [[2, 1], [5, 3], [0, 1], [6, 2]],
    solution: [
      ['STATIC', 0, 0, 'H'],
      ['TIDE', 1, 0, 'V'],
      ['DELTA', 1, 2, 'H'],
      ['PLUG', 3, 1, 'V'],
      ['SIGNAL', 1, 4, 'H'],
    ],
  },
];
