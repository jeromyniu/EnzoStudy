// 每次轮练六个词。存档只记录已结算的状态，未答完就离开不降级。
function guardSpellingPractice(words, win, review) {
  // level 表示已通过的补空等级，等于词长时已完成全拼。
  const key = 'star-guard-spelling-v2';
  const pool = shuffleExerciseItems(words.slice());
  const byName = new Map(pool.map(word => [word[0],word]));
  const states = new Map();
  try {
    const current = win.localStorage.getItem(key);
    const legacy = current == null;
    const saved = JSON.parse(legacy ? win.localStorage.getItem('star-guard-spelling-v1') : current);
    if (Array.isArray(saved)) for (const state of saved) {
      if (!byName.has(state?.name) ||
          !Number.isInteger(state.level) || state.level < 0 ||
          state.level > (legacy ? 3 : state.name.length) || ![0,1].includes(state.clean) ||
          !Number.isInteger(state.error) || state.error < -1 || state.error >= state.name.length) continue;
      // 旧版的 2 和 3 分别表示正在全拼和已掌握，按单词长度转换。
      if (legacy && state.level >= 2) state.level += state.name.length - 3;
      states.set(state.name, state);
    }
  } catch {}
  const promptFor = ([,icon,zh]) => '拼写 ' + icon + ' ' + zh;
  const active = [...states.values()].filter(s => s.level < s.name.length)
    .map(s => byName.get(s.name));
  for (const prompt of review) {
    const word = pool.find(w => promptFor(w) === prompt);
    if (word && !active.includes(word) && !states.has(word[0])) active.push(word);
  }
  function draw() {
    while (active.length < 6) {
      const mastered = [...states.values()].filter(s => s.level === s.name.length).length;
      // 起步先练短词，解锁后长短交替，避免短词被压到整库末尾。
      const limit = Math.min(5, 3 + Math.floor(mastered / 3));
      const size = 3 + (states.size + active.length) % (limit - 2);
      const available = pool.filter(w => !active.includes(w) && !states.has(w[0]));
      // 临近练完时，用最早掌握的词穿插全拼，避免只剩一个词连续出现。
      const next = available.find(w => w[0].length === size) || available.find(w => w[0].length <= limit) || available[0] ||
        [...states.keys()].map(name => byName.get(name)).find(w => !active.includes(w));
      if (!next) break;
      active.push(next);
    }
    const word = active.shift();
    const [name, icon] = word;
    const state = states.get(name) || {name, level:0, clean:0, error:-1};
    const repair = state.error >= 0;
    const level = Math.min(state.level + 1, name.length);
    const count = repair ? 1 : level;
    const indices = [...name].map((_,i) => i);
    const holes = repair ? [state.error] : shuffleExerciseItems(indices.slice()).slice(0,count).sort((a,b) => a-b);
    const answer = holes.map(i => name[i]).join('');
    const letters = [...new Set(answer)];
    const size = Math.max(3, letters.length + 1);
    for (const letter of shuffleExerciseItems([...'abcdefghijklmnopqrstuvwxyz'])) {
      if (letters.length === size) break;
      if (!letters.includes(letter)) letters.push(letter);
    }
    shuffleExerciseItems(letters);
    if (count > 1 && letters.join('').startsWith(answer)) letters.push(letters.shift());
    let error = -1;
    return [{
      kind:'拼写', icon, meaning:word[2], prompt:promptFor(word), solution:name, speech:name, hint:icon + ' ' + name,
      symbols:letters, labels:letters, holes, level, repair, extraTime:Math.max(0,count-3)*2000,
      slots:input => indices.map(i => {
        const slot = holes.indexOf(i);
        return slot < 0 ? name[i] : input[slot] || '_';
      }).join(' '),
      judge:input => input === answer ? 'hit' : answer.startsWith(input) ? 'pending' : 'retry',
      describe:input => '第' + (holes[input.length-1]+1) + '格选了 ' + input.slice(-1),
      mistake(input) { if (error < 0) error = holes[input.length-1]; },
      complete(hit, input) {
        if (!hit || error >= 0) {
          state.clean = 0;
          state.error = error >= 0 ? error : holes[input.length];
          state.level = Math.max(0,level - 1 - (hit ? 0 : 1));
        } else if (repair) {
          state.error = -1;
        } else if (count === name.length) {
          state.level = name.length;
        } else if (++state.clean === 2) {
          state.clean = 0;
          state.level++;
        }
        states.delete(name);
        states.set(name,state);
        if (state.level < name.length) active.push(word);
        try { win.localStorage.setItem(key, JSON.stringify([...states.values()])); } catch {}
      }
    }];
  }
  return draw;
}

// 复习键沿用英文原词，和拼写的「拼写 图标 中文」分开。跨局复用未抽完的词袋。
function guardMeaningDeck(words) {
  const byName = new Map(words.map(word => [word[0],word]));
  let bag = [], previous;
  return ({review = []}) => {
    const priority = review.filter(name => byName.has(name));
    let turn = 0;
    return () => {
      if (!bag.length) bag = shuffleExerciseItems(words.slice());
      const forced = ++turn % 3 === 2 && priority.length ? byName.get(priority.shift()) : null;
      const word = forced || bag.find(w => w !== previous && !priority.includes(w[0])) ||
        bag.find(w => w !== previous) || bag[0];
      const index = bag.indexOf(word);
      if (index >= 0) bag.splice(index,1);
      previous = word;
      const [name,icon,meaning] = word;
      const choices = [word];
      for (const other of shuffleExerciseItems(words.slice())) {
        if (choices.every(([,pic,zh]) => pic !== other[1] && zh !== other[2])) choices.push(other);
        if (choices.length === 4) break;
      }
      shuffleExerciseItems(choices);
      const describe = key => byName.get(key)?.[2] || key;
      return [{
        kind:'单词含义', prompt:name, speech:name, cue:name, instruction:'选出单词的意思',
        symbols:choices.map(w => w[0]), labels:choices.map(w => w[2]), pictures:choices.map(w => w[1]),
        solution:meaning, describe, hint:name + ' · ' + meaning, reveal:name + '  ' + icon + '  ' + meaning,
        judge:key => key === name ? 'hit' : 'retry'
      }];
    };
  };
}
