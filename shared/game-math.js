// 两款保卫战共用的口算池、档内简化和题面。双目标可额外排除有前缀冲突的答案。
const GameMath = (() => {
  'use strict';
  // 保留原档号。1 档含凑十、从十减，2 档只出跨十的算式。
  function mathPool(level, plus) {
    if (level >= 3) return twoDigitPool(plus, level === 3).map(([a, b]) => [a, b]);
    if (level < 1) return [];
    const limit = level === 1 ? 10 : 20;
    const items = [];
    for (let a = 1; a <= limit; a++) {
      for (let b = 1; b <= (plus ? limit - a : a); b++) {
        const crossing = plus ? a % 10 + b % 10 >= 10 : a % 10 < b % 10;
        const largest = plus ? a + b : a;
        if (level === 1 ? largest > 5 : largest > 10 && crossing) items.push([a, plus ? b : -b]);
      }
    }
    return items;
  }
  function mathText(a, b) {
    return a + (b > 0 ? ' + ' : ' − ') + Math.abs(b);
  }
  function mathKey(a, b) {
    return 'math.' + (b > 0 ? 'add/' : 'sub/') + a + (b > 0 ? '+' : '-') + Math.abs(b);
  }

  // 先减小计算量，仍保留本档的位数和进退位要求。
  function easierMath(level, a, b) {
    const n = Math.abs(b);
    if (level === 1) return b > 0 ? Math.min(a, b) <= 2 : n <= 2 || a - n <= 2;
    if (level === 2) return b > 0 ? a < 10 && b < 10 && Math.max(a, b) >= 8 && Math.min(a, b) <= 4
      : a <= 13 && n <= 5;
    if (level === 3) return n <= 3;
    return n % 10 === 0;
  }
  function draw(task, profile, recent, rng = Math.random, allowed = () => true, select = null) {
    let a, b;
    if (task.key && /^math\.(add|sub)\/(\d+)([+-])(\d+)$/.test(task.key)) {
      const m = task.key.match(/^math\.(add|sub)\/(\d+)([+-])(\d+)$/);
      a = Number(m[2]);
      b = (m[3] === '-' ? -1 : 1) * Number(m[4]);
    } else {
      const plus = task.skill === 'math.add';
      const level = Math.max(1, Math.min(4, task.level));
      const state = profile.skills?.[task.skill];
      let pool = mathPool(level, plus).filter(([x,y]) => allowed(String(x+y)));
      if (!pool.length) return null;
      const simplified = Boolean(state?.easyLeft || task.reason === 'verify');
      if (simplified) {
        const easy = pool.filter(([x,y]) => easierMath(level, x, y));
        if (!easy.length) return null;
        pool = easy;
        if (!select) {
          const fresh = easy.filter(([x,y]) => !state?.wrong?.[mathKey(x,y)]);
          if (fresh.length >= 2) pool = fresh;
        }
      }
      if (select) {
        [a, b] = select(pool, simplified);
      } else {
        const avoid = new Set(recent);
        let candidates = pool.filter(([x, y]) => !avoid.has(mathKey(x, y)));
        if (!candidates.length) {
          const last = recent.at(-1);
          candidates = pool.filter(([x,y]) => mathKey(x,y) !== last);
          if (!candidates.length) candidates = pool;
        }
        [a, b] = candidates[Math.floor(rng() * candidates.length)];
      }
    }
    const answer = String(a + b);
    if (!allowed(answer)) return null;
    const key = mathKey(a, b);
    const text = mathText(a, b);
    return {a, b, answer, key, text,
      crossing: b > 0 ? a + b > 10 && a % 10 + b % 10 >= 10 : a > 10 && a % 10 < (-b) % 10};
  }
  return {mathPool, mathText, mathKey, draw};
})();
