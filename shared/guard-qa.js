// 两款保卫战复用问答调度与题卡。轮换按游戏存入 profile，复习次数随本游戏的错题等级保存。
const GuardQa = (() => {
  'use strict';
  const Bank = PracticeBank, A = AdaptivePractice;
  const pools = new Map(), lookup = new Map();
  for (const group of Bank.qaSkills) for (const level of [0,1]) {
    const skill = 'en.qa.' + group;
    const rows = Bank.qaRowsFor(skill,level);
    if (!rows.length) continue;
    // 位置与介词的进阶题完全相同，共享一轮。
    const id = level===0 ? group : GuardQaGroups[group].slice().sort().join('+');
    pools.set(id,rows.map(row=>Bank.qaKey(row[0])));
    lookup.set(skill+'/'+level,id);
  }
  const byKey = new Map(Bank.qaRows.map(row=>[Bank.qaKey(row[0]),row]));
  pools.set('groups',Bank.qaSkills);
  function restore(raw) {
    const result = {};
    for (const [id,keys] of pools) {
      const entry = raw?.[id];
      if (!entry) continue;
      const clean = list => Array.isArray(list) ? list.filter(k=>keys.includes(k)) : [];
      result[id] = {used:[...new Set(clean(entry.used))], recent:clean(entry.recent).slice(-8),
        completed:entry.completed===true, regular:[1,2].includes(entry.regular)?entry.regular:0};
    }
    return result;
  }
  function bucket(profile,id) {
    const rotation = profile.qaRotation ||= {};
    return rotation[id] ||= {used:[],recent:[],completed:false};
  }
  function cooldown(profile,id) {
    const gap = Math.min(8,Math.max(1,pools.get(id).length-2));
    return bucket(profile,id).recent.slice(-gap);
  }
  function take(profile,id,rng,target) {
    const pool = pools.get(id);
    const state = bucket(profile,id);
    if (state.used.length===pool.length) state.used=[];
    const fresh = pool.filter(k=>!state.used.includes(k));
    const recent = cooldown(profile,id);
    const spaced = fresh.filter(k=>!recent.includes(k));
    const key = target || Bank.pick(spaced.length ? spaced : fresh,rng);
    if (!pool.includes(key)) throw Error('问答目标不在当前题池 '+id+' '+key);
    if (!state.used.includes(key)) state.used.push(key);
    if (state.used.length===pool.length) state.completed=true;
    state.recent = [...state.recent,key].slice(-8);
    return key;
  }
  function create(rng=Math.random) {
    const reviewCounts = {get:rank=>rank.reviews || 0};
    const started = new Set();
    function next(profile) {
      for (const [name,state] of Object.entries(profile.skills)) {
        if (lookup.has(name+'/0') && state.trial && state.pending.some(e=>
          !e.active && (e.kind==='support'||e.kind==='verify'))) return name;
      }
      return 'en.qa.'+take(profile,'groups',rng);
    }
    function plan(profile,skill) {
      const state = A.skillState(profile,skill);
      if (!started.has(skill) && Object.keys(state.wrong).length) state.reviewSlot=1;
      started.add(skill);
      const basic = lookup.get(skill+'/0'), advanced = lookup.get(skill+'/1');
      const avoidKeys = cooldown(profile,basic);
      if (advanced) avoidKeys.push(...cooldown(profile,advanced));
      const task = A.plan(profile,skill,rng,{avoidKeys,reviewCounts,canDraw(candidate) {
        const id = lookup.get(skill+'/'+candidate.level);
        return !!id && (!candidate.key || (!avoidKeys.includes(candidate.key) && pools.get(id).includes(candidate.key)));
      }});
      // 大池可能在首轮看完前升档。每两道进阶常规穿插一道未见基础题，不占升级窗口。
      if (task.purpose==='regular' && state.level===1 && !bucket(profile,basic).completed &&
          bucket(profile,basic).regular===2) {
        // 沿用常规占位，不消费待办或复习位，跨档时不能携带进阶题号。
        return {skill,entryId:'regular',purpose:'support',level:0,reason:'recap'};
      }
      return task;
    }
    function draw(task,profile) {
      const id = lookup.get(task.skill+'/'+task.level);
      if (!id) throw Error('未配置问答题池 '+task.skill+' '+task.level);
      const key = take(profile,id,rng,task.key);
      const basic = bucket(profile,lookup.get(task.skill+'/0'));
      if (task.level===0 && (task.purpose==='regular' || task.reason==='recap')) basic.regular=0;
      else if (task.level===1 && task.purpose==='regular') basic.regular=Math.min(2,(basic.regular || 0)+1);
      return cardFor(byKey.get(key),rng);
    }
    function recordFirst(profile,task,card,first) {
      if (task.first || task.end) return;
      const rank=profile.skills[task.skill].wrong[card.key];
      if (task.reason==='review' && rank) rank.reviews=reviewCounts.get(rank)+1;
      A.record(profile,task.skill,task,{type:'first',first,key:card.key});
    }
    return {next,plan,draw,recordFirst};
  }
  const COLOR_WORDS = {red: '🔴', blue: '🔵', green: '🟢'};

  function qaVisual([id, picture, count]) {
    if (picture.startsWith('@')) return {type: 'icons', icons: Array(count).fill(picture.slice(1))};
    if (id.startsWith('prep')) {
      if (!Object.hasOwn(guardPrepScenes, picture)) throw new Error('未知介词场景 ' + picture);
      return {type: 'scene', key: picture};
    }
    if (id.startsWith('pos')) return {type: 'position', where: picture};
    if (id.startsWith('col')) return {type: 'color', color:picture, dots: [COLOR_WORDS[picture]]};
    // 第三列是整组的重复次数。顺序题和条件计数题保留组内顺序与重复项。
    const group = picture.split(' ').map(name => {
      const icon = Bank.wordMap.get(name)?.[1];
      if (!icon) throw new Error(id + ' 缺少题图 ' + name);
      return icon;
    });
    return {type: 'icons', icons: Array.from({length: count}, () => group).flat()};
  }

  function cardFor(row,rng=Math.random) {
    const correct = row[4];
    const wrong = row[5];
    const noun = row[0].startsWith('noun');
    const form = row[0].startsWith('form') || row[0].startsWith('same');
    const agreement = form && row[3].endsWith('Is or are?');
    // 选项只给英文短答文本：不附带色块、题图或动物图标，避免直接照抄题干图景。
    const options = Bank.shuffle([correct, wrong], rng).map(value => ({value, label: value}));
    return {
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
    };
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

  return {create,restore,qaVisual,cardFor};
})();
