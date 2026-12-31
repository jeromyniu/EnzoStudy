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

  function create({rng = Math.random} = {}) {
    const bags = new Map();   // 问答题袋
    const recent = new Map();  // 各能力最近 8 个键

    function avoidList(skill) { return recent.get(skill) || []; }
    function noteKey(skill, key) {
      const list = recent.get(skill) || [];
      list.push(key);
      while (list.length > 8) list.shift();
      recent.set(skill, list);
    }
    /* ---------- 口算 ---------- */
    // 先减小计算量，仍保留本档的位数和进退位要求。
    function easierMath(level, a, b) {
      const n = Math.abs(b);
      if (level === 1) return b > 0 ? Math.min(a, b) <= 2 : n <= 2 || a - n <= 2;
      if (level === 2) return b > 0 ? a < 10 && b < 10 && Math.max(a, b) >= 8 && Math.min(a, b) <= 4
        : a <= 13 && n <= 5;
      if (level === 3) return n <= 3;
      return n % 10 === 0;
    }
    function mathCard(task, profile) {
      let a, b;
      if (task.key && /^math\.(add|sub)\/(\d+)([+-])(\d+)$/.test(task.key)) {
        const m = task.key.match(/^math\.(add|sub)\/(\d+)([+-])(\d+)$/);
        a = Number(m[2]);
        b = (m[3] === '-' ? -1 : 1) * Number(m[4]);
      } else {
        const plus = task.skill === 'math.add';
        const level = Math.max(1, Math.min(4, task.level));
        const state = profile.skills?.[task.skill];
        let pool = Bank.mathPool(level, plus);
        if (state?.easyLeft || task.reason === 'verify') {
          const easy = pool.filter(([x,y]) => easierMath(level, x, y));
          const fresh = easy.filter(([x,y]) => !state?.wrong?.[Bank.mathKey(x,y)]);
          pool = fresh.length >= 2 ? fresh : easy;
        }
        const avoid = new Set(avoidList(task.skill));
        let candidates = pool.filter(([x, y]) => !avoid.has(Bank.mathKey(x, y)));
        if (!candidates.length) {
          const last = avoidList(task.skill).at(-1);
          candidates = pool.filter(([x,y]) => Bank.mathKey(x,y) !== last);
          if (!candidates.length) candidates = pool;
        }
        [a, b] = candidates[Math.floor(rng() * candidates.length)];
      }
      const answer = String(a + b);
      const key = Bank.mathKey(a, b);
      const text = Bank.mathText(a, b);
      return base(task, {
        kind: 'math', key, prompt: text, answer,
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
      const avoid = new Set(avoidList(skill));
      const pool = Bank.words.filter(word => !avoid.has('en.meaning/' + word[0]));
      const list = pool.length ? pool : Bank.words;
      return list[Math.floor(rng() * list.length)];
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
      const avoid = new Set(avoidList(task.skill));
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
        const fresh = available.filter(([name]) => !avoid.has('en.spelling/' + name));
        const list = fresh.length ? fresh : available.length ? available : Bank.spellingWords;
        word = list[Math.floor(rng() * list.length)];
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
      const rows = Bank.qaRowsFor(task.skill, task.level);
      const fallback = rows.length ? rows : Bank.qaRowsFor(task.skill, 0);
      let row = null;
      if (task.key && task.key.startsWith('en.qa/')) row = fallback.find(item => item[0] === task.key.slice('en.qa/'.length)) || null;
      if (!row) {
        if (fallback.length) {
          if (!bags.has('qa:' + task.skill + ':' + task.level) || !bags.get('qa:' + task.skill + ':' + task.level).length) {
            bags.set('qa:' + task.skill + ':' + task.level, Bank.shuffle(fallback.slice(), rng));
          }
          row = bags.get('qa:' + task.skill + ':' + task.level).pop();
        }
      }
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
      const level = task.level;
      const pool = Bank.chinesePoolFor(topic);
      let item = null;
      if (task.key && task.key.startsWith('zh/')) {
        const m = task.key.match(/^zh\/([^/]+)\/(.+)$/);
        if (m) item = pool.find(entry => entry.topic === m[1] && entry.answer === m[2]) || null;
      }
      if (!item) {
        const avoid = new Set(avoidList(skill));
        let candidates = pool.filter(entry => entry.stage === level && !avoid.has(Bank.chineseKey(entry.topic, entry.answer)));
        if (!candidates.length) {
          const previous = avoidList(skill).at(-1);
          candidates = pool.filter(entry => entry.stage === level && Bank.chineseKey(entry.topic, entry.answer) !== previous);
        }
        if (!candidates.length) candidates = pool.filter(entry => entry.stage === level);
        if (!candidates.length) candidates = pool;
        item = candidates[Math.floor(rng() * candidates.length)];
      }
      const {topic: itemTopic, answer, icon, stage} = item;
      const excluded = Bank.chineseConflicts.filter(pair => pair.includes(answer)).flat();
      const others = pool.filter(entry => entry.answer.length === answer.length && entry.answer !== answer && entry.icon !== icon && !excluded.includes(entry.answer));
      const preferred = others.filter(entry => entry.stage === stage);
      const poolOptions = preferred.length ? preferred : others;
      const distractor = poolOptions.length ? poolOptions[Math.floor(rng() * poolOptions.length)].answer : '？';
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
      return card;
    }

    return {draw, finishSpelling, spellingState, avoidList};
  }

  return {create, qaVisual};
})();
