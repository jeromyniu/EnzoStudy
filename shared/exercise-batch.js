const exerciseAnswerMax = 20;

function exerciseRandomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffleExerciseItems(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = exerciseRandomInt(0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// 讲台和口算共用全部 36 道十几减一位数且得数小于 10 的题。
function makeCrossTenProblems() {
  const problems = [];
  for (let outside = 1; outside <= 8; outside++) {
    for (let take = outside + 1; take <= 9; take++) {
      problems.push({inside: 10, outside, take});
    }
  }
  return problems;
}

function makeAddends(carryRate) {
  if (carryRate === undefined) return [exerciseRandomInt(1, 9), exerciseRandomInt(1, 9)];
  const carry = Math.random() < carryRate;
  const first = exerciseRandomInt(carry ? 2 : 1, 9);
  return [first, carry ? exerciseRandomInt(11 - first, 9) : exerciseRandomInt(1, 10 - first)];
}

function exerciseCalculation(left, op, right, result, missingOperand) {
  if (missingOperand === 'right') return [left, op, {answer: right}, '=', result];
  return missingOperand
    ? [{answer: left}, op, right, '=', result]
    : [left, op, right, '=', {answer: result}];
}

// 加减法各 7 或 8 道，求得数和求左操作数也各占约一半。
function makeCalculationBatch(carryRate) {
  const questions = [];
  for (const missingOperand of [false, true]) {
    for (let i = 0; i < 4; i++) {
      const [first, second] = makeAddends(carryRate);
      questions.push(exerciseCalculation(first, '+', second, first + second, missingOperand));
      const left = exerciseRandomInt(2, 10);
      const right = exerciseRandomInt(1, left);
      questions.push(exerciseCalculation(left, '−', right, left - right, missingOperand));
    }
  }
  return shuffleExerciseItems(questions).slice(0, 15);
}

// 同一道题的空格一起判定。求和题的两个空共享一分，固定答案仍按原有计分单位汇总。
function gradeExerciseFields(fields, scoreBy = 'field', maxAnswer = exerciseAnswerMax) {
  const groups = new Map();
  fields.forEach(({question}, index) => {
    if (!groups.has(question)) groups.set(question, []);
    groups.get(question).push(index);
  });

  const results = [];
  let correct = 0;
  let total = 0;
  for (const indices of groups.values()) {
    const {sum} = fields[indices[0]];
    if (sum !== undefined) {
      const values = indices.map(i => fields[i].value);
      // 先检查空白，避免 Number('') 被当成 0。只填一格时，另一格也暂不标错。
      const complete = !values.includes('');
      const valid = complete && values.every(value => /^\d+$/.test(value) && Number(value) <= maxAnswer) &&
        Number(values[0]) + Number(values[1]) === sum;
      for (const i of indices) {
        if (complete) results[i] = valid ? 'correct' : 'wrong';
        else results[i] = fields[i].value === '' ? 'blank' : 'pending';
      }
    } else {
      // 看图加法的两组数量各用一次，运算符、等号和得数仍逐空判分。
      const addends = indices.filter(i => fields[i].pictureAddend).map(i => String(fields[i].expected));
      for (const i of indices) {
        const {expected, value, pictureAddend} = fields[i];
        if (value === '' || (fields[i].digits && value.length < fields[i].digits)) results[i] = 'blank';
        else if (pictureAddend) {
          const match = addends.indexOf(value);
          results[i] = match === -1 ? 'wrong' : 'correct';
          if (match !== -1) addends.splice(match, 1);
        } else results[i] = value === String(expected) ? 'correct' : 'wrong';
      }
    }

    const hits = indices.filter(i => results[i] === 'correct').length;
    if (sum !== undefined || scoreBy === 'question') {
      total++;
      if (hits === indices.length) correct++;
    } else {
      total += indices.length;
      correct += hits;
    }
  }
  const unanswered = results.filter(result => result === 'blank').length;
  return {results, unanswered, correct, total};
}

function makeSequenceBatch() {
  // 分段抽取每排最小值，避免同组题目集中在一小段。预留四步后再决定方向。
  const bands = shuffleExerciseItems([1, 16, 31, 46, 61, 76]);
  const gaps = shuffleExerciseItems([exerciseRandomInt(1, 2), 2, 2, 3, 3, 3]);
  const signs = shuffleExerciseItems([1, 1, 1, -1, -1, -1]);
  // 十种挖空组合等概率抽取，同批六道不重复位置。
  const pairs = [];
  for (let left = 0; left < 4; left++) {
    for (let right = left + 1; right < 5; right++) pairs.push([left, right]);
  }
  shuffleExerciseItems(pairs);
  return bands.map((min, index) => {
    const gap = gaps[index];
    const base = exerciseRandomInt(min, min === 76 ? 100 - 4 * gap : min + 14);
    return Array.from({length: 5}, (_, i) => {
      const value = base + (signs[index] > 0 ? i : 4 - i) * gap;
      return pairs[index].includes(i) ? {answer: value, digits: String(value).length} : value;
    });
  });
}
