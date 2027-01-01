// 只保存错题、权重和拼写错位。难度、升级窗口、连续答对次数留在各游戏。
const GuardReviewStore = (() => {
  const storageKey = 'guard-shared-review-v1';
  const spellingPrefix = 'en.spelling/';
  const byPrompt = new Map(), byKey = new Map();
  function promptFor(word) {
    // 老题沿用原报告键。新题使用唯一键，允许复用相同的图标。
    return GuardZhData.legacy.items[word.id]?.prompt || '识字/' + word.answer;
  }
  function register(key, prompt, skills) {
    byPrompt.set(prompt, key);
    byKey.set(key, {prompt, skills});
  }
  for (const w of guardChinesePool)
    register(PracticeBank.chineseKey(w.topic,w.answer), promptFor(w), ['zh.all','zh.' + w.topic]);
  for (const [name] of PracticeBank.words) register('en.meaning/' + name, name, ['en.meaning']);
  for (const [name, icon, zh] of PracticeBank.spellingWords)
    register('en.spelling/' + name, '拼写 ' + icon + ' ' + zh, ['en.spelling']);
  for (const [id, word, count, question] of PracticeBank.qaRows)
    register(PracticeBank.qaKey(id), '听问答 ' + id + ' · ' + count + ' × ' + word + ' · ' + question, []);
  for (const group of PracticeBank.qaSkills) {
    const skill = 'en.qa.' + group;
    for (const level of [0,1]) for (const [id] of PracticeBank.qaRowsFor(skill,level))
      byKey.get(PracticeBank.qaKey(id)).skills.push(skill);
  }

  // 口算题池很大，只转换实际遇到的算式，保留操作数顺序和加减号。
  function keyFor(prompt) {
    if (typeof prompt !== 'string') return;
    const match = /^(\d{1,2}) ([+−]) (\d{1,2})$/.exec(prompt);
    return match ? GameMath.mathKey(+match[1], match[2] === '+' ? +match[3] : -match[3]) : byPrompt.get(prompt);
  }
  function describe(key) {
    if (typeof key !== 'string') return;
    const match = /^math\.(add|sub)\/(\d{1,2})([+-])(\d{1,2})$/.exec(key);
    if (!match) return byKey.get(key);
    const a = +match[2], b = Number(match[3]+match[4]);
    if (GameMath.mathKey(a,b) !== key) return;
    return {prompt:GameMath.mathText(a,b), skills:['math.' + match[1]]};
  }

  const sessions = new WeakMap();
  function open(win, progressStorage) {
    if (sessions.has(win)) return sessions.get(win);
    let storage, memory, unknownRows=[];
    const reported=new Set();
    try { storage = progressStorage || win.localStorage; } catch {}
    function read(name) {
      try { return JSON.parse(storage?.getItem(name) || 'null'); } catch { return null; }
    }
    function save(rows) {
      memory = rows;
      try { storage?.setItem(storageKey, JSON.stringify([...rows,...unknownRows])); }
      catch { storage = null; }
    }
    function load() {
      const saved = read(storageKey);
      if (!saved && memory) return memory;
      const rows = new Map();
      function add(key, weight, index) {
        if (!describe(key) || !Number.isSafeInteger(weight) || weight < 1) return;
        const prior = rows.get(key);
        const row = {weight:Math.min(9, Math.max(weight, prior?.weight || 0))};
        if (key.startsWith(spellingPrefix))
          row.index = Number.isInteger(index) && index >= 0 && index < key.slice(spellingPrefix.length).length ? index : prior?.index ?? 0;
        rows.set(key, row);
      }
      if (Array.isArray(saved)) {
        // 不认识的条目不参加调度，也不能在保存其他题目时被清空。
        unknownRows=[];
        let migrated=false;
        for (const pair of saved) if (Array.isArray(pair)) {
          const qa=typeof pair[0]==='string' && pair[0].startsWith('听问答 ') && keyFor(pair[0]);
          const weight=pair[1]?.weight ?? pair[1];
          if (qa && Number.isSafeInteger(weight) && weight>0) {
            add(qa,weight);
            migrated=true;
            continue;
          }
          if (!describe(pair[0])) {
            unknownRows.push(pair);
            if (typeof pair[0]==='string' && pair[0].startsWith('en.') && !reported.has(pair[0])) {
              reported.add(pair[0]);
              console.warn('未识别的英语错题已保留',pair[0]);
            }
          }
          else add(pair[0], pair[1]?.weight, pair[1]?.index);
        }
        if (migrated) save(rows);
        return rows;
      }
      // 只迁移一次。旧共享语文表即使为空也优先，防止已清除的题被旧档恢复。
      const chinese = read('guard-chinese-review-v1');
      if (Array.isArray(chinese)) for (const pair of chinese)
        if (Array.isArray(pair)) add(pair[0],pair[1]);
      const star = read('star-guard-review-v1');
      if (Array.isArray(star)) for (const pair of star) {
        if (!Array.isArray(pair)) continue;
        const key = keyFor(pair[0]);
        if (!Array.isArray(chinese) || !key?.startsWith('zh/')) add(key,pair[1]);
      }
      const spelling = read('star-guard-spelling-v2') ?? read('star-guard-spelling-v1');
      if (Array.isArray(spelling)) for (const item of spelling)
        if (item?.error >= 0) add('en.spelling/' + item.name, 1, item.error);
      const egg = read('egg-guard-progress-v1');
      if (egg?.version === 1) {
        for (const [skill,state] of Object.entries(egg.skills || {})) {
          if (Array.isArray(chinese) && skill.startsWith('zh.')) continue;
          for (const [key,rank] of Object.entries(state?.wrong || {})) add(key,rank?.weight);
        }
        for (const [name,item] of Object.entries(egg.spelling?.words || {}))
          if (item?.error >= 0) add('en.spelling/' + name,1,item.error);
      }
      save(rows);
      return rows;
    }
    function record(key, independent, index, holes) {
      if (!describe(key)) return;
      const rows = load();
      const old = rows.get(key);
      if (independent) {
        if (!old || (old.index != null && !holes?.includes(old.index))) return;
        rows.delete(key);
      } else {
        const row = {weight:Math.min(9, (old?.weight || 0) + 1)};
        if (key.startsWith(spellingPrefix)) row.index = index ?? holes?.[0] ?? 0;
        rows.set(key,row);
      }
      save(rows);
    }
    function starQueue() {
      return [...load()].map(([key,row]) => [describe(key).prompt, row.weight]);
    }
    function spellingErrors() {
      const errors = new Map();
      for (const [key,row] of load()) if (row.index != null) errors.set(key.slice(spellingPrefix.length),row.index);
      return errors;
    }
    function syncSpelling(spelling) {
      const errors = spellingErrors();
      for (const [name,state] of Object.entries(spelling.words)) {
        if (!errors.has(name)) state.error = -1;
      }
      spelling.repairs = spelling.repairs.filter(item => errors.has(item.name));
      for (const [name,index] of errors) {
        const state = spelling.words[name] ||= {level:0, clean:0};
        state.error = index;
        if (!spelling.repairs.some(item => item.name === name))
          spelling.repairs.push({name,due:spelling.turn});
      }
    }
    function syncSkill(skill, state) {
      const wrong = {};
      const rows=[...load()];
      // 新引入的同权重错题不继承另一款游戏的插入顺序。
      if (skill.startsWith('zh.') || skill==='en.meaning') rows.sort(([a],[b])=>a<b?-1:a>b?1:0);
      for (const [key, {weight}] of rows) {
        const {skills} = describe(key);
        if (!skills.includes(skill)) continue;
        const rank = state.wrong[key] || {seq:++state.seq};
        rank.weight = weight;
        wrong[key] = rank;
      }
      state.wrong = wrong;
    }
    const store = {record, starQueue, spellingErrors, syncSkill, syncEgg:syncSkill, syncSpelling};
    sessions.set(win, store);
    return store;
  }
  return {open, promptFor, keyFor, promptForKey:key=>describe(key)?.prompt};
})();
