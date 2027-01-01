// 优先出不同长度的新词，未掌握的词按上次作答顺序轮换。存档只记录已结算的状态，未答完就离开不降级。
function guardSpellingPractice(words, win, review, spellingErrors) {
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
  if (spellingErrors) {
    // 同步错位，不复制另一款游戏的补空等级、连对次数和复习间隔。
    for (const state of states.values()) state.error = spellingErrors.get(state.name) ?? -1;
    for (const [name,error] of spellingErrors) if (byName.has(name) && !states.has(name))
      states.set(name,{name,level:0,clean:0,error});
  }
  const promptFor = ([,icon,zh]) => '拼写 ' + icon + ' ' + zh;
  const active = [], repairs = [];
  let turn = 0;
  for (const state of states.values()) {
    const word = byName.get(state.name);
    if (state.error >= 0) repairs.push({word, due:0});
    else if (state.level < state.name.length) active.push(word);
  }
  const priority = pool.filter(word => !states.has(word[0]) && review.includes(promptFor(word)));
  const fresh = pool.filter(word => !states.has(word[0]) && !priority.includes(word));
  // 每种剩余词长先随机出一个新词，再沿用打乱后的顺序。
  const lengths = new Set();
  const opening = fresh.filter(([name]) => {
    if (lengths.has(name.length)) return false;
    lengths.add(name.length);
    return true;
  });
  const unseen = opening.concat(fresh.filter(word => !opening.includes(word)));
  function nextWord() {
    if (repairs[0]?.due <= turn) return repairs.shift().word;
    // 开局可接续上次已升级的词，初学词仍优先轮遍新词。
    if (!turn && states.get(active[0]?.[0])?.level > 0) return active.shift();
    if (priority.length) return priority.shift();
    if (unseen.length) return unseen.shift();
    if (active.length) return active.shift();
    if (repairs.length) return repairs.shift().word;
    // 全部掌握后按最早完成的顺序复习全拼。
    return byName.get(states.keys().next().value);
  }
  function draw() {
    const word = nextWord();
    turn++;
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
          if (!repair) state.level = Math.max(0,level - 1 - (hit ? 0 : 1));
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
        if (state.error >= 0) repairs.push({word, due:turn + 5});
        else if (state.level < name.length) active.push(word);
        try { win.localStorage.setItem(key, JSON.stringify([...states.values()])); } catch {}
      }
    }];
  }
  return draw;
}

// 复习键沿用英文原词，和拼写的「拼写 图标 中文」分开。跨局复用未抽完的词袋。
function guardMeaningDeck({win,progressStorage,reviewStore,review=[],meaningScenario='meaning',rng=Math.random}={}) {
  const key='star-guard-meaning-v1', skill=GuardMeaning.skill;
  let storage=progressStorage, raw;
  try {
    storage ||= win?.localStorage;
    raw=JSON.parse(storage?.getItem(key) || 'null');
  } catch {}
  const profile={skills:{}};
  const restored=AdaptivePractice.restoreSkill(skill,raw);
  if (restored) profile.skills[skill]=restored.state;
  const state=AdaptivePractice.skillState(profile,skill);
  if (!reviewStore) for (const name of review) {
    if (PracticeBank.wordMap.has(name)) AdaptivePractice.recordWrong(state,skill+'/'+name);
  }
  const engine=GuardMeaning.create(meaningScenario,rng);
  function save() {
    try {storage?.setItem(key,JSON.stringify(state));} catch {}
  }
  return () => {
    reviewStore?.syncSkill(skill,state);
    const task=engine.plan(profile);
    const card=engine.draw(task,profile);
    save();
    const {answer:name,options}=card;
    const [,icon,meaning]=PracticeBank.wordMap.get(name);
    function first(hit) {
      engine.recordFirst(profile,task,card,hit?'independent':'difficult');
    }
    function end(result) {
      AdaptivePractice.record(profile,skill,task,{type:'end',end:result});
      save();
    }
    // 共享错题仍由星球报告模块记录，这里只更新本游戏进度。
    return [{
      kind:'单词含义',prompt:name,speech:name,cue:name,instruction:card.instruction,
      level:task.level,challenge:task.purpose==='challenge',reason:task.reason,
      symbols:options.map(o=>o.value),labels:options.map(o=>o.label),pictures:options.map(o=>o.picture),
      solution:meaning,describe:key=>PracticeBank.wordMap.get(key)?.[2] || key,
      hint:name+' · '+meaning,reveal:name+'  '+icon+'  '+meaning,
      judge:key=>key===name?'hit':'retry',
      mistake(){ first(false); save(); },
      settle(clean){ first(clean); end(task.first==='independent'?'independent':'corrected'); },
      timeout(){ first(false); end('timeout'); },
      cancel(){
        if (task.end) return;
        if (task.first) end('unfinished');
        else { AdaptivePractice.release(profile,skill,task); save(); }
      }
    }];
  };
}
