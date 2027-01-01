// 每个题源每局创建一次。只提供题面、输入选项、反馈与判定，不读取游戏状态。
// symbols 为空使用数字键；judge 返回 pending / hit / retry。
const guardDecks = (() => {
  const {words, spellingWords} = PracticeBank;
  function question(prompt, answer, options = [], speech = '') {
    function describe(input) {
      const choice = options.find(item => item[1] === input);
      return choice ? choice[1] + ' ' + choice[2] : input;
    }
    return {
      solution: describe(answer), describe,
      prompt, speech, symbols: options.map(o => o[1]), labels: options.map(o => o[2]),
      hint: prompt + ' = ' + answer,
      conflicts(candidate) {
        return answer.startsWith(candidate) || candidate.startsWith(answer);
      },
      judge(value) {
        if (value === answer) return 'hit';
        return !options.length && answer.startsWith(value) ? 'pending' : 'retry';
      }
    };
  }
  // 每局重建两种运算的窗口，只导入共享错题，不导入另一款游戏的档位。
  function math({double = false, review = []} = {}) {
    const profile = {skills:{}};
    const recent = {'math.add':[], 'math.sub':[]};
    for (const prompt of review) {
      if (!/^\d{1,2} [−+] \d{1,2}$/.test(prompt)) continue;
      const [a,op,n] = prompt.split(' ');
      const b = op === '+' ? +n : -n;
      const state = AdaptivePractice.skillState(profile, b > 0 ? 'math.add' : 'math.sub');
      AdaptivePractice.recordWrong(state, GameMath.mathKey(+a,b));
      state.reviewSlot = 1;
    }

    function take(skill, live, reserved) {
      const allowed = value => !live?.conflicts(value) && !reserved?.conflicts(value);
      const history = recent[skill];
      const task = AdaptivePractice.plan(profile,skill,Math.random,{
        avoidKeys:history.slice(-1),
        canDraw: candidate => !candidate.key || !!GameMath.draw(candidate,profile,history,Math.random,allowed)
      });
      const data = GameMath.draw(task,profile,history,Math.random,allowed);
      // 例如另一艘的答案是 1，整档十几都不可选。保留挑战资格，等空位再出。
      if (!data) {
        AdaptivePractice.release(profile,skill,task);
        return null;
      }
      history.push(data.key);
      if (history.length > 8) history.shift();
      const item = question(data.text,data.answer);
      item.skill = skill;
      item.level = task.level;
      item.challenge = task.purpose === 'challenge';
      item.crossing = data.crossing;
      item.settle = independent => {
        AdaptivePractice.record(profile,skill,task,{type:'first',first:independent?'independent':'difficult',key:data.key});
        AdaptivePractice.record(profile,skill,task,{type:'end',end:independent?'independent':'corrected'});
      };
      return item;
    }
    let plus = exerciseRandomInt(0,1) === 1;
    function draw(live) {
      plus = !plus;
      if (!double) return [take(plus ? 'math.add' : 'math.sub',live)];
      // 先分配加法，避免减法答案 1 挡住整档进位加法。
      const add = take('math.add',live);
      const sub = take('math.sub',live,add);
      if (!add || !sub) return [add || sub];
      return plus ? [add,sub] : [sub,add];
    }
    // 数学专项只在空位出现时选下一题，确保使用刚结算的学习结果。
    if (double) draw.refill = (skill, live) => take(skill,live);
    return draw;
  }

  // 跨科混合只使用这两种英语题，英语综合随机抽取全部三种。
  const wordLessons = [
    {id:'meaning', name:'单词含义', create:guardMeaningDeck},
    {id:'spelling', name:'单词拼写', create:({win,review = [],spellingErrors}) => guardSpellingPractice(spellingWords,win,review,spellingErrors)}
  ];
  const englishLessons = [...wordLessons,
    {id:'qa',name:'问答',create:({review}) => guardQaDeck(words,review)}
  ];
  function english(settings = {}) {
    const lesson = englishLessons.find(item => item.id === settings.focus);
    if (lesson) return lesson.create({...settings,meaningScenario:'meaning'});
    const sources = englishLessons.map(item => item.create({...settings,meaningScenario:'english'}));
    // 每种题型各放两份再洗牌，允许连续两题同类，跨组避免三连。
    let order = [], previous;
    return () => {
      if (!order.length) {
        order = shuffleExerciseItems([...sources, ...sources]);
        if (order[0] === previous) {
          const next = order.findIndex(source => source !== previous);
          [order[0],order[next]] = [order[next],order[0]];
        }
      }
      previous = order.shift();
      return previous();
    };
  }
  function mixed(settings = {}) {
    // 每轮各题型各一波。专项中的主题和英语筛选不限制混合练习。
    const sources = [math(settings), ...wordLessons.map(item => item.create({...settings,meaningScenario:'mixed'})),
      guardChinesePractice({...settings, topic:'',scenario:'mixed'})];
    let order = [], previous;
    return live => {
      if (!order.length) {
        order = shuffleExerciseItems(sources.slice());
        if (order[order.length-1] === previous) order.unshift(order.pop());
      }
      previous = order.pop();
      return previous(live);
    };
  }
  const englishOptions = [{id:'all',name:'综合'}, ...englishLessons];
  return [
    {name: '数学', description: '从 10 以内开始，逐步挑战进退位和两位数', math: true, create: math},
    {name: '英语练习', description: '选择英语题型，答对击毁飞碟', englishOptions, create:english},
    {name:'语文', description:'看图选字词，熟悉后看字词选图', topics:Object.keys(guardChineseTopics), create:settings=>guardChinesePractice({...settings,scenario:'topic'})},
    {name:'混合', description:'数学、单词含义、单词拼写、看图识字词随机轮换', math:true, create:mixed}
  ];
})();
