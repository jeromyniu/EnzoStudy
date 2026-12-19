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

// 返回 [加法题, 减法题]。同组及历史组不重复；每题随机取两位数加减两位数或两位数加减一位数。
function twoDigitProblems(previous = []) {
  const used = new Set(previous.map(String));
  function pick(plus) {
    const short = exerciseRandomInt(0, 1) === 1;
    const pool = twoDigitPool(plus, short);
    const available = pool.filter(item => !used.has(String(item)));
    const source = available.length ? available : pool;
    const chosen = source[exerciseRandomInt(0, source.length - 1)];
    used.add(String(chosen));
    return chosen;
  }
  const plus = pick(true);
  const minus = pick(false);
  return [plus, minus];
}

// 算式里实际出现的数字。第二个数是一位数时没有十位数字，不需要标记。
function twoDigitDigits(a, signed) {
  const b = Math.abs(signed);
  const digits = [
    {key: 'a-ten', operand: 'a', place: 'ten', value: Math.floor(a / 10), number: a},
    {key: 'a-one', operand: 'a', place: 'one', value: a % 10, number: a}
  ];
  if (b >= 10) digits.push({key: 'b-ten', operand: 'b', place: 'ten', value: Math.floor(b / 10), number: b});
  digits.push({key: 'b-one', operand: 'b', place: 'one', value: b % 10, number: b});
  return digits;
}

// 先算个位，再算十位。不进位、不退位，每一步的结果都是一位数。
// 第二个数是一位数时，十位这一行用隐式的 0（implicit）参与运算。
function twoDigitSteps(a, signed) {
  const plus = signed > 0;
  const b = Math.abs(signed);
  return ['one', 'ten'].map(place => {
    const left = place === 'one' ? a % 10 : Math.floor(a / 10);
    const right = place === 'one' ? b % 10 : Math.floor(b / 10);
    return {
      place, left, right,
      implicit: place === 'ten' && b < 10,
      result: plus ? left + right : left - right
    };
  });
}
