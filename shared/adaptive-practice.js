// 自适应练习调度：按能力独立维护常规档、星标样本、待办与错题。无界面、无战斗依赖，可在 Node 中回放。
const AdaptivePractice = (() => {
  'use strict';

  const math = GameDifficulty.math;
  const WINDOW = 5; // 非口算
  const STAR_WINDOW = 3;
  const MAX_WEIGHT = 9;
  const PRIORITY = {support: 0, verify: 1, upgrade: 2, review: 3, star: 4, regular: 5};

  function emptySkill() {
    return {
      level: 0, regular: [], stars: [], gap: null, upgraded: false, upCount: 0,
      reviewCount: 0, reviewSlot: 0, trial: null, pending: [], wrong: {}, seq: 0
    };
  }

  const usesPolicies=skill=>skill==='en.meaning' || skill.startsWith('zh.');
  // 汉字和词义计数按策略隔离，保留的机会在同一 skill 内总共只有一个。
  function restoreReviews(state,raw) {
    const old=!Object.hasOwn(raw,'reviewByPolicy');
    const source=old ? {default:{count:raw.reviewCount,slot:raw.reviewSlot}} : raw.reviewByPolicy;
    const reviews=Object.create(null);
    let occupied=false;
    for (const id of ['default','reviewFocus',...Object.keys(source || {})]) {
      if (Object.hasOwn(reviews,id) || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(id)) continue;
      const item=source?.[id];
      const count=Number.isSafeInteger(item?.count) && item.count>=0 ? item.count : 0;
      const slot=!occupied && item?.slot===1 ? 1 : 0;
      reviews[id]={count,slot};
      occupied ||= !!slot;
    }
    state.reviewByPolicy=reviews;
    delete state.reviewCount;
    delete state.reviewSlot;
  }
  function reviewFor(state,id='default') {
    if (!state.reviewByPolicy) restoreReviews(state,state);
    return state.reviewByPolicy[id] ||= {count:0,slot:0};
  }
  function offerReview(state,id='default',opening=false) {
    const current=reviewFor(state,id);
    const slots=Object.values(state.reviewByPolicy);
    if (opening && slots.some(r=>r.slot)) return;
    // 当前策略自然到期时合并旧机会，避免未启用的策略长期占位。
    for (const r of slots) r.slot=Number(r===current);
  }

  const isMath = skill => skill === 'math.add' || skill === 'math.sub';
  const windowSize = skill => isMath(skill) ? math.window : WINDOW;
  const zhStages = new Map();
  function stages(skill) {
    if (!zhStages.has(skill)) {
      const rows = Bank().chinesePoolFor(skill === 'zh.all' ? '' : skill.slice(3));
      zhStages.set(skill,[...new Set(rows.map(w=>w.stage))].sort((a,b)=>a-b));
    }
    return zhStages.get(skill);
  }
  function initialLevel(skill) {
    return skill.startsWith('zh.') ? stages(skill)[0] : isMath(skill) ? 1 : 0;
  }
  function nextLevel(skill,level) {
    return skill.startsWith('zh.') ? stages(skill).find(x=>x>level) ?? level : level+1;
  }
  function previousLevel(skill,level) {
    return skill.startsWith('zh.') ? stages(skill).filter(x=>x<level).at(-1) ?? initialLevel(skill)
      : Math.max(initialLevel(skill),level-1);
  }
  function skillState(profile, skill) {
    if (!profile.skills) profile.skills = {};
    if (!profile.skills[skill]) {
      const state = emptySkill();
      state.level = initialLevel(skill);
      if (usesPolicies(skill)) restoreReviews(state,state);
      profile.skills[skill] = state;
    }
    return profile.skills[skill];
  }

  // 最高档与可升档范围：数学 1~4，语文 -1~3，词义 0~1，问答基础组最多 1 档，拼写不按能力升档。
  const MAX_LEVEL = {'math.add': 4, 'math.sub': 4, 'en.meaning': 1, 'en.spelling': 0};
  function maxLevel(skill) {
    if (skill in MAX_LEVEL) return MAX_LEVEL[skill];
    if (skill.startsWith('zh.')) return stages(skill).at(-1);
    if (skill.startsWith('en.qa.')) return Bank().qaStarAvailable(skill) ? 1 : 0;
    return 0;
  }
  function Bank() { return typeof PracticeBank !== 'undefined' ? PracticeBank : null; }
  function hasNextLevel(skill, level) { return level < maxLevel(skill); }

  function nextSeq(state) { return ++state.seq; }

  function recordWrong(state, key) {
    if (!key) return;
    const current = state.wrong[key] || {weight: 0, seq: nextSeq(state)};
    current.weight = Math.min(MAX_WEIGHT, current.weight + 1);
    state.wrong[key] = current;
  }
  function clearWrong(state, key) {
    if (key && state.wrong[key]) delete state.wrong[key];
  }

  function resetWindows(state) {
    delete state.passedKeys;
    state.regular = [];
    state.stars = [];
    state.gap = null;
    state.upgraded = false;
    state.upCount = 0;
  }
  function clearPending(state, kinds) {
    state.pending = state.pending.filter(item => !kinds.includes(item.kind) && !item.active);
  }

  function enqueue(state, task) {
    state.pending.push({...task, active: false, id: nextSeq(state)});
  }

  // Infer the minimum level from the actual pools, including old saves
  // whose wrong entries only contain weight and sequence.
  const reviewPools = new Map();
  function keyLevels(skill) {
    const bank = isMath(skill) ? GameMath : Bank();
    if (!reviewPools.has(skill)) {
      const levels = new Map();
      const add = (key, n) => { if (!levels.has(key)) levels.set(key, n); };
      if (skill.startsWith('zh.')) {
        for (const item of bank.chinesePoolFor(skill === 'zh.all' ? '' : skill.slice(3)))
          add(bank.chineseKey(item.topic, item.answer), item.stage);
      } else if (skill === 'en.meaning') {
        for (const [name] of bank.words) add('en.meaning/' + name, 0);
      } else {
        for (let n = initialLevel(skill); n <= maxLevel(skill); n++) {
          if (skill.startsWith('en.qa.')) {
            for (const row of bank.qaRowsFor(skill, n)) add(bank.qaKey(row[0]), n);
          } else if (skill === 'math.add' || skill === 'math.sub') {
            for (const [a,b] of bank.mathPool(n, skill === 'math.add')) add(bank.mathKey(a,b), n);
          }
        }
      }
      reviewPools.set(skill, levels);
    }
    return reviewPools.get(skill);
  }

  // 从实际可抽的不同题键计算。口算、拼写和词义保留各自的规则。
  function smallPool(skill, level) {
    if (!skill.startsWith('zh.') && !skill.startsWith('en.qa.')) return null;
    // 单主题的单字档逐字过关，包括身体专项合并后的全部单字。
    const topicSingles = skill.startsWith('zh.') && skill !== 'zh.all' && level <= 1;
    const keys = [];
    for (const [key, stage] of keyLevels(skill)) {
      if (stage === level) keys.push(key);
      if (!topicSingles && keys.length > (skill.startsWith('zh.') ? 6 : WINDOW - 1)) return null;
    }
    return keys.length ? keys : null;
  }

  function reviewLevel(skill, level, key) {
    if (skill === 'en.spelling') return null;
    const min = keyLevels(skill).get(key);
    if (min == null || min > level) return null;
    return skill === 'en.meaning' ? level : min;
  }

  // 外层的候选校验由调用方注入：canDraw(task) 返回 false 时该待办被跳过。
  function plan(profile, skill, rng = Math.random, options = {}) {
    const task=selectTask(profile,skill,rng,options);
    if (usesPolicies(skill)) task.policyId=options.policyId ?? 'default';
    return task;
  }

  function selectTask(profile,skill,rng,options) {
    const state=skillState(profile,skill);
    const zh=skill.startsWith('zh.');
    const review=usesPolicies(skill) ? reviewFor(state,options.policyId) : null;
    const easing = isMath(skill) && state.easyLeft > 0;
    const canDraw = options.canDraw || (() => true);

    // 先看显式待办。低优先级任务顺延，高优先级先出。
    const order = state.pending.slice().sort((a, b) => (PRIORITY[a.kind] - PRIORITY[b.kind]) || (a.id - b.id));
    for (const entry of order) {
      if ((skill==='en.meaning' || skill.startsWith('en.qa.')) && entry.key &&
          (options.avoidKeys?.includes(entry.key) || (entry.kind==='review' && !state.wrong[entry.key]))) continue;
      if (entry.active || (easing && entry.kind === 'review')) continue;
      if (entry.kind === 'review' && (reviewLevel(skill, state.level, entry.key) == null ||
          options.avoidKeys?.includes(entry.key))) continue;
      const task = toTask(entry, state, skill);
      if (!task) continue;
      if (entry.kind === 'review') task.level = reviewLevel(skill, state.level, entry.key);
      if (!canDraw(task)) {
        // 无可用题的复习位保留，其余无效待办移除后回常规。
        if (entry.kind !== 'review') state.pending = state.pending.filter(item => item !== entry);
        continue;
      }
      entry.active = true;
      return {...task, skill, entryId: entry.id};
    }

    // 当前策略的到期复习位，同能力、权重高者优先。
    if (!easing && skill !== 'en.spelling' && (review ? review.slot : state.reviewSlot) > 0) {
      // 仅启用轮换的游戏传入复习次数。其他调用方沿用权重、入队顺序。
      const count = item => options.reviewCounts?.get(item.rank) || 0;
      const candidates = Object.entries(state.wrong)
        .filter(([key]) => !options.avoidKeys?.includes(key))
        .map(([key, rank]) => ({key, rank, level: reviewLevel(skill, state.level, key)}))
        .filter(item => item.level != null)
        .sort((a,b) => count(a) - count(b) || b.rank.weight - a.rank.weight || a.rank.seq - b.rank.seq);
      for (const {key, level} of candidates) {
        const candidate = {purpose: 'support', reason: 'review', level, key};
        if (!canDraw(candidate)) continue;
        if (review) review.slot=0;
        else state.reviewSlot -= 1;
        return {...candidate, skill, entryId: 'review', reservedReview: true};
      }
    }

    // 旧存档可能已到词语档。借用空闲复习位，错题优先，不改变当前档位。
    if (zh && state.level >= 2 && review.slot > 0) {
      const missing = [...keyLevels(skill)].filter(([key, stage]) =>
        stage === 1 && Bank().isExtraChineseKey(key) &&
        !state.extraPassed?.includes(key) && !options.avoidKeys?.includes(key) && !state.wrong[key]);
      if (missing.length) {
        const [key, level] = Bank().pick(missing, rng);
        const candidate = {purpose:'support', reason:'character', key, level};
        if (canDraw(candidate)) {
          review.slot=0;
          return {...candidate, skill, entryId:'review', reservedReview:true};
        }
      }
    }

    // 普通星标机会。
    const independent = state.regular.filter(Boolean).length;
    const pool = smallPool(skill, state.level);
    const ready = pool ? pool.every(key => state.passedKeys?.includes(key)) :
      isMath(skill) && state.level === 1
        ? state.regular.length >= math.firstStreak && state.regular.slice(-math.firstStreak).every(Boolean)
        : state.regular.length >= windowSize(skill) && independent >= (isMath(skill) ? math.promoteCorrect : options.rules?.challengeAt ?? WINDOW - 1);
    if (!easing && ready && hasNextLevel(skill, state.level) &&
        (pool || state.gap === null || state.gap >= (options.rules?.challengeGap ?? 2))) {
      const candidate = {purpose: 'challenge', reason: 'star', level: nextLevel(skill,state.level)};
      if (canDraw(candidate)) return {...candidate, skill, entryId: 'star', reservedStar: true};
    }

    const regular = {purpose: 'regular', reason: 'normal', level: state.level};
    // 跨局或刷新后也优先补齐未独立通过的题，避免重复刷同一道计数。
    if (pool && state.passedKeys?.length && (hasNextLevel(skill, state.level) || skill.startsWith('zh.'))) {
      const remaining = pool.filter(key => !state.passedKeys.includes(key) && !options.avoidKeys?.includes(key));
      if (remaining.length) regular.key = Bank().pick(remaining, rng);
    }
    return {...regular, skill, entryId: 'regular'};
  }

  function toTask(entry, state, skill) {
    if (entry.kind === 'support') return {purpose: 'support', reason: entry.reason || 'repair', level: entry.level ?? state.level, key: entry.key, trial: entry.trial};
    if (entry.kind === 'verify') return {purpose: 'challenge', reason: 'verify', level: nextLevel(skill,state.level), trial: 'verify'};
    if (entry.kind === 'upgrade') return {purpose: 'support', reason: 'upgrade', level: entry.level ?? state.level};
    if (entry.kind === 'review') return {purpose: 'support', reason: 'review', level: state.level, key: entry.key};
    return null;
  }

  function release(profile, skill, task) {
    // 预订后尚未产生首次结果就中止或换题：把待办放回队列，已扣的复习位恢复。
    const state = skillState(profile, skill);
    if (!task) return;
    if (task.reservedReview) {
      if (usesPolicies(skill)) offerReview(state,task.policyId);
      else state.reviewSlot = 1;
    }
    state.pending.forEach(entry => { if (entry.id === task.entryId) entry.active = false; });
  }

  function finishEntry(state, task) {
    if (task.entryId === 'regular' || task.entryId === 'star' || task.entryId === 'review') return;
    state.pending = state.pending.filter(entry => entry.id !== task.entryId);
  }

  function applyFirst(profile, skill, task, first, key) {
    const state = skillState(profile, skill);
    const independent = first === 'independent';
    if (first === 'difficult' && skill !== 'en.spelling') recordWrong(state, key);
    if (independent) clearWrong(state, key);
    if (skill.startsWith('zh.') && key && Bank().isExtraChineseKey(key)) {
      const passed = new Set(state.extraPassed);
      if (independent) passed.add(key);
      else passed.delete(key);
      state.extraPassed = [...passed];
    }
    // 口算的降难只影响新题选择。预订、中止和原题订正均不消耗练习机会。
    if (isMath(skill)) {
      if (!independent) state.easyLeft = Math.max(math.errorEasy, state.easyLeft || 0);
      else if (state.easyLeft) state.easyLeft--;
    }

    const pool = smallPool(skill, state.level);
    if (pool?.includes(key) && (hasNextLevel(skill, state.level) || skill.startsWith('zh.'))) {
      const passed = new Set(state.passedKeys);
      if (independent) passed.add(key);
      else passed.delete(key);
      state.passedKeys = [...passed];
    }
    if (task.purpose === 'challenge') {
      state.stars.push(independent);
      if (state.stars.length > STAR_WINDOW) state.stars.shift();
      state.gap = 0;
      if (isMath(skill) && !independent) {
        // 原题订正不占机会。每次只预订一道新题，独立通过后不留多余待办。
        const left = task.reason === 'verify' ? (state.trial?.left ?? 1) - 1 : math.attempts - 1;
        if (left > 0) {
          state.trial = {left};
          enqueue(state, {kind:'verify', level:state.level + 1, trial:'math-retry'});
        } else {
          state.trial = null;
          state.regular = [];
          state.stars = [];
        }
        return;
      }
      if (independent) {
        // 小池已经逐题通过，一道新档挑战成功即升档，挑战题本身也计入新档。
        if ((pool || isMath(skill) || (state.stars.length >= STAR_WINDOW && state.stars.filter(Boolean).length >= (task.rules?.challengePass ?? 2))) &&
            hasNextLevel(skill, state.level)) {
          state.level = nextLevel(skill,state.level);
          resetWindows(state);
          if (isMath(skill) && state.level === 2) state.easyLeft = math.crossingEasy;
          const nextPool = smallPool(skill, state.level);
          if (nextPool?.includes(key)) state.passedKeys = [key];
          state.upgraded = !nextPool;
          clearPending(state, ['support', 'verify', 'upgrade']);
          state.trial = null;
        }
      } else if (task.reason === 'verify') {
        // 验证失败：不循环补救，清空两个窗口和试探状态，重新积累常规题。
        state.trial = null;
        resetWindows(state);
        clearPending(state, ['support', 'verify', 'upgrade']);
      } else {
        // 小池只补一道，再用下一档的新题验证。
        const count = pool ? 1 : 2;
        state.trial = {left: count};
        clearPending(state, ['support', 'verify', 'upgrade']);
        for (let i = 0; i < count; i++) {
          enqueue(state, {kind: 'support', reason: 'starRepair', level: state.level, trial: 'star-repair'});
        }
        enqueue(state, {kind: 'verify', level: nextLevel(skill,state.level), trial: 'star-repair'});
      }
      return;
    }

    if (task.purpose === 'support') {
      if (task.reason === 'upgrade') return;
      if (task.trial === 'star-repair' && state.trial) {
        if (!independent) {
          // 补救题未独立：结束试探，清空两个窗口，重新积累常规题。
          state.trial = null;
          resetWindows(state);
          clearPending(state, ['support', 'verify', 'upgrade']);
        } else {
          state.trial.left = Math.max(0, state.trial.left - 1);
        }
      }
      return;
    }

    // 按同一能力的常规窗口判断降档。
    state.regular.push(independent);
    if (state.regular.length > windowSize(skill)) state.regular.shift();
    if (state.regular.length >= windowSize(skill) && state.regular.filter(item => !item).length >= (isMath(skill) ? math.demoteErrors : task.rules?.demoteErrors ?? 3)) {
      state.level = previousLevel(skill,state.level);
      resetWindows(state);
      clearPending(state, ['support', 'verify', 'upgrade', 'star']);
      state.trial = null;
    }
  }

  function applyEnd(profile, skill, task, end) {
    const state = skillState(profile, skill);
    if (!end || end === 'unfinished') return;
    const pool = smallPool(skill, state.level);
    if (pool && skill.startsWith('zh.') && !hasNextLevel(skill, state.level) &&
        pool.every(key => state.passedKeys?.includes(key))) {
      // 最高档已没有新词可升，轮间穿插一题上一档学过的词。
      delete state.passedKeys;
      enqueue(state, {kind:'support', reason:'recap', level:previousLevel(skill,state.level)});
    }
    if (task.purpose === 'regular') {
      if (state.gap !== null) state.gap += 1;
      if (state.upgraded && !pool) {
        state.upCount += 1;
        // 升档后仅在本档累计完成第 2、4 道常规时各排 1 道巩固。
        if (state.upCount === 2 || state.upCount === 4) {
          enqueue(state, {kind: 'upgrade', level: state.level});
        }
      }
      if (skill === 'en.spelling') return;
      if (usesPolicies(skill)) {
        const review=reviewFor(state,task.policyId);
        const interval=task.rules?.reviewEvery ?? 3;
        if (review.count===Number.MAX_SAFE_INTEGER) review.count%=interval;
        if (++review.count % interval===0) offerReview(state,task.policyId);
        return;
      }
      state.reviewCount += 1;
      if (state.reviewCount % (task.rules?.reviewEvery ?? 3) === 0) state.reviewSlot = Math.min(1, state.reviewSlot + 1);
    }
  }

  // 记录事件：{type:'first', first, key} 或 {type:'end', end}。用 task.first/task.end 保证幂等。
  function record(profile, skill, task, event) {
    const state = skillState(profile, skill);
    if (!task) return {changed: false};
    if (!task.first && !task.end) {
      task.first = null;
      task.end = null;
    }
    if (event.type === 'first') {
      if (task.first) return {changed: false};
      task.first = event.first;
      applyFirst(profile, skill, task, event.first, event.key);
      finishEntry(state, task);
      return {changed: true, level: state.level};
    }
    if (event.type === 'end') {
      if (task.end) return {changed: false};
      task.end = event.end;
      applyEnd(profile, skill, task, event.end);
      return {changed: true, level: state.level};
    }
    return {changed: false};
  }

  // 口算每局重新定档，其他学科继续保留待办。
  function beginRun(profile) {
    if (!profile.skills) return;
    for (const [skill, state] of Object.entries(profile.skills)) {
      if (isMath(skill)) {
        profile.skills[skill] = {...emptySkill(), level:initialLevel(skill), wrong:state.wrong, seq:state.seq};
        continue;
      }
      state.pending.forEach(entry => { entry.active = false; });
    }
  }

  // 讲解后点「练一题」：把关联巩固排到当前能力的队首优先级。
  function enqueuePractice(profile, skill, level) {
    const state = skillState(profile, skill);
    if (isMath(skill)) {
      if (state.pending.some(item => item.kind === 'verify')) return;
      level = state.level;
    }
    enqueue(state, {kind: 'support', reason: 'practice', level});
  }

  const boolArray = (value, max) => Array.isArray(value) && value.length <= max && value.every(item => typeof item === 'boolean');
  function restoreSkill(name, raw) {
    const state = emptySkill();
    if (!raw || typeof raw !== 'object') return null;
    // 新旧口算存档均只读取错题历史，避免旧档位和未完成的挑战影响新局。
    if (name.startsWith('math.')) raw = {...emptySkill(), level:initialLevel(name), wrong:raw.wrong, seq:raw.seq};
    state.level = initialLevel(name);
    let dropped = false;
    let kept = false;
    if (Number.isInteger(raw.level) && raw.level >= -1 && raw.level <= 4) { state.level = raw.level; kept = true; } else dropped = true;
    if (name.startsWith('en.qa.') && (state.level<0 || state.level>maxLevel(name))) {
      state.level=0;
      dropped=true;
    }
    const bodyUpgrade = name.startsWith('zh.') && guardChineseTopics[name.slice(3)]==='t003' && state.level===0;
    if (name.startsWith('zh.') && !stages(name).includes(state.level) && !bodyUpgrade) {
      state.level = initialLevel(name);
      dropped = true;
    }
    if (boolArray(raw.regular, 5)) { state.regular = raw.regular.slice(); kept = true; } else dropped = true;
    if (boolArray(raw.stars, 3)) { state.stars = raw.stars.slice(); kept = true; } else if (raw.stars !== undefined) dropped = true;
    if (raw.gap === null || (Number.isInteger(raw.gap) && raw.gap >= 0)) state.gap = raw.gap; else if (raw.gap !== undefined) dropped = true;
    state.upgraded = raw.upgraded === true;
    if (Number.isInteger(raw.upCount) && raw.upCount >= 0) state.upCount = raw.upCount;
    if (usesPolicies(name)) restoreReviews(state,raw);
    else if (Number.isInteger(raw.reviewCount) && raw.reviewCount >= 0) state.reviewCount = raw.reviewCount;
    if (!usesPolicies(name) && (raw.reviewSlot === 0 || raw.reviewSlot === 1)) state.reviewSlot = raw.reviewSlot;
    if (name==='en.meaning') {
      if (state.level!==1) state.level=0;
      for (const key of ['recentWords','roundWords']) {
        const list=Array.isArray(raw[key]) ? raw[key] : [];
        const words=[...new Set(list.filter(w=>Bank().wordMap.has(w)))];
        state[key]=key==='recentWords' ? words.slice(-29) : words;
      }
    }
    if (raw.trial && Number.isInteger(raw.trial.left) && raw.trial.left >= 0 && raw.trial.left <= 2) state.trial = {left: raw.trial.left};
    if (Array.isArray(raw.pending)) {
      for (const entry of raw.pending) {
        if (!entry || typeof entry !== 'object') { dropped = true; continue; }
        if (!['support', 'verify', 'upgrade', 'review', 'star'].includes(entry.kind)) { dropped = true; continue; }
        const clean = {...entry, active: false};
        if (entry.kind === 'review' && typeof entry.key !== 'string') { dropped = true; continue; }
        if (entry.level !== undefined && !Number.isInteger(entry.level)) { dropped = true; continue; }
        state.pending.push(clean);
      }
    }
    if (bodyUpgrade) {
      // 旧档的进阶单字并入起步池，原星标不能作为双字词挑战的成绩。
      state.level = initialLevel(name);
      state.regular = [];
      state.stars = [];
      state.trial = null;
      state.gap = null;
      state.pending = state.pending.filter(entry => !entry.trial && entry.kind !== 'verify');
    }
    if (name.startsWith('zh.') && Array.isArray(raw.extraPassed)) {
      const topic = name === 'zh.all' ? '' : name.slice(3);
      state.extraPassed = PracticeBank.chinesePoolFor(topic).filter(item => item.extra)
        .map(item => PracticeBank.chineseKey(item.topic, item.answer)).filter(key => raw.extraPassed.includes(key));
    }
    const pool = smallPool(name, state.level);
    if (pool) {
      state.upgraded = false;
      state.pending = state.pending.filter(entry => entry.kind !== 'upgrade');
      if (Array.isArray(raw.passedKeys)) state.passedKeys = pool.filter(key => raw.passedKeys.includes(key));
    }
    function restoreWrong(rows) {
      const result = {};
      if (!rows || typeof rows !== 'object') return result;
      for (const [key, value] of Object.entries(rows)) {
        if (!value || typeof value !== 'object') { dropped = true; continue; }
        const weight = Number.isInteger(value.weight) ? Math.max(0, Math.min(MAX_WEIGHT, value.weight)) : 1;
        const seq = Number.isInteger(value.seq) ? value.seq : 0;
        result[key] = {weight, seq:name==='en.meaning' ? Math.max(0,seq) : seq};
        if (name.startsWith('en.qa.') && Number.isSafeInteger(value.reviews) && value.reviews>0)
          result[key].reviews=value.reviews;
      }
      return result;
    }
    state.wrong=restoreWrong(raw.wrong);
    if (name==='en.meaning') {
      // 旧词退出词库后仍保留原记录，不让它继续占据调度队列。
      const unknown = key => typeof key==='string' && key.startsWith('en.meaning/') &&
        !Bank().wordMap.has(key.slice('en.meaning/'.length));
      const wrong = restoreWrong(raw.retiredWords?.wrong);
      const pending = Array.isArray(raw.retiredWords?.pending) ? raw.retiredWords.pending.map(entry=>({...entry,active:false})) : [];
      for (const key of Object.keys(state.wrong)) if (unknown(key)) {
        wrong[key]=state.wrong[key];
        delete state.wrong[key];
      }
      state.pending=state.pending.filter(entry=>{
        if (!unknown(entry.key)) return true;
        pending.push(entry);
        return false;
      });
      if (Object.keys(wrong).length || pending.length) {
        state.retiredWords={wrong,pending};
        if (!raw.retiredWords) console.warn('旧词义记录已隔离',Object.keys(wrong),pending.length);
      }
    }
    if (name.startsWith('zh.') && raw.policyState && typeof raw.policyState==='object')
      state.policyState = {...raw.policyState};
    state.seq = Number.isInteger(raw.seq) && raw.seq >= 0 ? raw.seq : 0;
    // 整个能力条目没有任何有效字段时视为损坏项丢弃，避免用空档占据能力表。
    return kept ? {state, dropped} : null;
  }

  return {emptySkill, offerReview, nextLevel, restoreSkill, smallPool, skillState, initialLevel, maxLevel, hasNextLevel, plan, record, release, beginRun, recordWrong, clearWrong, enqueuePractice};
})();
