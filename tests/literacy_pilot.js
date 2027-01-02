// 在一次性浏览器配置中固定学习目标与熟练度。两端仍通过真实按钮提交并写入进度。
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
      profile.chinese.levels[target.answer] = reverse ? 2 : 0;
      profile.chinese.turn = guardPictureState();
      const session = open({...options, engine: {...engine, plan(p, skill) {
        const task = engine.plan(p, skill);
        return {...task, level:target.stage, key:PracticeBank.chineseKey(target.topic,target.answer)};
      }}});
      const next = session.next;
      session.next = () => (card = next());
      return session;
    };
    for (const id of ['starGuard','eggGuard']) {
      const star = id === 'starGuard';
      if (!star) await openItem(findItem(id));
      const root = mounted.get(id).host.shadowRoot;
      const get = key => root.getElementById(key);
      for (const word of ['目','桥','刀','兔','乌鸦','积木','橡皮','牙刷']) {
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
          check(correct.length === 1 && buttons.length === (star && reverse ? 4 : 2),label+' 选项');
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
          check(plays.slice(before).some(url => url.endsWith('/'+path)),label+' 答后录音');

          const records = JSON.parse(localStorage.getItem(GuardProgress.snapshot)).records;
          const levels = star ? records.star : records.egg.chinese.levels;
          check(levels[target.id] === (reverse ? 2 : 1),label+' 独立答对存档');
          get('pause').click();
          get(star?'restart':'abortBtn').click();
        }
      }
    }
    GuardLiteracy.open = open;
    document.body.dataset.tests='passed';
  } catch (error) { document.body.textContent=error.stack; }
});
