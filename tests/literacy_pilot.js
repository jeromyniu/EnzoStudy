// 在一次性浏览器配置中固定学习目标为未掌握，单独控制待测目标的方向。两端仍通过真实按钮提交并写入进度。
window.addEventListener('load', async () => {
  const check = (ok, message) => { if (!ok) throw Error(message); };
  try {
    const plays = [];
    window.Audio = class extends window.Audio {
      play() {
        plays.push(this.src);
        return super.play();
      }
    };
    await openItem(findItem('starGuard'));
    const open = GuardLiteracy.open;
    let target, reverse, card;
    GuardLiteracy.open = options => {
      const {engine, profile} = options;
      profile.chinese.levels[target.answer] = 0;
      profile.chinese.turn.byId[target.id] = reverse ? 0 : 1;
      const session = open({...options, engine: {...engine, plan(p, skill) {
        const task = engine.plan(p, skill);
        return {...task, level:target.stage, key:PracticeBank.chineseKey(target.topic,target.answer)};
      }}});
      const next = session.next;
      session.next = () => (card = next());
      return session;
    };
    const contrasts = ['站坐','大小','开关','内外','多少','长短','进出','读写'];
    const targets = [
      ...contrasts.join(''),
      '目','桥','刀','兔','乌鸦','积木','橡皮','牙刷',
      '小桥','小鸟','花朵','鸭子','小鸡','报纸','花生','大脑',
      '孔雀','南瓜','排球','电视','手机','上衣','裤子','蜘蛛',
      '贝壳','冰棍','香皂','虫子','双手','鸭梨','树叶','马路',
      '人','一','二','三','四','五',
      '上','下','六','七','八','九',
      '十','桌','纸','鸦','莲','鸡',
      '蛙','心','旗','头','左','右',
      '尾','爪','桌子','尾巴','荷花','翅膀',
      '水果','萝卜','竹叶','荷叶','瓶子','石子',
    ];
    for (const id of ['starGuard','eggGuard']) {
      const star = id === 'starGuard';
      if (!star) await openItem(findItem(id));
      const root = mounted.get(id).host.shadowRoot;
      const get = key => root.getElementById(key);
      for (const word of targets) {
        target = guardZhByAnswer.get(word);
        for (reverse of [false,true]) {
          const label = id + ' ' + word + (reverse ? ' 选图' : ' 选字词');
          if (star) get('decks').children[2].click();
          else root.querySelector('[data-mode=chinese]').click();
          check(!get('topic'), label+' 无主题选择');
          get(star?'start':'startBtn').click();
          check(card.answer === word && card.reverse === reverse && !card.speech, label+' 方向');
          const buttons = [...root.querySelectorAll(star?'.op-key':'.egg-option')];
          const correct = buttons.filter(b => (b.getAttribute('aria-label')||b.textContent).trim()===word);
          check(correct.length === 1 && buttons.length === 2,label+' 选项');
          const pair = contrasts.find(group => word.length === 1 && group.includes(word));
          if (pair) {
            const labels = buttons.map(b => b.getAttribute('aria-label') || b.textContent);
            check([...pair].every(w => labels.includes(w)),label+' 对比项');
            if (reverse) check(buttons.every(b=>b.querySelector('svg')) &&
              buttons[0].innerHTML !== buttons[1].innerHTML,label+' 两张不同的图');
          }
          for (const group of ['一二三四五六七八九十','上下左右']) {
            if (word.length === 1 && group.includes(word)) {
              check(card.options.every(o=>group.includes(o.value)), label+' 数量或方位同类对比');
            }
          }
          const prompt = star ? get('space') : get('prompt');
          const art = reverse ? correct[0] : prompt;
          const svg = art.querySelector(star && !reverse ? '#characterPicture svg' : 'svg');
          if (target.illustrated) {
            check(svg && svg.querySelector('path') && svg.getBoundingClientRect().width>0,label+' 插图');
          } else check(art.textContent.includes(target.icon),label+' 图标');
          if (reverse) check(prompt.textContent.includes(word),label+' 题干');
          const before = plays.length;
          correct[0].click();
          const path = VoiceAssets.path({text:word, clip:word.length === 1 ? 'chineseExample' : undefined});
          check(plays.slice(before).filter(url => url.endsWith('/'+path)).length === 1,label+' 答对后朗读题干字词一次');

          const records = JSON.parse(localStorage.getItem(GuardProgress.snapshot)).records;
          const levels = star ? records.star : records.egg.chinese.levels;
          check(levels[target.id] === 1,label+' 独立答对存档');
          get('pause').click();
          get(star?'restart':'abortBtn').click();
        }
      }
    }
    GuardLiteracy.open = open;
    document.body.dataset.tests='passed';
  } catch (error) { document.body.textContent=error.stack; }
});
