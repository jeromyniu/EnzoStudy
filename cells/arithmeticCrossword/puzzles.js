// . 表示棋盘外的留白，n 表示已知数，? 表示待填数字。
const arithmeticCrosswordMax = 20;
const arithmeticCrosswordLayouts = [
  [
    'n + n = ?',
    '+ . . . +',
    '? − ? = ?',
    '= . . . =',
    'n − n = ?'
  ],
  [
    'n − n = ?',
    '+ . + . +',
    '? − ? = n',
    '= . = . =',
    '? − n = ?'
  ],
  [
    'n − n = ?',
    '. . + . +',
    'n − ? = n',
    '− . = . =',
    '? + ? = ?',
    '= . . . .',
    '? + n = ?'
  ],
  [
    '. . ? + n = n',
    '. . − . . . −',
    'n . n . n . ?',
    '− . = . − . =',
    '? . ? + ? = n',
    '= . + . = . .',
    '? + n = ? . .',
    '. . = . . . .',
    '. . ? + ? = n'
  ],
  [
    '. . ? − n = ?',
    '. . + . . . +',
    'n . n − ? = n',
    '− . = . + . =',
    '? . n − ? = ?',
    '= . . . = . +',
    'n + ? = n . n',
    '. . . . . . =',
    '. . n − ? = ?'
  ],
  [
    '. . n − ? = ?',
    '. . − . . . +',
    '? + n = ? . n',
    '− . = . − . =',
    '? . ? + ? = n',
    '= . − . = . −',
    '? + n = n . n',
    '. . = . . . =',
    '. . ? + ? = ?'
  ]
];

// 出题和检查共用一份算式。减法 A − B = C 等价于 B + C = A。
const arithmeticCrosswordEquations = arithmeticCrosswordLayouts.map(layout => {
  const rows = layout.map(row => row.split(' '));
  const width = rows[0].length;
  const tiles = rows.flat();
  const isNumber = tile => tile === 'n' || tile === '?';
  const equations = [];

  for (const [start, tile] of tiles.entries()) {
    if (!isNumber(tile)) continue;
    const steps = start % width + 4 < width ? [1, width] : [width];
    for (const step of steps) {
      const operator = tiles[start + step];
      const right = start + 2 * step;
      const equals = start + 3 * step;
      const end = start + 4 * step;
      if (tiles[equals] !== '=' || !isNumber(tiles[right]) || !isNumber(tiles[end])) continue;
      if (operator !== '+' && operator !== '−') continue;
      const left = operator === '+' ? start : end;
      const sum = operator === '+' ? end : start;
      equations.push({left, right, sum, equals, vertical: step === width});
    }
  }
  return equations;
});

function makeArithmeticCrossword(levelIndex, previousBoard) {
  const rows = arithmeticCrosswordLayouts[levelIndex].map(row => row.split(' '));
  const width = rows[0].length;
  const tiles = rows.flat();
  const equations = arithmeticCrosswordEquations[levelIndex];
  const givenPositions = tiles.flatMap((tile, position) => tile === 'n' ? [position] : []);
  const blanks = tiles.flatMap((tile, position) => tile === '?' ? [position] : []);
  const repeatLimit = blanks.length <= 5 ? 2 : 3;
  const previousClues = previousBoard?.flat();
  // 每盘最多一个位置允许取零，避免交叉处的零让多道题退化为抄数。
  const numbers = [...givenPositions, ...blanks];
  const zeroPosition = numbers[Math.floor(Math.random() * numbers.length)];
  const ranges = tiles.map((tile, index) => {
    if (tile !== 'n' && tile !== '?') return null;
    return [index === zeroPosition ? 0 : 1, arithmeticCrosswordMax];
  });

  function findSolution(ranges) {
    // Narrow the possible integers at each crossing before choosing a value.
    let changed;
    do {
      changed = false;
      for (const {left, right, sum} of equations) {
        const [leftMin, leftMax] = ranges[left];
        const [rightMin, rightMax] = ranges[right];
        const [sumMin, sumMax] = ranges[sum];
        const bounds = [
          [left, sumMin - rightMax, sumMax - rightMin],
          [right, sumMin - leftMax, sumMax - leftMin],
          [sum, leftMin + rightMin, leftMax + rightMax]
        ];
        for (const [position, min, max] of bounds) {
          const [currentMin, currentMax] = ranges[position];
          const lower = Math.max(currentMin, min);
          const upper = Math.min(currentMax, max);
          if (lower > upper) return null;
          if (lower !== currentMin || upper !== currentMax) {
            ranges[position] = [lower, upper];
            changed = true;
          }
        }
      }
    } while (changed);

    // 已确定的空格里同一个答案过多时，提前回溯。
    const counts = new Uint8Array(arithmeticCrosswordMax + 1);
    for (const blank of blanks) {
      const [min, max] = ranges[blank];
      if (min !== max) continue;
      counts[min]++;
      if (counts[min] > repeatLimit) return null;
    }

    const position = ranges.findIndex(range => range && range[0] !== range[1]);
    if (position === -1) {
      const clues = givenPositions.map(given => String(ranges[given][0]));
      if (new Set(clues).size < 3) return null;
      const repeats = previousClues &&
        givenPositions.every((given, index) => clues[index] === previousClues[given]);
      return repeats ? null : ranges;
    }

    const [min, max] = ranges[position];
    const count = max - min + 1;
    const start = Math.floor(Math.random() * count);
    for (let offset = 0; offset < count; offset++) {
      const candidate = min + (start + offset) % count;
      const branch = ranges.slice();
      branch[position] = [candidate, candidate];
      const solution = findSolution(branch);
      if (solution) return solution;
    }
    return null;
  }

  // The layouts leave a sequence of single-blank equations, so a complete
  // grid always has a unique answer once the given positions are revealed.
  const solution = findSolution(ranges);
  return rows.map((row, rowIndex) => row.map((tile, column) =>
    tile === 'n' ? String(solution[rowIndex * width + column][0]) : tile
  ));
}
