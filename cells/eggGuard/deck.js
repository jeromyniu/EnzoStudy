// 恐龙蛋保卫战题卡：把调度任务转成可作答的题卡，负责袋、干扰项、提示与解法。无界面与战斗依赖。
const EggGuardDeck = (() => {
  'use strict';
  const Bank = PracticeBank;

  const COLOR_WORDS = {red: '🔴', blue: '🔵', green: '🟢'};

  function qaVisual([id, picture, count]) {
    if (picture.startsWith('@')) return {type: 'icons', icons: Array(count).fill(picture.slice(1))};
    if (id.startsWith('prep')) {
      if (!Object.hasOwn(guardPrepScenes, picture)) throw new Error('未知介词场景 ' + picture);
      return {type: 'scene', key: picture};
    }
    if (id.startsWith('pos')) return {type: 'position', where: picture};
    if (id.startsWith('col')) return {type: 'color', dots: [COLOR_WORDS[picture]]};
    // 第三列是整组的重复次数。顺序题和条件计数题保留组内顺序与重复项。
    const group = picture.split(' ').map(name => {
      const icon = Bank.wordMap.get(name)?.[1];
      if (!icon) throw new Error(id + ' 缺少题图 ' + name);
      return icon;
    });
    return {type: 'icons', icons: Array.from({length: count}, () => group).flat()};
  }

  // 只在本页跨局复用，不把抽题顺序写进学习存档。
  function createHistory() {
    return {rounds: new Map(), recent: new Map(), reviewCounts: new WeakMap(), units: new Map()};
  }

  function create({rng = Math.random, history = createHistory()} = {}) {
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
    function plan(profile, skill) {
      // 小池先看完本轮，再复习近期错题。
      const level = AdaptivePractice.skillState(profile, skill).level;
      const pool = AdaptivePractice.smallPool(skill, level);
      const avoidKeys = avoidList(skill).slice(-Math.max(1, (pool?.length || 0) - 1));
      if (skill.startsWith('en.qa.')) avoidKeys.push(...avoidList('qa').slice(-1));
      return AdaptivePractice.plan(profile, skill, rng, {avoidKeys, reviewCounts});
    }
    function noteReview(profile, task, key) {
      if (task.reason !== 'review') return;
      const rank = profile.skills[task.skill]?.wrong[key];
      if (rank) reviewCounts.set(rank, (reviewCounts.get(rank) || 0) + 1);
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

    /* ---------- 单词含义 ---------- */
    // 图标、释义不同仍可能指向同一对象或近义词，不能互作干扰。
    const ambiguous = [
      'dog pup', 'rabbit bunny', 'horse pony', 'cow bull', 'sheep ram lamb',
      'hen chick chicken', 'bird crow dove owl eagle parrot hen chick chicken duck goose penguin swan flamingo peacock',
      'melon watermelon', 'bread toast', 'cup mug', 'pan pot', 'hat cap',
      'shoe shoes', 'sock socks', 'jeans pants', 'diamond gem', 'house home hut',
      'sea ocean', 'hill mountain', 'earth world', 'wood log', 'flower rose tulip',
      'sun sunny', 'rain rainy storm', 'snow snowy', 'wind windy', 'fog foggy',
      'clock watch timer alarm time', 'boat ship canoe', 'car van jeep', 'foot feet'
    ].map(group => new Set(group.split(' ')));
    function pickMeaningDistractors(word, level) {
      const category = Bank.categoryOf(word[0]);
      const chosen = [word];
      const take = (list, limit) => {
        for (const other of list) {
          if (chosen.length >= limit) break;
          if (chosen.some(([name, pic, meaning]) => name === other[0] || pic === other[1] ||
            meaning === other[2] || ambiguous.some(group => group.has(name) && group.has(other[0])))) continue;
          chosen.push(other);
        }
      };
      if (level >= 1) take(Bank.shuffle(Bank.byCategory.get(category).slice(), rng), 2);
      take(Bank.shuffle(Bank.words.filter(row => Bank.categoryOf(row[0]) !== category), rng), 4);
      return chosen.slice(1);
    }
    function meaningCard(task) {
      const word = task.key && Bank.wordMap.get(task.key.replace(/^en\.meaning\//, ''));
      const chosenWord = word || pickMeaningWord(task.skill);
      const [name, icon, zh] = chosenWord;
      const key = 'en.meaning/' + name;
      const distractors = pickMeaningDistractors(chosenWord, task.level);
      const options = Bank.shuffle([chosenWord, ...distractors].map(item => ({
        value: item[0], label: item[2], picture: item[1]
      })), rng);
      return base(task, {
        kind: 'meaning', key,
        prompt: name, speech: {text: name, lang: 'en-US', rate: 0.9},
        instruction: '选出单词的意思',
        options, answer: name,
        hint: {text: `${icon} 的首字母是 ${name[0].toUpperCase()}`, picture: icon},
        solution: name + ' ' + icon + ' ' + zh,
        explain: name + ' 是「' + zh + '」'
      });
    }
    function pickMeaningWord(skill) {
      return pickRound(skill, Bank.words, row => 'en.meaning/' + row[0], skill);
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
        word = Bank.wordMap.get(name);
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

    /* ---------- 英语问答 ---------- */
    function qaCard(task) {
      const extra = task.reason === 'review' && task.level === 1 && GuardReviewStore.reviewOnly(task.key);
      const rows = extra ? Bank.qaRows.filter(row => Bank.qaKey(row[0]) === task.key)
        : Bank.qaRowsFor(task.skill, task.level);
      const fallback = rows.length ? rows : Bank.qaRowsFor(task.skill, 0);
      let row = null;
      if (task.key && task.key.startsWith('en.qa/')) row = fallback.find(item => item[0] === task.key.slice('en.qa/'.length)) || null;
      // pos 与 prep 的进阶题共用 advOrder，按实际题池共用一轮。
      const poolId = 'qa:' + fallback[0][0];
      if (!row) row = pickRound(poolId, fallback, item => Bank.qaKey(item[0]), poolId);
      noteKey(poolId, Bank.qaKey(row[0]));
      const correct = row[4];
      const wrong = row[5];
      const noun = row[0].startsWith('noun');
      const form = row[0].startsWith('form') || row[0].startsWith('same');
      const agreement = form && row[3].endsWith('Is or are?');
      // 选项只给英文短答文本：不附带色块、题图或动物图标，避免直接照抄题干图景。
      const options = Bank.shuffle([correct, wrong], rng).map(value => ({value, label: value}));
      return base(task, {
        kind: 'qa', key: Bank.qaKey(row[0]),
        prompt: row[3], speech: {text: row[3], lang: 'en-US', rate: 0.85},
        visual: qaVisual(row), options, answer: correct,
        instruction: agreement ? '选 is 或 are' : form ? '听问题，选词形' : noun ? '看数量，选词形' : '听问题，选答案',
        hint: {
          text: form ? formHint(row) : noun ? nounHint(row) : `再听一遍问题，注意关键词「${keyWord(row[3])}」`,
          speech: row[3], lang: 'en-US', highlight: true, picture: '🔎'
        },
        solution: row[6],
        explain: row[6] + ' 答案：' + correct
      });
    }
    function formHint([id,,, question, answer]) {
      if (id.startsWith('same')) {
        if (answer === 'yuan') return '人民币的单位，数量变了，写法不变';
        if (question.startsWith('People')) return '表示这些国家的人，词尾不用加 s';
        return '名词写法不变，看开头是 one 还是 two';
      }
      if (question.startsWith('This pair of')) return '看 this pair，说的是一对或一件';
      if (question.endsWith('Is or are?')) return '这里的名词按复数用';
      if (answer === 'pence') return '问的是总金额，想想便士的复数';
      return '现在有两个，想想这个词特殊的复数形式';
    }
    function nounHint([, word, count,, answer]) {
      if (count === 1) return '只有一个，选单数形式';
      if (word === answer) return '这种动物有好几只，名字也不变';
      if (answer === word + 's') return '有好几个，给单词加 s';
      if (answer === word + 'es') return '有好几个，给单词加 es';
      if (answer.endsWith('ies')) return '把末尾的 y 换成 ies';
      if (answer.endsWith('ves')) return '把末尾的 f 或 fe 换成 ves';
      return '这个词的复数要换掉中间的字母';
    }
    function keyWord(question) {
      const stop = new Set(['what', 'is', 'it', 'the', 'a', 'an', 'do', 'you', 'see', 'are', 'there', 'who', 'which', 'does', 'can', 'have', 'has', 'how', 'many', 'in', 'on', 'at', 'of', 'to', 'be', 'no', 'not', 'with', 'and', 'or', 'this', 'that', 'these', 'those', 'for']);
      const word = question.replace(/[?!.]/g, '').toLowerCase().split(/\s+/).find(item => !stop.has(item));
      return word || question.split(' ')[0];
    }

    /* ---------- 看图识字词 ---------- */
    function zhCard(task) {
      const skill = task.skill;
      const topic = skill === 'zh.all' ? '' : skill.replace(/^zh\./, '');
      const pool = Bank.chinesePoolFor(topic);
      // 兼容旧存档中超出本主题范围的档位，不跨档随机出题。
      const level = pool.some(entry => entry.stage === task.level) ? task.level : AdaptivePractice.initialLevel(skill);
      let item = null;
      if (task.key && task.key.startsWith('zh/')) {
        const m = task.key.match(/^zh\/([^/]+)\/(.+)$/);
        if (m) item = pool.find(entry => entry.topic === m[1] && entry.answer === m[2]) || null;
      }
      if (!item) {
        const candidates = pool.filter(entry => entry.stage === level);
        item = pickRound(skill + ':' + level, candidates, entry => Bank.chineseKey(entry.topic, entry.answer), skill);
      }
      const {topic: itemTopic, answer, icon, stage} = item;
      const excluded = Bank.chineseConflicts.filter(pair => pair.includes(answer)).flat();
      const others = pool.filter(entry => entry.answer.length === answer.length && entry.answer !== answer && entry.icon !== icon && !excluded.includes(entry.answer));
      const preferred = others.filter(entry => entry.stage === stage);
      // 两字档也可用本主题其他单字作干扰，正确答案始终按指定档位抽取。
      let poolOptions = preferred.length > 1 ? preferred : others;
      // 同一对字换左右位置仍算重复。先避开最近三对，再轮换干扰项。
      const pairKey = other => [answer, other].sort().join('/');
      if (topic) {
        for (const pair of avoidList(skill + ':pairs').slice(-3).reverse()) {
          if (poolOptions.length === 1) break;
          poolOptions = poolOptions.filter(entry => pairKey(entry.answer) !== pair);
        }
        const recentChoices = avoidList(skill + ':distractors').slice(-3);
        const fresh = poolOptions.filter(entry => !recentChoices.includes(entry.answer));
        if (fresh.length) poolOptions = fresh;
      }
      const distractor = Bank.pick(poolOptions, rng)?.answer || '？';
      if (topic) {
        noteKey(skill + ':pairs', pairKey(distractor));
        noteKey(skill + ':distractors', distractor);
      }
      const options = Bank.shuffle([answer, distractor], rng).map(value => ({value, label: value}));
      const single = answer.length === 1;
      return base(task, {
        kind: 'chinese', key: Bank.chineseKey(itemTopic, answer),
        prompt: {icon, instruction: single ? '看图选字' : '看图选词'},
        // 看图题不先读答案，题面静音；提示按钮再播放已有字词录音。
        speech: null,
        instruction: single ? '看图选字' : '看图选词',
        options, answer,
        hint: {text: `这个${single ? '字' : '词'}读作「${answer}」，看看图上有什么`, speech: answer, lang: 'zh-CN', picture: icon},
        solution: icon + ' ' + answer,
        explain: icon + ' 是「' + answer + '」'
      });
    }

    function base(task, card) {
      return {
        qid: null, skill: task.skill, level: task.level,
        purpose: task.purpose, reason: task.reason, trial: task.trial,
        ...card
      };
    }

    function draw(task, profile) {
      let card;
      if (task.skill === 'math.add' || task.skill === 'math.sub') card = mathCard(task, profile);
      else if (task.skill === 'en.meaning') card = meaningCard(task);
      else if (task.skill === 'en.spelling') card = spellingCard(task, profile);
      else if (task.skill.startsWith('en.qa.')) card = qaCard(task);
      else if (task.skill.startsWith('zh.')) card = zhCard(task);
      else throw new Error('未知能力 ' + task.skill);
      noteKey(task.skill, card.key);
      if (card.kind === 'qa') noteKey('qa', card.key);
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
        if (unit === 'qa') {
          const group = pickRound('qaGroups', Bank.qaSkills, name => name, 'qaGroups');
          noteKey('qaGroups', group);
          return 'en.qa.' + group;
        }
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

    return {draw, finishSpelling, spellingState, avoidList, plan, noteReview, createSchedule};
  }

  return {create, createHistory, qaVisual};
})();
