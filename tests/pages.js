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

  function checkExerciseFeedback(root, showScore = false) {
    const score = root.getElementById('score');
    check(showScore ? score.offsetHeight > 1 : score.offsetHeight === 1, '仅综合练习显示总分');
    check(getComputedStyle(score, '::after').content === 'none', '提交后无边框图例');
    check(!root.querySelector('.keypad-title:not([hidden]), .keypad-foot'), '键盘无重复操作说明');
    if (!showScore) {
      const answer = root.querySelector('.ans-input:is(.correct, .wrong)');
      check(getComputedStyle(answer).borderStyle === 'solid', '仅使用颜色标记答案');
    }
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
  checkExerciseFeedback(add);
  first.click();
  add.querySelector('.key-clear').click();
  check(!add.getElementById('score').textContent, '清空答案后撤销分数');

  const ten = await visit('makeTenPractice');
  const sums = [...ten.querySelectorAll('.calc-item')];
  check(sums.length === 9 && ten.querySelectorAll('.key:not(.key-clear)').length === 11, '凑十题量与按键');
  const known = sums.map(card => Number(card.children[2].textContent));
  check([...known].sort().join() === '1,2,3,4,5,6,7,8,9', '凑十加数各出现一次');
  sums[0].click();
  for (const [i, card] of sums.entries()) {
    check(card.querySelector('input.selected'), '凑十自动跳格');
    ten.querySelectorAll('.key')[10 - known[i]].click();
  }
  ten.querySelector('[data-submit]').click();
  check(ten.getElementById('score').textContent.endsWith('9 / 9'), '凑十满分');
  checkExerciseFeedback(ten);
  sums[0].click();
  ten.querySelector('.key').click();
  ten.querySelector('[data-submit]').click();
  check(sums[0].querySelector('.wrong') && ten.getElementById('score').textContent.endsWith('8 / 9'), '数字零不是漏答');
  ten.querySelector('[data-new-batch]').click();
  check(!sums[0].isConnected && !ten.querySelector('.selected, .wrong, .correct'), '新一组撤销旧选格和判分');

  // 静态 JSON 和出题函数都可提供多解题，复用真实练习页和键盘。
  cells.sumTest = pageTypes.exercise({title: '和为 5'}, {
    maxAnswer: 5,
    questions: [{sum: 5}, [1, '+', {answer: 2}, '=', 3]]
  });
  addItem('练习', {id: 'sumTest', title: '和为 5'});
  const sumPage = await visit('sumTest');
  const [left, right, fixed] = sumPage.querySelectorAll('.ans-input');
  const fill = (input, value) => {
    input.click();
    sumPage.querySelectorAll('.key')[value].click();
  };
  const scoreSum = () => {
    sumPage.querySelector('[data-submit]').click();
    return sumPage.getElementById('score').textContent;
  };
  fill(fixed, 2);
  fill(right, 5);
  check(scoreSum().endsWith('1 / 2') && !sumPage.querySelector('.wrong'), '空白不作为零，半填不标错');
  for (const a of [1, 2, 3, 4, 0, 5]) {
    fill(left, a);
    fill(right, 5 - a);
    check(scoreSum().endsWith('2 / 2') && left.matches('.correct') && right.matches('.correct'), '接受所有和为 5 的组合');
  }
  fill(left, 2);
  check(!left.matches('.correct') && !right.matches('.correct') && fixed.matches('.correct') &&
    !sumPage.getElementById('score').textContent, '改一个加数只撤销本题两格的判定和总分');
  check(scoreSum().endsWith('1 / 2') && left.matches('.wrong') && right.matches('.wrong'), '和不对整题扣一分');
  sumPage.querySelector('.key-clear').click();
  check(!sumPage.querySelector('.wrong') && scoreSum().endsWith('1 / 2'), '清空后撤销整题错误标记');
  sumPage.querySelector('[data-new-batch]').click();
  check(!left.isConnected && !sumPage.querySelector('.wrong, .correct'), '静态题重新作答');

  const exchange = await visit('commutativePractice');
  const exchangeScore = () => exchange.getElementById('score').textContent;
  const submitExchange = () => exchange.querySelector('[data-submit]').click();
  submitExchange();
  check(exchangeScore() === '答对 0/10 题 · 漏填 25 空', '交换律题量和漏答');
  for (const card of exchange.querySelectorAll('.calc-item')) {
    const terms = [...card.children].filter((_, i) => i % 2 === 0);
    const values = terms.map(term => term.matches('input') ? null : Number(term.textContent));
    const a = values[0] ?? values[3];
    const b = values[1] ?? values[2];
    const left = a ?? values[4] - b;
    const right = b ?? values[4] - a;
    check(left > 0 && right > 0 && left !== right, '交换律可解');
    const expected = [left, right, right, left, left + right];
    terms.forEach((term, index) => {
      if (term.matches('input')) {
        term.click();
        exchange.querySelectorAll('.key')[expected[index]].click();
      }
    });
  }
  submitExchange();
  submitExchange();
  check(exchangeScore() === '答对 10/10 题', '交换律按题计分且重复提交不累加');
  checkExerciseFeedback(exchange);
  const exchangeCard = exchange.querySelector('.calc-item');
  exchangeCard.querySelector('input').click();
  exchange.querySelector('.key').click();
  submitExchange();
  const wrongStyle = getComputedStyle(exchangeCard.querySelector('.wrong'));
  const correctStyle = getComputedStyle(exchangeCard.querySelector('.correct'));
  check(wrongStyle.borderStyle === 'solid' && correctStyle.borderStyle === 'solid' &&
    wrongStyle.borderWidth === correctStyle.borderWidth && wrongStyle.color !== correctStyle.color,
    '交换律答错和答对只用颜色区分');
  exchangeCard.querySelector('input').click();
  exchange.querySelector('.key-clear').click();
  check(!exchangeScore(), '交换律清空撤销总分');
  submitExchange();
  check(exchangeScore() === '答对 9/10 题 · 漏填 1 空', '交换律漏一空扣一题');
  exchange.querySelector('[data-new-batch]').click();
  check(exchange.querySelector('input').matches('.selected') && !exchangeScore(), '交换律换题选中首空');

  const combined = await visit('comprehensive');
  const symbol = combined.querySelector('.op-input');
  symbol.click();
  combined.querySelector('.op-key').click();
  combined.querySelector('[data-submit]').click();
  check(combined.getElementById('score').textContent.endsWith('/ 60'), '综合练习计分');
  checkExerciseFeedback(combined, true);
  symbol.click();
  combined.querySelector('.op-key:last-child').click();
  check(!combined.getElementById('score').textContent, '修改符号后撤销分数');
  key('r');
  check(!symbol.isConnected && first.isConnected, '仅活动页换题');

  check(combined.querySelectorAll('.ans-input').length === 60, '综合练习共 60 空');
  const pattern = combined.querySelector('.pattern-row');
  const [firstBlank, secondBlank] = pattern.querySelectorAll('input');
  pattern.click();
  check(firstBlank.matches('.selected'), '点题目选中首空');
  combined.querySelector('.key').click();
  pattern.click();
  check(secondBlank.matches('.selected'), '点题目选中后续空格');
  combined.querySelector('.key').click();
  pattern.click();
  check(firstBlank.matches('.selected'), '全填后回到首格');
  secondBlank.focus();
  check(secondBlank.matches('.selected'), '焦点切换选格');
  check(document.querySelectorAll('script[src$="pages/exercise.js"]').length === 1, '练习渲染器只加载一次');

  const patterns = await visit('findPattern');
  const hint = patterns.querySelector('[data-pattern-hint]');
  const nextPattern = patterns.querySelector('[data-pattern-nav="next"]');
  const period = patterns.querySelectorAll('[data-group]').length / 3;
  patterns.querySelector('[data-group="0"]').click();
  patterns.querySelector('[data-group="' + (period - 1) + '"]').click();
  nextPattern.click();
  check(patterns.querySelector('[data-pattern-title]').textContent === '拖进空位' &&
    hint.offsetHeight === 1 && hint.textContent, '找规律保留读屏操作说明');

  const crossword = await visit('arithmeticCrossword');
  const boardAction = action => crossword.querySelector('[data-crossword-' + action + ']').click();
  const firstTile = () => crossword.querySelector('.ans-input');
  boardAction('check');
  check(crossword.querySelector('[data-crossword-feedback]').textContent.includes('空格'), '棋盘漏填');
  crossword.querySelector('.key').click();
  boardAction('next');
  boardAction('previous');
  check(firstTile().value === '0', '往返保留棋盘答案');
  boardAction('refresh');
  check(firstTile().value === '', '换题清空棋盘');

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
  const settingError = timed.getElementById('timed-setting-error');
  check(settingError.hidden && timed.getElementById('timed-setting-hint').offsetHeight === 1, '计时设置默认不显示范围说明');
  timed.getElementById('timed-seconds').value = '0';
  timed.querySelector('.timed-start').click();
  check(!settingError.hidden, '无效秒数显示范围提示');
  timed.querySelectorAll('.key')[1].click();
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
  check(!timed.getElementById('timed-countdown').textContent, '重新开始时清除倒计时');

  timed.querySelector('.timed-start').click();
  for (let i = 0; i < 10; i++) {
    timed.querySelector('.key').click();
    timed.getElementById('timed-next').click();
  }
  check(timed.getElementById('timed-score').textContent.includes('/ 10') &&
    timed.querySelectorAll('#timed-rows tr').length === 10 && !timed.querySelector('#timed-results .hint'),
    '计时结果保留成绩明细，移除耗时说明');

  // 与计时口算的暂停策略不同，听声排队离开后应取消本轮，返回时不触发过期结算。
  const host = document.createElement('div');
  const label = document.createElement('p');
  let expirations = 0;
  const clock = mountCountdown(host.attachShadow({mode: 'open'}), label, {
    onExpire() {
      expirations++;
      if (expirations === 1) clock.start(500);
    }
  });
  clock.start(100);
  await delay(150);
  check(expirations === 1 && clock.active && label.textContent === '剩余 1 秒', '到期回调中可直接启动下一轮');
  host.dispatchEvent(new Event('study-cell-hide'));
  host.dispatchEvent(new Event('study-cell-open'));
  await delay(550);
  check(expirations === 1 && !clock.active && !label.textContent, '切页取消后旧倒计时不会触发结算');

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
