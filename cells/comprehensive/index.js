function comprehensiveCalculations() {
  const questions = [];
  const cross = shuffleExerciseItems(makeCrossTenProblems()).slice(0, 2);
  const small = shuffleExerciseItems([3, 4, 5, 6, 7, 8, 9, 10]);
  const teens = shuffleExerciseItems([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const holes = () => shuffleExerciseItems([true, true, 'right', 'right', false, false]);
  const plus = holes();
  for (const missing of plus) {
    const [a, b] = makeAddends();
    questions.push(exerciseCalculation(a, '+', b, a + b, missing));
  }
  const minus = holes();
  for (const {outside, take} of cross) {
    const a = small.pop();
    const b = exerciseRandomInt(1, a);
    const ones = teens.pop();
    const sub = exerciseRandomInt(1, ones);
    questions.push(
      exerciseCalculation(a, '−', b, a - b, minus.pop()),
      exerciseCalculation(10 + ones, '−', sub, 10 + ones - sub, minus.pop()),
      exerciseCalculation(10 + outside, '−', take, 10 + outside - take, minus.pop())
    );
  }
  return shuffleExerciseItems(questions);
}

function comprehensiveRelations() {
  // 同一对数量轮换未知量，分别求差、较大数和较小数。
  const bases = shuffleExerciseItems([3, 4, 5, 6]);
  const questions = [];
  for (const small of bases.slice(0, 2)) {
    const gap = exerciseRandomInt(1, Math.min(4, 9 - small));
    const large = small + gap;
    questions.push({kind: 'difference', base: small, gap},
      {kind: 'more', base: small, gap}, {kind: 'less', base: large, gap});
  }
  return shuffleExerciseItems(questions);
}

function comprehensiveSequences() {
  function row(start, step, blanks, digits) {
    return Array.from({length: 5}, (_, i) => {
      const value = start + i * step;
      return blanks.includes(i) ? {answer: value, digits} : value;
    });
  }

  // 每五组约一组保留个位数热身。每组至多一道步长为 1 的题。
  const warmup = Math.random() < 0.2;
  const steps = shuffleExerciseItems([Math.random() < 0.5 ? 1 : 2, 2, 2, 3, 3, 3]);
  const tens = shuffleExerciseItems([20, 30, 40, 50, 60, 70, 80, 90]);
  return steps.map((step, index) => {
    if (warmup && index === 0) {
      return row(exerciseRandomInt(0, 1), 2, shuffleExerciseItems([0, 1, 2, 3, 4]).slice(0, 2), 1);
    }
    // 前两项可见，藏起跨十后的第一项，避免步长 3 时跨两次十。
    const crossing = exerciseRandomInt(2, step === 3 ? 3 : 4);
    const offset = exerciseRandomInt(step === 3 ? 1 : 0, step - 1);
    const start = tens[index] + offset - crossing * step;
    return row(start, step, [crossing, crossing === 4 ? 2 : 4], 2);
  });
}

function comprehensiveComparisons() {
  const tens = shuffleExerciseItems([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const [a, b] = tens;
  const [unit, other] = shuffleExerciseItems([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const boundary = exerciseRandomInt(2, 9) * 10;
  const equal = exerciseRandomInt(10, 99);
  const pairs = [
    [10 * a + unit, 10 * a + other],        // 同十位
    [10 * a + unit, 10 * b + unit],         // 同个位
    [boundary - 1, boundary],               // 相邻整十边界
    [10 * a + b, 10 * b + a],               // 十位与个位互换
    [exerciseRandomInt(1, 9), exerciseRandomInt(10, 19)]
  ];
  // 每批都要用到三种符号，不能靠位置猜大小。
  const largerLeft = shuffleExerciseItems([true, true, false, false, Math.random() < 0.5]);
  pairs.forEach(([left, right], i) => {
    if ((left > right) !== largerLeft[i]) pairs[i].reverse();
  });
  return shuffleExerciseItems([...pairs, [equal, equal]]);
}

cellContent.comprehensive = {
  maxAnswer: 19,
  continuous: true,
  stayOnEdit: true,
  symbols: ['+', '−'],
  sections: [
    {title: '一、口算与算式填空', questions: comprehensiveCalculations},
    {
      title: '二、分与合填数',
      type: 'bond',
      questions: () => Array.from({length: 6}, () => {
        const total = exerciseRandomInt(3, 10);
        const left = exerciseRandomInt(1, total - 1);
        const hidden = exerciseRandomInt(0, 2);
        return [total, left, total - left].map((value, i) => i === hidden ? {answer: value} : value);
      })
    },
    {title: '三、比大小', type: 'comparison', questions: comprehensiveComparisons},
    {title: '四、找规律填数字', type: 'sequence', questions: comprehensiveSequences},
    {
      title: '五、看图列算式',
      type: 'picture',
      questions: () => Array.from({length: 6}, () => {
        const left = exerciseRandomInt(1, 5);
        const right = exerciseRandomInt(1, 5);
        return {left, right, fixedEquals: true, operation: Math.random() < 0.5 ? '+' : '−'};
      })
    },
    {title: '六、相差多少 · 多几和少几', type: 'relation', questions: comprehensiveRelations}
  ]
};
