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

  const crossing = await visit('subtractTenPractice');
  const problems = makeCrossTenProblems();
  check(problems.length === 36 && new Set(problems.map(p => p.outside + '/' + p.take)).size === 36 &&
    problems.every(p => p.inside === 10 && p.outside > 0 && p.outside < p.take && p.take <= 9), '完整跨十减法题库');
  const cards = [...crossing.querySelectorAll('.calc-item')];
  check(cards.length === 10 && new Set(cards.map(card => card.textContent)).size === 10 &&
    !crossing.querySelector('.ten-frame, .ten-tray'), '跨十口算题目独立且组内不重复');
  const submitCrossing = () => crossing.querySelector('[data-submit]').click();
  const scoreCrossing = () => crossing.getElementById('score').textContent;
  submitCrossing();
  check(scoreCrossing().includes('漏填 10') && !crossing.querySelector('.wrong'), '跨十减法空白未作答');
  for (const [i, card] of cards.entries()) {
    const [a, op, b, eq, answer] = card.children;
    const difference = Number(a.textContent) - Number(b.textContent);
    check(op.textContent === '−' && eq.textContent === '=' && Number(a.textContent) > 10 &&
      difference > 0 && difference < 10 && answer.matches('input.selected'), '跨十减法只填得数并自动选格');
    crossing.querySelectorAll('.key')[i ? difference : 0].click();
  }
  submitCrossing();
  check(scoreCrossing().includes('9/10') && cards[0].querySelector('.wrong'), '跨十减法错答');
  cards[0].click();
  crossing.querySelectorAll('.key')[Number(cards[0].children[0].textContent) - Number(cards[0].children[2].textContent)].click();
  check(!scoreCrossing() && !crossing.querySelector('.wrong'), '跨十改答清除旧判分');
  submitCrossing();
  submitCrossing();
  check(scoreCrossing().includes('10/10'), '跨十减法正确判分');
  crossing.querySelector('[data-new-batch]').click();
  check(!cards[0].isConnected && !scoreCrossing() && crossing.querySelector('.ans-input').matches('.selected'),
    '跨十换题重置');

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

  // 求和题的加数上限只作用于本题，混排时恢复普通键盘。
  cells.rangeTest = pageTypes.exercise({title: '加数范围'}, {
    maxAnswer: 12, questions: [{sum: 15}, [{answer: 12}, '+', 1, '=', 13]]
  });
  addItem('练习', {id: 'rangeTest', title: '加数范围'});
  const range = await visit('rangeTest');
  const [a1, a2, other] = range.querySelectorAll('input');
  const rangeKeys = range.querySelectorAll('.key:not(.key-clear)');
  a1.click();
  check(rangeKeys[12].disabled === false && rangeKeys[13].disabled, '求和题禁用超限数字');
  rangeKeys[15].click();
  check(!a1.value, '超限输入无效');
  rangeKeys[12].click();
  rangeKeys[3].click();
  check(other.matches('.selected') && !rangeKeys[20].disabled, '跳到固定题恢复普通键盘');
  range.querySelector('[data-submit]').click();
  check(a2.matches('.correct') && range.getElementById('score').textContent.endsWith('1 / 2'), '上限加数可以得分');
  const overLimit = ['15', '0'].map(value => ({question: 1, sum: 15, value}));
  check(gradeExerciseFields(overLimit, 'field', 12).correct === 0, '判分也拒绝超限加数');
  const atLimit = ['20', '20'].map(value => ({question: 1, sum: 40, value}));
  check(gradeExerciseFields(atLimit).correct === 1, '目标和 40 可以由两个 20 组成');
  let rejected = false;
  try {
    pageTypes.exercise({title: '无解题'}, {maxAnswer: 21, questions: [{sum: 41}]});
  } catch (error) {
    rejected = error.message.includes('maxAnswer');
  }
  check(rejected, '拒绝超过键盘范围的配置');

  cells.pictureTest = pageTypes.exercise({title: '看图列式'}, {type: 'picture', questions: [
    {left: 3, right: 5, operation: '+'}, {left: 3, right: 5, operation: '−'},
    {left: 2, right: 2, operation: '+'}
  ]});
  addItem('练习', {id: 'pictureTest', title: '看图列式'});
  const picture = await visit('pictureTest');
  const boxes = picture.querySelectorAll('input');
  function writePicture(index, ...values) {
    for (const value of values) {
      boxes[index++].click();
      [...picture.querySelectorAll('.key, .op-key')].find(key => key.textContent === String(value)).click();
    }
  }
  function pictureScore() {
    picture.querySelector('[data-submit]').click();
    return picture.getElementById('score').textContent;
  }
  writePicture(0, 5, '+', 3, '=', 8, 8, '−', 5, '=', 3, 2, '+', 2, '=', 4);
  check(pictureScore().endsWith('15 / 15'), '看图加法可交换、相同加数也可得满分');
  writePicture(0, 3);
  check(!boxes[2].matches('.correct, .wrong') && !boxes[2].hasAttribute('aria-invalid') &&
    boxes[1].matches('.correct') && !picture.getElementById('score').textContent, '改一个加数撤销两格的判定');
  check(pictureScore().endsWith('14 / 15'), '重复填同一组只得一空分');
  writePicture(2, 5);
  check(pictureScore().endsWith('15 / 15'), '看图加法原顺序仍然正确');
  writePicture(0, 4, '+', 4);
  writePicture(5, 8, '−', 3, '=', 5);
  check(pictureScore().endsWith('11 / 15'), '看图题不能只看总和，减法不能交换');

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
  sudoku.querySelector('#dots .on').click();
  check(localStorage.getItem('kidSudoku.v1') === saved, '重选当前题保留答案');
  for (const id of ['againBtn', 'goNextBtn']) {
    const hiddenButton = sudoku.getElementById(id);
    hiddenButton.focus();
    check(sudoku.activeElement !== hiddenButton, '隐藏通关按钮不能聚焦');
    hiddenButton.click();
  }
  check(localStorage.getItem('kidSudoku.v1') === saved && sudoku.querySelectorAll('.cell')[2].textContent === '1',
    '触发隐藏按钮不改盘面和存档');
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

  const manual = await visit('subtractTen');
  const part = selector => manual.querySelector(selector);
  const countDots = id => manual.querySelectorAll('#subtract-' + id + ' .ten-dot').length;
  function dropDot() {
    const source = part('[data-drag]');
    const place = part('#subtract-removed .ten-cell:empty');
    const pointer = (type, node) => {
      const box = node.getBoundingClientRect();
      node.dispatchEvent(new PointerEvent(type, {bubbles: true, composed: true, isPrimary: true,
        clientX: box.left + box.width / 2, clientY: box.top + box.height / 2}));
    };
    pointer('pointerdown', source);
    pointer('pointermove', place);
    pointer('pointerup', place);
  }
  part('#subtract-reset').click();
  const extra = countDots('outside');
  const take = part('#subtract-removed').children.length;
  check(!part('#subtract-frame [data-drag]') && countDots('frame') === 10 &&
    part('#subtract-move').textContent === `先拿走 ${extra} 个`, '原演示按钮和手动搬点同屏');
  part('#subtract-outside .ten-dot').click();
  check(part('.ten-dot-moving') && part('#subtract-move').disabled, '点击圆点只启动一次搬移');
  await visit('addsub');
  await delay(10);
  await visit('subtractTen');
  check(!part('.ten-dot-moving') && countDots('outside') === extra, '切页取消尚未完成的手动动画');
  for (let i = 0; i < extra; i++) {
    dropDot();
    if (i + 1 < extra) check(part('#subtract-move').textContent === `再拿走 ${extra - i - 1} 个`, '演示扣除已手动拿走的圆点');
  }
  check(countDots('frame') === 10 && countDots('removed') === extra &&
    part('#subtract-removed-label').textContent === `拿走的圆点 · 已拿走 ${extra} / ${take} 个` &&
    part('#subtract-move').textContent === `再拿走 ${take - extra} 个`, '拿完框外先停在十');
  for (let i = extra; i < take; i++) dropDot();
  check(countDots('removed') === take && countDots('frame') === 10 + extra - take &&
    !part('[data-drag]') && part('#subtract-move').hidden &&
    part('#subtract-total').textContent === `${10 + extra} − ${take} = 10 − ${take - extra} = ${10 + extra - take}`,
    '完成后保留完整的原讲解算式');
  part('#subtract-reset').click();
  check(countDots('outside') === extra && !countDots('removed') && !part('.study-drag-ghost'), '重置恢复原题');
  const previousTotal = part('#subtract-total').textContent;
  part('#subtract-new').click();
  check(previousTotal !== part('#subtract-total').textContent && !countDots('removed'), '讲台换题');

  const originalSudoku = await visit('sudoku');
  originalSudoku.getElementById('restartBtn').click();
  for (const digit of sudokuPuzzles['4_easy'][0].flat()) {
    if (!digit) originalSudoku.getElementById('hintBtn').click();
  }
  check(originalSudoku.querySelector('#winLayer.show'), '正常完成显示通关操作');
  // 重新挂载，验证从存档恢复时不依赖内存中的 won。
  async function reloadSudoku() {
    await visit('addsub');
    mounted.get('sudoku').host.remove();
    mounted.delete('sudoku');
    return visit('sudoku');
  }
  const won = await reloadSudoku();
  const finished = localStorage.getItem('kidSudoku.v1');
  check(won.querySelector('#winLayer.show') && !won.querySelector('.confetti'), '恢复通关不重复播放庆祝');
  won.querySelectorAll('.cell')[2].click();
  key('Delete');
  check(localStorage.getItem('kidSudoku.v1') === finished, '恢复后锁定已完成棋盘');
  won.getElementById('againBtn').click();
  const replay = await reloadSudoku();
  check(!replay.querySelector('#winLayer.show') && replay.querySelector('.dot.done.on'), '重玩保留通关记录但不锁定新盘');
  replay.querySelectorAll('.cell')[2].click();
  key('3');
  check(replay.querySelectorAll('.cell')[2].textContent === '3', '重玩后可正常答题');

  cells.lastStepTest = pageTypes['ten-frame']({title: '末步'}, {
    examples: () => [{inside: 7, outside: 3}],
    steps: () => [{message: '第一步', equation: '7 + 3', action: '看答案'},
      {message: '完成', equation: '10', action: '多余按钮', move: 1}]
  });
  addItem('讲台', {id: 'lastStepTest', title: '末步'});
  const lesson = await visit('lastStepTest');
  lesson.getElementById('ten-result').click();
  check(lesson.getElementById('ten-move').hidden && lesson.getElementById('ten-result').hidden &&
    lesson.getElementById('ten-step').textContent === '完成', '末步忽略多余动作');
  lesson.getElementById('ten-reset').click();
  check(!lesson.getElementById('ten-result').hidden, '重置恢复首步操作');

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
