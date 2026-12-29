// 行、列和宫共用同一份约束。格子按行展开，0 表示空格。
const sudokuBoxSizes = {4: {bh: 2, bw: 2}, 6: {bh: 2, bw: 3}};

function sudokuUnits(size) {
  const {bh, bw} = sudokuBoxSizes[size];
  const units = Array.from({length: 3 * size}, () => []);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const index = row * size + column;
      const box = Math.floor(row / bh) * (size / bw) + Math.floor(column / bw);
      units[row].push(index);
      units[size + column].push(index);
      units[2 * size + box].push(index);
    }
  }
  return units;
}

function sudokuConflicts(grid) {
  const cells = grid.flat();
  const conflicts = new Set();
  for (const unit of sudokuUnits(grid.length)) {
    const seen = new Map();
    for (const index of unit) {
      const digit = cells[index];
      if (!digit) continue;
      if (seen.has(digit)) {
        conflicts.add(index);
        conflicts.add(seen.get(digit));
      } else {
        seen.set(digit, index);
      }
    }
  }
  return conflicts;
}

function solveSudoku(grid) {
  if (sudokuConflicts(grid).size) return null;
  const size = grid.length;
  const cells = grid.flat();
  const units = sudokuUnits(size);
  const digits = Array.from({length: size}, (_, i) => i + 1);
  const peers = cells.map((_, i) => units.filter(unit => unit.includes(i)).flat());

  function search() {
    let position;
    let choices;
    for (const [index, digit] of cells.entries()) {
      if (digit) continue;
      const occupied = new Set(peers[index].map(peer => cells[peer]));
      const available = digits.filter(value => !occupied.has(value));
      if (!available.length) return false;
      if (!choices || available.length < choices.length) {
        position = index;
        choices = available;
      }
    }
    if (!choices) return true;
    for (const digit of choices) {
      cells[position] = digit;
      if (search()) return true;
    }
    cells[position] = 0;
    return false;
  }

  if (!search()) return null;
  return grid.map((_, row) => cells.slice(row * size, (row + 1) * size));
}

// 优先看选中的空格，否则找只缺一个数的行、列或宫。
function sudokuClue(grid, selection) {
  const size = grid.length;
  const values = grid.flat();
  const units = sudokuUnits(size);
  const selected = selection && selection.r * size + selection.c;
  const single = units.find(unit => unit.filter(i => !values[i]).length === 1 &&
    (selected == null || values[selected] || unit.includes(selected)));
  const index = selected != null && !values[selected] ? selected :
    single ? single.find(i => !values[i]) : values.indexOf(0);
  if (index < 0) return null;
  const peers = single || units.filter(unit => unit.includes(index)).flat();
  return {
    r: Math.floor(index / size), c: index % size,
    peers: new Set(peers), occupied: new Set(peers.map(i => values[i]).filter(Boolean))
  };
}

function sudokuFinishedUnits(grid, index) {
  const values = grid.flat();
  return sudokuUnits(grid.length).filter(unit => unit.includes(index) &&
    unit.every(i => values[i]) && new Set(unit.map(i => values[i])).size === grid.length);
}
