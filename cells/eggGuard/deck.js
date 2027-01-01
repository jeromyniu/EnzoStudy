// 恐龙蛋保卫战题卡：把调度任务转成可作答的题卡，负责袋、干扰项、提示与解法。无界面与战斗依赖。
const EggGuardDeck = (() => {
  'use strict';
  const Bank = PracticeBank;

  // 只在本页跨局复用，不把抽题顺序写进学习存档。
  function createHistory() {
    return {rounds: new Map(), recent: new Map(), reviewCounts: new WeakMap(), units: new Map()};
  }

  function create({rng = Math.random, history = createHistory(), scenario=null, meaningScenario=null, policies={}} = {}) {
    const {rounds, recent, reviewCounts} = history;

    // 固定池每轮不放回。小池给换轮留随机余地，复习插入或候选变化时优先不连出。
    function pickRound(id, pool, keyOf, skill, preferred) {
      if (!rounds.has(id)) rounds.set(id, new Set());
      const used = rounds.get(id);
      // 穿插其他档位时，间隔按当前池中的题计算。
      const keys = new Set(pool.map(keyOf));
      const last = avoidList(skill).filter(key => keys.has(key));
      let choices = pool.filter(item => !used.has(keyOf(item)));
      if (!choices.length || (pool.length > 1 && choices.length === 1 && keyOf(choices[0]) === last.at(-1))) {
        used.clear();
        choices = pool;
      }
      const gap = Math.min(8, Math.max(1, pool.length - 2));
      const avoid = new Set(last.slice(-gap));
      if (avoid.size && choices.length > 1) {
        const spaced = choices.filter(item => !avoid.has(keyOf(item)));
        if (spaced.length) choices = spaced;
        else {
          // 插题后剩余候选都在近期出现过，选上次出现最早的。
          choices = [choices.reduce((a,b) => last.lastIndexOf(keyOf(a)) < last.lastIndexOf(keyOf(b)) ? a : b)];
        }
      }
      const fresh = preferred && choices.filter(preferred);
      const item = Bank.pick(fresh?.length ? fresh : choices, rng);
      used.add(keyOf(item));
      return item;
    }

    function avoidList(skill) { return recent.get(skill) || []; }
    function noteKey(skill, key) {
      const list = recent.get(skill) || [];
      list.push(key);
      while (list.length > 8) list.shift();
      recent.set(skill, list);
    }
    const policyId=scenario ? GuardScenario.resolve({subject:'zh',scenario}) : 'default';
    const literacy = GuardLiteracy.create({rng, policyId, policies, reviewCounts, avoidList, noteKey, pickRound});
    const qa = GuardQa.create(rng);
    let meaning;
    function meaningEngine() {
      return meaning ||= GuardMeaning.create(meaningScenario || 'meaning',rng,reviewCounts);
    }
    function plan(profile, skill) {
      if (skill.startsWith('en.qa.')) return qa.plan(profile,skill);
      if (skill==='en.meaning') return meaningEngine().plan(profile);
      if (skill.startsWith('zh.')) return literacy.plan(profile,skill);
      // 小池先看完本轮，再复习近期错题。
      const level = AdaptivePractice.skillState(profile, skill).level;
      const pool = AdaptivePractice.smallPool(skill, level);
      const avoidKeys = avoidList(skill).slice(-Math.max(1, (pool?.length || 0) - 1));
      return AdaptivePractice.plan(profile, skill, rng, {avoidKeys, reviewCounts});
    }
    function noteReview(profile, task, key) {
      if (task.reason !== 'review') return;
      const rank = profile.skills[task.skill]?.wrong[key];
      if (rank) reviewCounts.set(rank, (reviewCounts.get(rank) || 0) + 1);
    }

    function recordFirst(profile, task, card, first) {
      if (card.kind==='qa') return qa.recordFirst(profile,task,card,first);
      if (card.kind==='meaning') return meaningEngine().recordFirst(profile,task,card,first);
      if (card.kind === 'chinese') return literacy.recordFirst(profile,task,card,first === 'independent');
      noteReview(profile,task,card.key);
      AdaptivePractice.record(profile,task.skill,task,{type:'first',first,key:card.key});
    }

    /* ---------- 口算 ---------- */
    function mathCard(task, profile) {
      const keyOf = ([x,y]) => Bank.mathKey(x,y);
      const select = (pool, simple) => pickRound(task.skill + ':' + task.level + ':' + simple,
        pool, keyOf, task.skill, simple ? pair => !profile.skills?.[task.skill]?.wrong?.[keyOf(pair)] : null);
      const {a,b,key,text,answer,crossing} = GameMath.draw(task, profile, avoidList(task.skill), rng, undefined, select);
      return base(task, {
        kind: 'math', key, prompt: text, answer, crossing,
        speech: null,
        hint: mathHint(a, b),
        solution: text + ' = ' + answer,
        explain: mathHint(a, b).text
      });
    }
    // 口算无现成录音：提示只显示文字，不朗读。
    function mathHint(a, b) {
      if (b > 0) {
        if (a < 10 && a + b > 10) {
          const need = 10 - a;
          return {text: `把 ${b} 分成 ${need} 和 ${b - need}，先给 ${a} 添 ${need} 凑成 10`};
        }
        if (a >= 10 || b >= 10) return {text: '十位加十位，个位加个位，分开算'};
        return {text: `从 ${a} 往后数 ${b} 下`};
      }
      const n = Math.abs(b);
      if (n >= 10) return {text: n % 10 ? `先减去 ${n - n % 10}，再减去 ${n % 10}` : '只减十位，个位不变'};
      if (a > 10 && a % 10 < n) {
        return {text: `先从 ${a} 拿出 10，10 减 ${n} 剩 ${10 - n}，再加 ${a - 10}`};
      }
      if (a >= 10 && a % 10 >= n) return {text: '十位不变，个位减个位'};
      return {text: `从 ${a} 往回数 ${n} 下`};
    }

    /* ---------- 单词拼写 ---------- */
    function spellingState(profile, name) {
      if (!profile.spelling) profile.spelling = {words: {}, repairs: [], turn: 0};
      const states = profile.spelling.words;
      if (!states[name]) states[name] = {level: 0, clean: 0, error: -1};
      return states[name];
    }
    function spellingCard(task, profile) {
      if (!profile.spelling) profile.spelling = {words: {}, repairs: [], turn: 0};
      const spelling = profile.spelling;
      let word;
      let repaired = null;
      if (task.key && task.key.startsWith('en.spelling/')) {
        const name = task.key.slice('en.spelling/'.length);
        word = Bank.spellingNames.has(name) && Bank.wordMap.get(name);
        repaired = spelling.words[name];
      }
      if (!word) {
        const due = (spelling.repairs || []).find(item => item.due <= spelling.turn);
        if (due) {
          // Reserve until completion so aborting an unanswered repair keeps it due.
          word = Bank.wordMap.get(due.name);
          repaired = spellingState(profile, due.name);
        }
      }
      if (!word) {
        const waiting = new Set(spelling.repairs.map(item => item.name));
        const available = Bank.spellingWords.filter(([name]) => !waiting.has(name));
        word = pickRound(task.skill, available.length ? available : Bank.spellingWords,
          row => 'en.spelling/' + row[0], task.skill);
        repaired = spellingState(profile, word[0]);
      }
      const [name, icon, zh] = word;
      const state = repaired || spellingState(profile, name);
      // 按存档状态推导本次挖空数：修复只考错位；否则 level+1 空，全拼一次通过即掌握。
      const repair = state.error >= 0;
      let count;
      if (repair) count = 1;
      else count = Math.min(state.level + 1, name.length);
      const indices = [...name].map((_, index) => index);
      const holes = repair ? [state.error] : Bank.shuffle(indices.slice(), rng).slice(0, count).sort((x, y) => x - y);
      const answer = holes.map(index => name[index]).join('');
      const letters = [...new Set(answer)];
      const size = Math.max(3, letters.length + 1) + (!repair && task.level >= 1 ? 1 : 0);
      for (const letter of Bank.shuffle('abcdefghijklmnopqrstuvwxyz'.split(''), rng)) {
        if (letters.length >= size) break;
        if (!letters.includes(letter)) letters.push(letter);
      }
      Bank.shuffle(letters, rng);
      // 多空题不让正确字母顺序正好排在键区最前，避免照顺序点即通过。
      if (count > 1 && letters.join('').startsWith(answer)) letters.push(letters.shift());
      const key = 'en.spelling/' + name;
      const masked = [...name].map((ch, index) => holes.includes(index) ? '_' : ch).join(' ');
      return base(task, {
        kind: 'spelling', key,
        prompt: {icon, zh, name, masked},
        speech: {text: name, lang: 'en-US', rate: 0.85},
        instruction: '补上缺少的字母',
        holes, answer, letters, spellingRepair: repair, count, wordName: name,
        hint: {
          text: `${icon} ${zh}：第 ${holes[0] + 1} 格是 ${name[holes[0]]}`,
          picture: icon
        },
        solution: name,
        explain: icon + ' ' + name + ' ' + zh
      });
    }
    // 结束一次拼写：hit=true 表示整词无错通过；errorIndex 为首次错位。
    function finishSpelling(profile, card, {hit, errorIndex}) {
      if (!profile.spelling) profile.spelling = {words: {}, repairs: [], turn: 0};
      const spelling = profile.spelling;
      const name = card.wordName;
      const state = spellingState(profile, name);
      const wasRepair = card.spellingRepair;
      if (!hit) {
        state.clean = 0;
        state.error = errorIndex >= 0 ? errorIndex : card.holes[0];
        if (!wasRepair) state.level = Math.max(0, card.count - 1 - (errorIndex >= 0 ? 0 : 1));
      } else if (wasRepair) {
        state.error = -1;
      } else if (card.count === name.length) {
        state.level = name.length;
      } else if (++state.clean === 2) {
        state.clean = 0;
        state.level += 1;
      } else {
        // 一次无错，保持空数继续积累连续无错次数。
      }
      spelling.turn += 1;
      spelling.repairs = spelling.repairs.filter(item => item.name !== name);
      if (state.error >= 0 && hit) {
        // 已订正：清空错位，不排修复。
        state.error = -1;
      } else if (state.error >= 0) {
        spelling.repairs.push({name, due: spelling.turn + 5});
      }
    }

    function base(task, card) {
      return {
        qid: null, skill: task.skill, level: task.level,
        purpose: task.purpose, reason: task.reason, trial: task.trial,
        ...card
      };
    }

    function draw(task, profile, deferShown=false) {
      let card;
      if (task.skill === 'math.add' || task.skill === 'math.sub') card = mathCard(task, profile);
      else if (task.skill === 'en.meaning') card = base(task, meaningEngine().draw(task,profile));
      else if (task.skill === 'en.spelling') card = spellingCard(task, profile);
      else if (task.skill.startsWith('en.qa.')) card = base(task,qa.draw(task,profile));
      else if (task.skill.startsWith('zh.')) card = base(task, literacy.draw(task,profile,deferShown));
      else throw new Error('未知能力 ' + task.skill);
      noteKey(task.skill, card.key);
      return card;
    }

    function createSchedule(settings, profile) {
      const {mode, englishFocus, topic} = settings;
      let units;
      if (mode === 'math') units = ['math'];
      else if (mode === 'chinese') units = ['zh.' + (topic || 'all')];
      else if (mode === 'mixed') units = ['math', 'en.meaning', 'en.spelling', 'zh.all'];
      else if (englishFocus === 'all') units = ['en.meaning', 'en.meaning', 'en.spelling', 'en.spelling', 'qa', 'qa'];
      else units = [englishFocus === 'qa' ? 'qa' : 'en.' + englishFocus];
      const id = units.join(',');
      if (!history.units.has(id)) history.units.set(id, {bag:[], last:null});
      const state = history.units.get(id);
      let mathNext = null;
      function next() {
        // 未完成的补救只锁定当前模式允许的能力，其他待办留到切回时。
        const locked = Object.keys(profile.skills).find(name => {
          const unit = name.startsWith('math.') ? 'math' : name.startsWith('en.qa.') ? 'qa' : name;
          const skill = profile.skills[name];
          return units.includes(unit) && skill.trial && skill.pending.some(entry =>
            (entry.kind === 'support' || entry.kind === 'verify') && !entry.active);
        });
        if (locked) return locked;
        if (!state.bag.length) {
          const bag = Bank.shuffle(units.slice(), rng);
          if (bag[0] === state.last) {
            const j = bag.findIndex(unit => unit !== state.last);
            if (j > 0) [bag[0], bag[j]] = [bag[j], bag[0]];
          }
          state.bag = bag;
        }
        const unit = state.bag.shift();
        state.last = unit;
        if (unit === 'qa') return qa.next(profile);
        if (unit === 'math') {
          if (mathNext === null) mathNext = rng() < 0.5 ? 'math.add' : 'math.sub';
          const skill = mathNext;
          mathNext = skill === 'math.add' ? 'math.sub' : 'math.add';
          return skill;
        }
        return unit;
      }
      return {next};
    }

    return {view:literacy.view, beginRun:literacy.beginRun, draw, recordFirst, finishSpelling, spellingState, avoidList, plan, noteReview, createSchedule};
  }

  return {create, createHistory, qaVisual:GuardQa.qaVisual};
})();
