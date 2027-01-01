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

function makeAddends() {
  return [exerciseRandomInt(1, 9), exerciseRandomInt(1, 9)];
}

function exerciseCalculation(left, op, right, result, missingOperand) {
  if (missingOperand === 'right') return [left, op, {answer: right}, '=', result];
  return missingOperand
    ? [{answer: left}, op, right, '=', result]
    : [left, op, right, '=', {answer: result}];
}

// 用无序加数对表示同一组加减关系，先抽取再决定运算方向与挖空位置。
function makeCalculationBatch() {
  const basic = [];
  const carry = [];
  for (let a = 1; a <= 9; a++) {
    for (let b = a; b <= 9; b++) {
      (a + b <= 10 ? basic : carry).push([a, b]);
    }
  }

  const questions = [];
  const basicPlus = exerciseRandomInt(1, 2);
  function append(pool, count, plusCount) {
    shuffleExerciseItems(pool).slice(0, count).forEach(([a, b], index) => {
      if (exerciseRandomInt(0, 1)) [a, b] = [b, a];
      questions.push(index < plusCount ? [a, '+', b, a + b] : [a + b, '−', b, a]);
    });
  }
  append(basic, 3, basicPlus);
  append(carry, 12, 6);
  const missingCount = exerciseRandomInt(7, 8);
  const batch = shuffleExerciseItems(questions).map((args, i) => exerciseCalculation(...args, i < missingCount));
  return shuffleExerciseItems(batch);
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
  // 只有第 2、4 格同时留空时，没有两个相邻的已知数可以直接相减。
  const pairs = shuffleExerciseItems([
    [0, 1], [0, 2], [0, 3], [0, 4],
    [1, 2], [1, 4], [2, 3], [2, 4], [3, 4]
  ]);
  return bands.map((min, index) => {
    const gap = gaps[index];
    const base = exerciseRandomInt(min, min === 76 ? 100 - 4 * gap : min + 14);
    return Array.from({length: 5}, (_, i) => {
      const value = base + (signs[index] > 0 ? i : 4 - i) * gap;
      return pairs[index].includes(i) ? {answer: value, digits: String(value).length} : value;
    });
  });
}

// 两位数加减（不进位、不退位）的出题与拆位规则。
// 每组两题：一道加法、一道减法；部分题目是两位数加减一位数。
const twoDigitPoolCache = {};

function twoDigitPool(plus, short) {
  const key = `${plus ? 'plus' : 'minus'}-${short ? 'short' : 'long'}`;
  if (!twoDigitPoolCache[key]) {
    const pool = [];
    const maxB = short ? 9 : 99;
    for (let tensA = 1; tensA <= 9; tensA++) {
      for (let onesA = 0; onesA <= 9; onesA++) {
        const startB = short ? 1 : 10;
        for (let b = startB; b <= maxB; b++) {
          const tensB = Math.floor(b / 10);
          const onesB = b % 10;
          const a = tensA * 10 + onesA;
          if (plus) {
            if (tensA + tensB <= 9 && onesA + onesB <= 9) pool.push([a, b]);
          } else if (tensA > tensB && onesA >= onesB) {
            pool.push([a, -b]);
          }
        }
      }
    }
    twoDigitPoolCache[key] = pool;
  }
  return twoDigitPoolCache[key];
}
