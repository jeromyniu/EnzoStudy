const hundredLessons = ['几和几十', '进位和退位', '列竖式'];

// 每组十题，按教学要求筛选第一个数，排除同组和上一组的算式。
function hundredExamples(level, previous = []) {
  const group = [];
  const used = new Set(previous.map(String));
  function addExample(b, allowed) {
    const choices = [];
    for (let a = 10; a <= 99; a++) {
      if (a + b < 10 || a + b > 99 || !allowed(a)) continue;
      if (!used.has(`${a},${b}`)) choices.push(a);
    }
    const a = choices[exerciseRandomInt(0, choices.length - 1)];
    group.push([a, b]);
    used.add(`${a},${b}`);
    return a;
  }

  if (level === 0) {
    // 五对题，分别比较加几与加几十、减几与减几十。
    const firstSign = exerciseRandomInt(0, 1) ? 1 : -1;
    for (let i = 0; i < 5; i++) {
      const b = (i % 2 ? -firstSign : firstSign) * exerciseRandomInt(1, 4);
      const a = addExample(b, a => a % 10 !== 0 && a % 10 + b >= 0 && a % 10 + b < 10 &&
        a + b * 10 >= 10 && a + b * 10 <= 99);
      group.push([a, b * 10]);
    }
    return group;
  }

  // 加、减各五题，第二个数的个位在同种运算中不重复。
  const units = () => shuffleExerciseItems([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const plus = units();
  const minus = units();
  for (let i = 0; i < 10; i++) {
    const subtract = i % 2 === 1;
    // “进位和退位”仅最后两题使用两位数加减。
    const tens = level === 2 || i >= 8 ? exerciseRandomInt(1, 6) * 10 : 0;
    const b = subtract ? -(tens + minus.pop()) : tens + plus.pop();
    const exchange = level === 1 || i >= 4;
    addExample(b, a => {
      if (level === 1 && i === 9) return a % 10 === 0;
      const ones = a % 10 + b % 10;
      return (ones < 0 || ones >= 10) === exchange;
    });
  }
  return group;
}

// 每步记录起始数量。加减逐个演示，合十和拆十各算一次整体换位。
function hundredSteps(a, signed) {
  const b = Math.abs(signed);
  const plus = signed > 0;
  const units = b % 10;
  const bundles = Math.floor(b / 10);
  let ones = a % 10;
  let tens = Math.floor(a / 10);
  const steps = [];
  function transfer(from, to, count, label) {
    steps.push({tens, ones, from, to, count, label, exchange: from !== 'tray' && to !== 'tray'});
    if (from === 'ten') tens -= count;
    if (from === 'one') ones -= count;
    if (to === 'ten') tens += from === 'one' ? 1 : count;
    if (to === 'one') ones += from === 'ten' ? 10 : count;
  }
  function change(place, count, unit) {
    transfer(plus ? 'tray' : place, plus ? place : 'tray', count,
      remaining => (plus ? '加' : '减') + ' ' + remaining + ' 个' + unit);
  }
  if (!plus && ones < units) transfer('ten', 'one', 1, '拆开 1 个十');
  if (units) change('one', units, '一');
  if (ones >= 10) transfer('one', 'ten', 10, '合成 1 个十');
  if (bundles) change('ten', bundles, '十');
  steps.push({tens, ones});
  return steps;
}
