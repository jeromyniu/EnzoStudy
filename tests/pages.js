async function testPages() {
  function check(condition, name) {
    if (!condition) throw new Error(name);
  }

  async function visit(id) {
    await openItem(findItem(id));
    check(currentId === id && pageError.hidden, '打开 ' + id);
    check(document.querySelectorAll('.page-host:not([hidden])').length === 1, '唯一活动页卡');
    return document.querySelector('[data-page="' + id + '"]').shadowRoot;
  }

  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const key = key => window.dispatchEvent(new KeyboardEvent('keydown', {key}));
  const add = await visit('addsub');
  check(typeof soundMemoryDigitAudio === 'undefined', '首屏不加载音频');
  const first = add.querySelector('.ans-input');
  for (const item of add.querySelectorAll('.calc-item')) {
    const [left, operator, right, , result] = item.children;
    const change = (operator.textContent === '+' ? 1 : -1) * Number(right.textContent);
    const answer = left.matches('input') ? Number(result.textContent) - change : Number(left.textContent) + change;
    item.querySelector('input').click();
    add.querySelectorAll('.key')[answer].click();
  }
  add.querySelector('[data-submit]').click();
  check(add.getElementById('score').textContent.endsWith('12 / 12'), '加减法计分');
  first.click();
  add.querySelector('.key-clear').click();
  check(!add.getElementById('score').textContent, '清空答案后撤销分数');

  const combined = await visit('comprehensive');
  const symbol = combined.querySelector('.op-input');
  symbol.click();
  combined.querySelector('.op-key').click();
  combined.querySelector('[data-submit]').click();
  check(combined.getElementById('score').textContent.endsWith('/ 60'), '综合练习计分');
  symbol.click();
  combined.querySelector('.op-key:last-child').click();
  check(!combined.getElementById('score').textContent, '修改符号后撤销分数');
  key('r');
  check(!symbol.isConnected && first.isConnected, '仅活动页换题');

  const sudoku = await visit('sudoku');
  for (const grid of Object.values(sudokuPuzzles).flat()) {
    const solved = solveSudoku(grid);
    check(solved && !solved.flat().includes(0) && !sudokuConflicts(solved).size, '题库可解');
    check(grid.every((row, r) => row.every((n, c) => !n || solved[r][c] === n)), '求解保留题面');
    solved[0][1] = solved[0][0];
    check(solveSudoku(solved) === null, '拒绝冲突终盘');
  }
  sudoku.getElementById('soundBtn').click();
  sudoku.querySelectorAll('.cell')[2].click();
  key('1');
  const saved = localStorage.getItem('kidSudoku.v1');
  check(JSON.parse(saved).grid[0][2] === 1, '数独键盘输入');
  sudoku.getElementById('hintBtn').click();
  check(sudoku.querySelector('.conflict.sel') && !sudoku.querySelector('.cell.hint'), '冲突盘面先纠错');
  const timed = await visit('timedAddsub');
  key('3');
  check(localStorage.getItem('kidSudoku.v1') === saved, '隐藏数独保留存档');
  timed.getElementById('timed-seconds').value = '1';
  timed.querySelector('.timed-start').click();
  timed.querySelector('.key').click();
  const progress = timed.getElementById('timed-progress');
  const initial = progress.textContent;
  await visit('addsub');
  await delay(1300);
  await visit('timedAddsub');
  check(progress.textContent === initial && timed.getElementById('timed-answer').value === '0', '暂停后保留原题和答案');
  await delay(1100);
  check(progress.textContent.includes('第 2 题'), '恢复倒计时');
  timed.getElementById('timed-restart').click();

  await Promise.all([openItem(findItem('makeTen')), openItem(findItem('subtractTen'))]);
  check(currentId === 'subtractTen', '快速导航以最后一次为准');
  for (const [id, button] of [['makeTen', 'ten-move'], ['subtractTen', 'subtract-move']]) {
    const root = await visit(id);
    const move = root.getElementById(button);
    move.click();
    await visit('addsub');
    await delay(10);
    check(!move.disabled && !root.querySelector('.ten-dot-moving'), '切页取消动画 ' + id);
  }

  const previous = currentId;
  let attempts = 0;
  cells.retryTest = {
    styles: [], template: '<div></div>',
    mount() {
      if (++attempts === 1) throw new Error('模拟首次挂载失败');
    }
  };
  addItem('练习', {id: 'retryTest', title: '重试测试'});
  await openItem(findItem('retryTest'));
  check(!pageError.hidden && currentId === previous && !document.querySelector('[data-page="retryTest"]'), '挂载失败回滚');
  check(localStorage.getItem('study-center-current') === previous, '失败页不写入存储');
  pageError.querySelector('button').click();
  while (stageBody.hasAttribute('aria-busy')) await delay(10);
  check(attempts === 2 && currentId === 'retryTest', '挂载失败可重试');

  for (const id of Object.keys(CELL_CONFIG)) await visit(id);
  await visit('soundMemory');
  check(typeof soundMemoryDigitAudio !== 'undefined' &&
    document.querySelectorAll('script[src$="digit-audio.js"]').length === 1, '音频只加载一次');
}

window.addEventListener('load', async () => {
  try {
    await testPages();
    document.body.dataset.tests = 'passed';
  } catch (error) {
    document.body.textContent = error.stack;
  }
});
