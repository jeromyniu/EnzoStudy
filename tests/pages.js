async function testPages() {
  function check(condition, name) {
    if (!condition) throw new Error(name);
  }

  // 单独调整外壳视口，不重启业务脚本或改变主页面的目录状态。
  {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;visibility:hidden;border:0';
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    frame.srcdoc = '<!doctype html><link rel="stylesheet" href="shared/app.css"><style>.app{transition:none}</style>';
    document.body.append(frame);
    try {
      await loaded;
      const shell = document.querySelector('.app').cloneNode(true);
      frame.contentDocument.body.append(shell);
      const sidebar = shell.querySelector('.sidebar');
      const stage = shell.querySelector('.stage');
      for (const [w, h] of [[1180,820], [821,481], [820,900], [1000,480], [844,390]]) {
        frame.width = w;
        frame.height = h;
        for (const collapsed of [false, true]) {
          shell.classList.toggle('collapsed', collapsed);
          const side = sidebar.getBoundingClientRect();
          const rect = stage.getBoundingClientRect();
          const label = w + '×' + h + (collapsed ? ' 收起' : ' 展开');
          if (w > 820 && h > 480) {
            const width = collapsed ? 64 : 280;
            check(side.left === 0 && side.width === width && rect.left === width &&
              rect.width === w - width && rect.top === 0 && rect.height === h, '双栏贴边 ' + label);
          } else {
            check(side.top === 16 && side.left === 16 && side.width === w - 32 &&
              rect.left === 16 && rect.top === side.bottom + 16, '窄屏上方目录和间距 ' + label);
          }
        }
      }
    } finally {
      frame.remove();
    }
  }

  {
    const states = [], jobs = [];
    let timeout;
    const clock = {
      setTimeout(fn) { timeout = fn; return fn; },
      clearTimeout(fn) { if (timeout === fn) timeout = null; }
    };
    const player = createSpeechPlayer(clock, {
      engine(request, events) {
        jobs.push({request, events});
        if (request.text === 'fail') return Promise.reject(new Error('offline'));
      },
      onState:state => states.push(state)
    });
    player.play({text:'apple', lang:'en-US', rate:.86});
    const first = jobs[0];
    check(first.request.rate === .86 && first.request.lang === 'en-US', '朗读引擎接收语种和语速');
    first.events.started();
    const stale = timeout;
    player.play({text:'山'});
    const second = jobs[1];
    check(first.events.signal.aborted && second.request.lang === 'zh-CN', '新朗读取消旧任务');
    stale();
    first.events.done();
    first.events.fail();
    second.events.started();
    second.events.done();
    second.events.done();
    check(!timeout && states.join() === 'loading,playing,idle,loading,playing,done', '旧超时和重复完成不能影响当前语音');
    player.play({text:'超时'});
    timeout();
    check(jobs[2].events.signal.aborted && states.at(-1) === 'error', '引擎未启动时解除等待');
    player.play({text:'fail'});
    await Promise.resolve();
    check(!timeout && states.at(-1) === 'error', '异步引擎失败不阻塞');
    player.play({text:'暂停'});
    player.stop();
    jobs[4].events.started();
    check(!timeout && states.at(-1) === 'idle', '暂停后忽略迟到的开始通知');

    let line, cancelled = 0, stopped = 0, when;
    const env = {...clock, SpeechSynthesisUtterance:class { constructor(text) { this.text = text; } },
      speechSynthesis:{
        getVoices:() => [{lang:'en-US',name:'Samantha'}, {lang:'zh-CN',localService:true}],
        speak(value) { line = value; line.onstart(); },
        cancel() { cancelled++; }
      }};
    const speaker = createSpeechPlayer(env, {engine:createSpeechFallbackEngine(env), onState:state => states.push(state)});
    speaker.play({text:'月亮'});
    check(line.voice.lang === 'zh-CN' && line.text === '月亮', '中文朗读选用普通话');
    line.onend();
    speaker.play({text:'moon',lang:'en-US',rate:.86});
    check(line.voice.name === 'Samantha' && line.rate === .86, '英文朗读保留英语音色');
    line.onend();
    env.speechSynthesis.getVoices = () => [
      {lang:'en-US',name:'Whisper',localService:true,default:true},
      {lang:'en-US',name:'Samantha',localService:true},
      {lang:'en_US',name:'Ava (Enhanced)',localService:true}
    ];
    speaker.play({text:'fish',lang:'en-US',rate:.86});
    check(line.voice.name === 'Ava (Enhanced)' && line.rate === .86, '英文优先增强音色并保留原语速');
    timeout();
    check(cancelled === 1 && states.at(-1) === 'error', '播放中超时停止引擎');
    const voice = {playbackRate:{}, connect(){}, disconnect(){}, start(time){ when = time; }, stop(){ stopped++; }};
    const clip = {context:{createBufferSource:() => voice}, buffer:{}, time:3.2};
    speaker.play({text:'1',clip});
    check(voice.buffer === clip.buffer && when === clip.time, '预录语音保留指定播放时间');
    speaker.stop();
    check(stopped === 1 && cancelled === 1 && !timeout, '取消录音不影响系统朗读');
    createSpeechPlayer(clock,{onState:state => states.push(state)}).play({text:'山'});
    check(states.at(-1) === 'unsupported' && !timeout, '缺少语音服务正常降级');
  }

  {
    const area = document.createElement('div');
    area.innerHTML = '<button>A</button><button><span data-tap-cue-part>B</span></button>';
    const [a, b] = area.children;
    const cue = createTapCue(area);
    const active = () => area.querySelector('[data-tap-cue]');
    cue.update(a);
    check(!active(), '多个可选项不提示答案');
    b.disabled = true;
    cue.update(a);
    check(active() === a, '唯一目标整格弹跳');
    a.hidden = true;
    b.disabled = false;
    cue.update(b);
    check(active() === b.firstChild && !a.hasAttribute('data-tap-cue'), '切换提示并只让指定子元素弹跳');
    b.click();
    check(!active(), '点击整个按钮停止局部动画');
    cue.update(a);
    check(!active(), '唯一可用项与待点击目标不符时不提示');
    cue.update(b);
    cue.clear();
    check(!active(), '退出题面时清理提示');
  }

  async function visit(id) {
    await openItem(findItem(id) || getCellItem(id));
    check(currentId === id && pageError.hidden, '打开 ' + id);
    check(document.querySelectorAll('.page-host:not([hidden])').length === 1, '唯一活动页卡');
    const host = document.querySelector('[data-page="' + id + '"]');
    const section = document.documentElement.dataset.section;
    const style = getComputedStyle(host);
    if (section === 'lectures' || section === 'practice') {
      const token = name => style.getPropertyValue(name).trim();
      const paper = token('--paper-base');
      const white = token('--paper-white');
      check(paper && white && paper !== white && token('--page-background') === paper &&
        style.backgroundColor === getComputedStyle(host.parentElement).backgroundColor, '暖纸页底 ' + id);
      check(['--surface-card', '--surface-panel', '--key-fill', '--action-secondary-fill']
        .every(name => token(name) === white), '暖白表面使用统一色值 ' + id);
    } else if (section === 'games') {
      check(!style.getPropertyValue('--paper-white') && !style.getPropertyValue('--keypad-border') && !style.getPropertyValue('--lecture-primary-fill'),
        '游戏不继承暖纸键盘与讲台按钮 ' + id);
    }
    check(getComputedStyle(document.querySelector('.sidebar')).backgroundColor === 'rgb(255, 255, 255)',
      '目录底色独立 ' + id);
    return host.shadowRoot;
  }

  function checkExerciseFeedback(root, showScore = false) {
    const score = root.getElementById('score');
    check(showScore ? score.offsetHeight > 1 : score.offsetHeight === 1, '仅综合练习显示总分');
    check(getComputedStyle(score, '::after').content === 'none', '提交后无边框图例');
    check(!root.querySelector('.keypad-title:not([hidden]), .keypad-foot'), '键盘无重复操作说明');
    if (!showScore) {
      const answer = root.querySelector('.ans-input:is(.correct, .wrong)');
      check(getComputedStyle(answer).borderStyle === 'solid', '仅使用颜色标记答案');
    }
  }

  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const key = key => window.dispatchEvent(new KeyboardEvent('keydown', {key}));
  function checkDigitPad(page) {
    const keys = [...page.querySelectorAll('.digit-key')];
    check(keys.map(k => k.textContent).join('') === '1234567890', '数字区按统一顺序排列');
    const rows = new Map();
    for (const key of keys) {
      const rect = key.getBoundingClientRect();
      const style = getComputedStyle(key);
      check(rect.height >= 44 && style.borderRadius === '12px' && style.fontVariantNumeric === 'tabular-nums',
        '数字键高度、圆角与等宽数字');
      rows.set(rect.top, (rows.get(rect.top) || '') + key.textContent);
    }
    check(['123/456/789/0', '12345/67890'].includes([...rows.values()].join('/')), '数字键三列或五列');
  }
  function digitButton(page, digit) {
    return page.querySelector(`.keypad-grid .key[aria-label="输入 ${digit}"]`);
  }
  function enterDigits(page, value) {
    const keys = [...page.querySelectorAll('.keypad-grid .key:not(.key-clear)')];
    check(keys.map(k => k.textContent).join(',') === '1,2,3,4,5,6,7,8,9,0', '数字键按 1 到 9、0 排列');
    for (const digit of String(value)) digitButton(page, digit).click();
  }
  // 两端独立挂载，不依赖真实页卡或另一端的 DOM。
  {
    const a = createExerciseInputChannel();
    const b = createExerciseInputChannel();
    const actions = [];
    const pad = document.createElement('div');
    a.target.onAction(action => actions.push(action));
    a.target.publish({symbols: ['+', '−']});
    mountExerciseKeypad(pad, {source: a.source});
    pad.querySelector('.op-key').click();
    pad.querySelector('.key-clear').click();
    check(actions[0].type === 'symbol' && actions[0].value === '+' && actions[1].type === 'backspace',
      '键盘独立接收初始状态并发送动作');
    const form = document.createElement('div');
    form.innerHTML = '<div data-exercise-question><input class="ans-input"><input class="ans-input"></div>';
    const [first, second] = form.children[0].children;
    let state;
    b.source.onState(value => { state = value; });
    const answers = mountExerciseAnswers(form, {
      target: b.target, maxNumber: () => 12,
      onWrite(input, value) { input.value = value; }
    });
    answers.select(first);
    b.source.send({type: 'digit', value: '1'});
    check(state.maxDigit === 2 && state.canConfirm && first.value === '1', '数据框独立发布可追加范围');
    b.source.send({type: 'digit', value: '3'});
    b.source.send({type: 'digit', value: '12'});
    b.source.send({type: 'symbol', value: '+'});
    check(first.value === '1' && answers.active === first, '协议拒绝非法动作');
    b.source.send({type: 'confirm'});
    check(answers.active === second && !state.canConfirm && actions.length === 2 &&
      !pad.querySelector('.keypad-grid'), '跨页动作和状态互不影响');
  }

  const add = await visit('addsub');
  checkDigitPad(add);
  for (let round = 0; round < 100; round++) {
    const batch = cellContent.addsub.questions();
    const facts = new Set();
    let basic = 0, plus = 0, missing = 0;
    for (const question of batch) {
      const [left, op, right, , result] = question.map(value => value.answer ?? value);
      const a = op === '+' ? left : result;
      const sum = op === '+' ? result : left;
      check(a > 0 && a <= 9 && right > 0 && right <= 9 && a + right === sum, '加减法算式有效且无零');
      facts.add([Math.min(a, right), Math.max(a, right)].join(','));
      if (sum <= 10) basic++;
      if (op === '+') plus++;
      if (question[0].answer !== undefined) missing++;
    }
    check(batch.length === 15 && facts.size === 15 && basic === 3, '同组加减关系不重复，10 以内占两成');
    check([7, 8].includes(plus) && [7, 8].includes(missing), '加减法与填空位置均衡');
  }
  {
    const [lecture, practice, games] = nav.querySelectorAll('.group-title');
    const listFor = title => document.getElementById(title.getAttribute('aria-controls'));
    const active = nav.querySelector('.active');
    const menuItems = [...nav.querySelectorAll('.item')];
    check(menuItems.every(btn => btn.querySelector('.ico svg[aria-hidden="true"]') &&
      btn.getAttribute('aria-label') === btn.querySelector('b').textContent), '目录图标和收起后的名称');
    check([...nav.querySelectorAll('.group-title')].every(title =>
      Number(title.querySelector('.group-count').textContent) === listFor(title).childElementCount),
      '栏目数量只统计可见入口');
    check(navIcons.item('unknown', '☆').textContent === '☆', '新页卡未注册图标时回退到配置文本');
    lecture.click();
    games.click();
    check(!listFor(lecture).offsetHeight && !listFor(games).offsetHeight && listFor(practice).offsetHeight &&
      nav.querySelector('.active') === active, '独立收起目录分组保留当前页');
    renderNav();
    const titles = nav.querySelectorAll('.group-title');
    check(titles[0].getAttribute('aria-expanded') === 'false' && !listFor(titles[2]).offsetHeight, '重绘目录保留折叠');
    titles[0].click();
    titles[2].click();
    check(listFor(titles[0]).offsetHeight && listFor(titles[2]).offsetHeight, '重新展开目录分组');
  }
  check(!document.querySelector('script[src$="audio/digits/zh-CN.js"]'), '首屏不加载音频');
  const first = add.querySelector('.ans-input');
  check(getComputedStyle(document.body).userSelect === 'none' &&
    getComputedStyle(add.host).userSelect === 'none' &&
    getComputedStyle(first).userSelect === 'none', '全局禁用长按选字并继承到页卡');
  const contextMenu = new MouseEvent('contextmenu', {bubbles: true, cancelable: true, composed: true});
  first.dispatchEvent(contextMenu);
  check(contextMenu.defaultPrevented, '禁用长按与右键菜单');
  for (const item of add.querySelectorAll('.calc-item')) {
    const [left, operator, right, , result] = item.children;
    const change = (operator.textContent === '+' ? 1 : -1) * Number(right.textContent);
    const answer = left.matches('input') ? Number(result.textContent) - change : Number(left.textContent) + change;
    item.querySelector('input').click();
    enterDigits(add, answer);
  }
  add.querySelector('[data-submit]').click();
  check(add.getElementById('score').textContent.endsWith('15 / 15'), '加减法计分');
  checkExerciseFeedback(add);
  first.click();
  add.querySelector('.key-clear').click();
  check(!add.getElementById('score').textContent, '清空答案后撤销分数');

  cells.digitTest = pageTypes.exercise({title: '逐位输入'}, {
    questions: [[7, '+', 8, '=', {answer: 15}], [13, '−', 6, '=', {answer: 7}], [5, '−', 5, '=', {answer: 0}]]
  });
  addItem('练习', {id: 'digitTest', title: '逐位输入'});
  const digitPage = await visit('digitTest');
  const [fifteen, seven, zero] = digitPage.querySelectorAll('.ans-input');
  fifteen.focus();
  enterDigits(digitPage, 1);
  check(fifteen.matches('.selected[data-partial]') && fifteen.value === '1', '十位不跳格');
  digitPage.querySelector('[data-submit]').click();
  check(!fifteen.matches('.wrong'), '半填算漏答');
  key('4');
  check(seven.matches('.selected:focus'), '答错也跳格，实体键盘焦点跟随');
  key('Backspace');
  check(fifteen.matches('.selected') && fifteen.value === '1', '跨格退格只删除个位');
  enterDigits(digitPage, 47);
  key('0');
  digitPage.querySelector('[data-submit]').click();
  check(fifteen.matches('.wrong') && seven.matches('.correct') && zero.matches('.correct'), '错答和零分别判定');
  fifteen.click();
  key('1');
  check(fifteen.value === '1' && !fifteen.matches('.wrong'), '重填覆盖并撤销判分');
  key('5');
  digitPage.querySelector('[data-submit]').click();
  check(digitPage.getElementById('score').textContent.endsWith('3 / 3'), '逐位输入改答满分');

  digitPage.querySelector('[data-new-batch]').click();
  enterDigits(digitPage, 15);
  const fresh = digitPage.querySelectorAll('.ans-input');
  fresh[2].click();
  key('Backspace');
  check(fresh[0].value === '15' && fresh[2].matches('.selected'), '手动改选后退格不回删无关答案');

  const ten = await visit('makeTenPractice');
  const sums = [...ten.querySelectorAll('.calc-item')];
  check(sums.length === 9 && ten.querySelectorAll('.key:not(.key-clear)').length === 10, '凑十题量与按键');
  const known = sums.map(card => Number(card.children[2].textContent));
  check([...known].sort().join() === '1,2,3,4,5,6,7,8,9', '凑十加数各出现一次');
  sums[0].click();
  for (const [i, card] of sums.entries()) {
    check(card.querySelector('input.selected'), '凑十自动跳格');
    digitButton(ten, 10 - known[i]).click();
  }
  ten.querySelector('[data-submit]').click();
  check(ten.getElementById('score').textContent.endsWith('9 / 9'), '凑十满分');
  checkExerciseFeedback(ten);
  sums[0].click();
  enterDigits(ten, 0);
  ten.querySelector('[data-submit]').click();
  check(sums[0].querySelector('.wrong') && ten.getElementById('score').textContent.endsWith('8 / 9'), '数字零不是漏答');
  ten.querySelector('[data-new-batch]').click();
  check(!sums[0].isConnected && ten.querySelector('input.selected') && !ten.querySelector('.wrong, .correct'), '新一组撤销旧选格和判分');

  const crossing = await visit('subtractTenPractice');
  const problems = makeCrossTenProblems();
  check(problems.length === 36 && new Set(problems.map(p => p.outside + '/' + p.take)).size === 36 &&
    problems.every(p => p.inside === 10 && p.outside > 0 && p.outside < p.take && p.take <= 9), '完整跨十减法题库');
  const cards = [...crossing.querySelectorAll('.calc-item')];
  check(cards.length === 15 && new Set(cards.map(card => card.textContent)).size === 15 &&
    !crossing.querySelector('.ten-frame, .ten-tray'), '跨十口算题目独立且组内不重复');
  check(cards.filter(card => Number(card.firstElementChild.textContent) >= 20).length === 4,
    '跨十减法每组混入四道二十几减一位数');
  const submitCrossing = () => crossing.querySelector('[data-submit]').click();
  const scoreCrossing = () => crossing.getElementById('score').textContent;
  submitCrossing();
  check(scoreCrossing().includes('漏填 15') && !crossing.querySelector('.wrong'), '跨十减法空白未作答');
  for (const [i, card] of cards.entries()) {
    const [a, op, b, eq, answer] = card.children;
    const left = Number(a.textContent);
    const take = Number(b.textContent);
    const difference = left - take;
    check(op.textContent === '−' && eq.textContent === '=' && left > 10 && left < 30 &&
      left % 10 > 0 && left % 10 < take && take <= 9 && answer.matches('input.selected'),
      '跨十减法只填得数并自动选格');
    if (difference >= 10) {
      enterDigits(crossing, 1);
      check(answer.matches('.selected[data-partial]'), '跨十减法输入十位后留在原格');
    }
    enterDigits(crossing, (difference + (i ? 0 : 1)) % 10);
  }
  submitCrossing();
  check(scoreCrossing().includes('14/15') && cards[0].querySelector('.wrong'), '跨十减法错答');
  cards[0].click();
  enterDigits(crossing, Number(cards[0].children[0].textContent) - Number(cards[0].children[2].textContent));
  check(!scoreCrossing() && !crossing.querySelector('.wrong'), '跨十改答清除旧判分');
  submitCrossing();
  submitCrossing();
  check(scoreCrossing().includes('15/15'), '跨十减法正确判分');
  crossing.querySelector('[data-new-batch]').click();
  check(!cards[0].isConnected && !scoreCrossing() && crossing.querySelector('.ans-input').matches('.selected'),
    '跨十换题重置');

  // 静态 JSON 和出题函数都可提供多解题，复用真实练习页和键盘。
  cells.sumTest = pageTypes.exercise({title: '和为 5'}, {
    maxAnswer: 5,
    questions: [{sum: 5}, [1, '+', {answer: 2}, '=', 3]]
  });
  addItem('练习', {id: 'sumTest', title: '和为 5'});
  const sumPage = await visit('sumTest');
  const [left, right, fixed] = sumPage.querySelectorAll('.ans-input');
  const fill = (input, value) => {
    input.click();
    digitButton(sumPage, value).click();
  };
  const scoreSum = () => {
    sumPage.querySelector('[data-submit]').click();
    return sumPage.getElementById('score').textContent;
  };
  fill(fixed, 2);
  fill(right, 5);
  check(scoreSum().endsWith('1 / 2') && !sumPage.querySelector('.wrong'), '空白不作为零，半填不标错');
  for (const a of [1, 2, 3, 4, 0, 5]) {
    fill(left, a);
    fill(right, 5 - a);
    check(scoreSum().endsWith('2 / 2') && left.matches('.correct') && right.matches('.correct'), '接受所有和为 5 的组合');
  }
  fill(left, 2);
  check(!left.matches('.correct') && !right.matches('.correct') && fixed.matches('.correct') &&
    !sumPage.getElementById('score').textContent, '改一个加数只撤销本题两格的判定和总分');
  check(scoreSum().endsWith('1 / 2') && left.matches('.wrong') && right.matches('.wrong'), '和不对整题扣一分');
  sumPage.querySelector('.key-clear').click();
  check(!sumPage.querySelector('.wrong') && scoreSum().endsWith('1 / 2'), '清空后撤销整题错误标记');
  sumPage.querySelector('[data-new-batch]').click();
  check(!left.isConnected && !sumPage.querySelector('.wrong, .correct'), '静态题重新作答');

  // 求和题的加数上限只作用于本题，混排时恢复普通键盘。
  cells.rangeTest = pageTypes.exercise({title: '加数范围'}, {
    maxAnswer: 12, questions: [{sum: 15}, [{answer: 12}, '+', 1, '=', 13]]
  });
  addItem('练习', {id: 'rangeTest', title: '加数范围'});
  const range = await visit('rangeTest');
  const [a1, a2, other] = range.querySelectorAll('input');
  a1.click();
  enterDigits(range, 1);
  check(!digitButton(range, 0).disabled && !digitButton(range, 2).disabled && digitButton(range, 3).disabled,
    '求和题按数字值禁用超限后缀，末尾的 0 仍可用');
  key('5');
  check(a1.value === '1' && a1.matches('.selected'), '超限输入无效');
  enterDigits(range, 2);
  enterDigits(range, 3);
  check(other.matches('.selected') && !range.querySelector('.key-next'), '跳到固定题恢复普通键盘');
  range.querySelector('[data-submit]').click();
  check(a2.matches('.correct') && range.getElementById('score').textContent.endsWith('1 / 2'), '上限加数可以得分');
  const overLimit = ['15', '0'].map(value => ({question: 1, sum: 15, value}));
  check(gradeExerciseFields(overLimit, 'field', 12).correct === 0, '判分也拒绝超限加数');
  const atLimit = ['20', '20'].map(value => ({question: 1, sum: 40, value}));
  check(gradeExerciseFields(atLimit).correct === 1, '目标和 40 可以由两个 20 组成');
  let rejected = false;
  try {
    pageTypes.exercise({title: '无解题'}, {maxAnswer: 21, questions: [{sum: 41}]});
  } catch (error) {
    rejected = error.message.includes('maxAnswer');
  }
  check(rejected, '拒绝超过键盘范围的配置');

  cells.pictureTest = pageTypes.exercise({title: '看图列式'}, {type: 'picture', questions: [
    {left: 3, right: 5, operation: '+'}, {left: 3, right: 5, operation: '−'},
    {left: 2, right: 2, operation: '+'}
  ]});
  addItem('练习', {id: 'pictureTest', title: '看图列式'});
  const picture = await visit('pictureTest');
  const boxes = picture.querySelectorAll('input');
  function writePicture(index, ...values) {
    for (const value of values) {
      boxes[index++].click();
      [...picture.querySelectorAll('.key, .op-key')].find(key => key.textContent === String(value)).click();
    }
  }
  function pictureScore() {
    picture.querySelector('[data-submit]').click();
    return picture.getElementById('score').textContent;
  }
  writePicture(0, 5, '+', 3, '=', 8, 8, '−', 5, '=', 3, 2, '+', 2, '=', 4);
  check(pictureScore().endsWith('15 / 15'), '看图加法可交换、相同加数也可得满分');
  writePicture(0, 3);
  check(!boxes[2].matches('.correct, .wrong') && !boxes[2].hasAttribute('aria-invalid') &&
    boxes[1].matches('.correct') && !picture.getElementById('score').textContent, '改一个加数撤销两格的判定');
  check(pictureScore().endsWith('14 / 15'), '重复填同一组只得一空分');
  writePicture(2, 5);
  check(pictureScore().endsWith('15 / 15'), '看图加法原顺序仍然正确');
  writePicture(0, 4, '+', 4);
  writePicture(5, 8, '−', 3, '=', 5);
  check(pictureScore().endsWith('11 / 15'), '看图题不能只看总和，减法不能交换');

  const exchange = await visit('commutativePractice');
  const exchangeScore = () => exchange.getElementById('score').textContent;
  const submitExchange = () => exchange.querySelector('[data-submit]').click();
  submitExchange();
  check(exchangeScore() === '答对 0/10 题 · 漏填 25 空', '交换律题量和漏答');
  for (const card of exchange.querySelectorAll('.calc-item')) {
    const terms = [...card.children].filter((_, i) => i % 2 === 0);
    const values = terms.map(term => term.matches('input') ? null : Number(term.textContent));
    const a = values[0] ?? values[3];
    const b = values[1] ?? values[2];
    const left = a ?? values[4] - b;
    const right = b ?? values[4] - a;
    check(left > 0 && right > 0 && left !== right, '交换律可解');
    const expected = [left, right, right, left, left + right];
    terms.forEach((term, index) => {
      if (term.matches('input')) {
        term.click();
        enterDigits(exchange, expected[index]);
      }
    });
  }
  submitExchange();
  submitExchange();
  check(exchangeScore() === '答对 10/10 题', '交换律按题计分且重复提交不累加');
  checkExerciseFeedback(exchange);
  const exchangeCard = exchange.querySelector('.calc-item');
  exchangeCard.querySelector('input').click();
  enterDigits(exchange, 0);
  submitExchange();
  const wrongStyle = getComputedStyle(exchangeCard.querySelector('.wrong'));
  const correctStyle = getComputedStyle(exchangeCard.querySelector('.correct'));
  check(wrongStyle.borderStyle === 'solid' && correctStyle.borderStyle === 'solid' &&
    wrongStyle.borderWidth === correctStyle.borderWidth && wrongStyle.color !== correctStyle.color,
    '交换律答错和答对只用颜色区分');
  exchangeCard.querySelector('input').click();
  exchange.querySelector('.key-clear').click();
  check(!exchangeScore(), '交换律清空撤销总分');
  submitExchange();
  check(exchangeScore() === '答对 9/10 题 · 漏填 1 空', '交换律漏一空扣一题');
  exchange.querySelector('[data-new-batch]').click();
  check(exchange.querySelector('input').matches('.selected') && !exchangeScore(), '交换律换题选中首空');

  const combined = await visit('comprehensive');
  const bondKnown = [...combined.querySelectorAll('.split-grid .number-bond-number')];
  const bondInputs = [...combined.querySelectorAll('.split-grid .ans-input')];
  check(bondKnown.length === 12 && bondInputs.length === 6 &&
    bondKnown.every(node => !node.classList.contains('lecture-number') &&
      getComputedStyle(node).borderTopWidth === '2px' &&
      getComputedStyle(node).borderTopStyle === 'solid' &&
      getComputedStyle(node).borderRadius === '6px') &&
    bondInputs.every(node => node.offsetHeight > 0),
    '练习页分合图已知数字保留原样式且不接入讲台控件');
  const answerWith = value => {
    const button = [...combined.querySelectorAll('.key, .op-key')].find(key => key.textContent === String(value));
    check(button && !button.disabled, '键盘可输入 ' + value);
    button.click();
  };
  const combinedScore = () => {
    combined.querySelector('[data-submit]').click();
    return combined.getElementById('score').textContent;
  };
  const comparisons = [...combined.querySelectorAll('.comparison-grid .calc-item')];
  const symbol = comparisons[0].querySelector('.op-input');
  check(comparisons.length === 6 && combined.querySelectorAll('.ans-input').length === 66, '综合练习共 66 空');
  check(combined.querySelector('.ans-input.selected') === combined.querySelector('.ans-input'), '综合自动定位首空');
  check(combined.querySelectorAll('.visual-q input').length === 24 &&
    combined.querySelectorAll('.quantity-card input').length === 6, '看图给等号并腾出六空');
  const sample = comprehensiveCalculations();
  for (const op of ['+', '−']) {
    const group = sample.filter(q => q[1] === op);
    for (const index of [0, 2, 4]) check(group.filter(q => typeof q[index] === 'object').length === 2, '运算数和得数轮换');
  }
  const groups = [0, 0, 0];
  for (const row of sample.filter(q => q[1] === '−')) {
    const [a,,b,,c] = row.map(term => term.answer ?? term);
    check(a - b === c, '综合减法可解');
    groups[a <= 10 ? 0 : c >= 10 ? 1 : 2]++;
  }
  check(groups.join() === '2,2,2', '综合三档减法各两道');
  const pair = combined.querySelector('[data-pair]');
  pair.click();
  check(pair.getAttribute('aria-pressed') === 'true', '点击圆点配对');
  const addPiece = combined.querySelector('[data-adjust="1"]:enabled');
  const board = addPiece.closest('.quantity-card');
  const pieces = () => board.querySelectorAll('.quantity-column .quantity-piece:not([hidden])').length;
  const originalCount = pieces();
  addPiece.click();
  check(pieces() === originalCount + 1 && board.querySelector('input.selected'), '可动手摆出较大数');
  board.querySelector('[data-adjust="-1"]').click();
  check(pieces() === originalCount, '增减可逆');
  const removePiece = board.querySelector('[data-adjust="-1"]');
  for (let i = 0; i < 10; ++i) removePiece.click();
  check(removePiece.disabled && pieces() === 0 && !board.querySelector('.quantity-head .quantity-piece').hidden,
    '拿完圆点仍保留题目图例');
  for (let i = 0; i < 10; ++i) addPiece.click();
  check(addPiece.disabled && pieces() === 9 && !board.querySelector('input').value, '最多九颗，动手不代填答案');
  symbol.click();
  const symbolsShown = () => [...combined.querySelectorAll('.op-key')].map(key => key.textContent).join('');
  check(symbolsShown() === '<=>' && !combined.querySelector('.keypad-grid'), '比大小只显示比较符号和清除');
  const signs = comparisons.map(card => {
    const a = Number(card.firstElementChild.textContent);
    const b = Number(card.lastElementChild.textContent);
    return a < b ? '<' : a === b ? '=' : '>';
  });
  check(new Set(signs).size === 3, '比大小每批覆盖三种关系');
  for (const [i, sign] of signs.entries()) {
    check(comparisons[i].querySelector('input.selected'), '比较题自动选格');
    answerWith(sign);
  }
  check(combinedScore().endsWith('6 / 66'), '比较题逐空计分');
  checkExerciseFeedback(combined, true);
  symbol.click();
  answerWith(signs[0] === '=' ? '<' : '=');
  check(symbol.matches('.selected') && symbolsShown() === '<=>', '修改比较符号后保持选中和原键盘');
  check(!combined.getElementById('score').textContent && combinedScore().endsWith('5 / 66') &&
    symbol.matches('.wrong'), '修改符号撤销分数并重新判分');
  symbol.click();
  combined.querySelector('.key-clear').click();
  check(combinedScore().endsWith('5 / 66') && !symbol.matches('.wrong'), '清空比较符号撤销错误');
  answerWith(signs[0]);
  check(symbol.matches('.selected'), '清空并重填符号也不跳格');
  // 穷举 9 种合法空位，两个方向和三种步长。隐藏答案不提供给推理函数。
  for (let a = 0; a < 4; a++) {
    for (let b = a + 1; b < 5; b++) {
      if (a === 1 && b === 3) continue;
      for (const d of [-3, -2, -1, 1, 2, 3]) {
        const full = Array.from({length: 5}, (_, i) => (d > 0 ? 1 : 100) + d * i);
        const testRow = full.map((n, i) => i === a || i === b ? null : n);
        const plan = sequencePlan(testRow);
        check(plan.right === plan.left + 1 && testRow[plan.left] !== null && testRow[plan.right] !== null &&
          plan.step === d && plan.moves.length === 2, '用两个相邻已知数直接求差');
        for (const {from, to} of plan.moves) {
          check(testRow[from] !== null && testRow[to] === null && Math.abs(to - from) === 1,
            '从紧邻的已知格开始填');
          testRow[to] = testRow[from] + (to - from) * d;
          check(testRow[to] === full[to], '按步长逐格填空');
        }
      }
    }
  }
  for (let round = 0; round < 50; round++) {
    const batch = makeSequenceBatch();
    const starts = new Set();
    const positions = new Set();
    for (const row of batch) {
      const values = row.map(n => n.answer ?? n);
      const step = values[1] - values[0];
      const pattern = row.map(n => typeof n === 'number' ? '1' : '0').join('');
      check(pattern.includes('11'), '每题至少有两个相邻的已知数');
      positions.add(pattern);
      check(row.filter(n => typeof n === 'object').length === 2 &&
        values.every((n, i) => n >= 1 && n <= 100 && n === values[0] + i * step),
        '随机数列两空、等差且不越界');
      starts.add(Math.min(...values));
    }
    check(starts.size === 6 && positions.size === 6, '同一组不重复出题或空位组合');
  }
  const rows = [...combined.querySelectorAll('.pattern-row')];
  check(rows.length === 6, '找规律保留六道');
  const twoDigitRows = rows.filter(row => row.querySelector('[data-digits="2"]'));
  function readSequence(row) {
    const known = [...row.children].flatMap((cell, i) => cell.querySelector('input') ? [] : [[i, +cell.textContent]]);
    const [i, first] = known.find(([i], k) => known[k + 1]?.[0] === i + 1);
    const step = Number(row.children[i + 1].textContent) - first;
    return {step, start: first - i * step};
  }
  const steps = rows.map(row => readSequence(row).step);
  check(twoDigitRows.length >= 5 && steps.filter(step => Math.abs(step) === 1).length <= 1 &&
    steps.filter(step => Math.abs(step) === 3).length >= 2, '找规律以两位数、步长 2 和 3 为主');
  check(steps.filter(step => step < 0).length === 3,
    '找规律同时练习递增和递减');
  // 同一套操作断言分别在答后浮层和独立讲台上运行。
  async function checkSequenceGuide(guide) {
    check(!guide.querySelector('[data-auto], [data-manual]') && !guide.querySelector('.seq-stage').inert,
      '找规律直接手动操作，不显示模式切换');
    const choices = guide.querySelectorAll('.seq-compare');
    check(choices[0].textContent.includes('上楼梯') && choices[1].textContent.includes('下楼梯'), '用楼梯方向描述数列变化');
    const lessonNumbers = guide.querySelectorAll('.seq-tile.active b');
    const growing = +lessonNumbers[0].textContent < +lessonNumbers[1].textContent;
    choices[growing ? 1 : 0].click();
    const go = guide.querySelector('.actions .seq-go');
    const width = go.offsetWidth;
    check(go.disabled && width > 0 && go.matches(':last-child'), '推进按钮常驻最右侧，未完成时禁用');
    check(go.disabled && guide.querySelector('.seq-rule').textContent.includes(growing ? '＜' : '＞') &&
      !guide.querySelector('.ten-dot'), '方向选错时按原题顺序提示比较');
    choices[growing ? 0 : 1].click();
    for (let tick = 0; tick < 60 && go.disabled; tick++) {
      guide.getAnimations({subtree:true}).forEach(a => a.finish());
      await Promise.resolve();
    }
    const tiles = [...guide.querySelectorAll('.seq-tile')];
    check(tiles.every((tile, i) => !i || (tile.offsetHeight > tiles[i-1].offsetHeight) === growing)
      && new Set(tiles.map(tile => tile.offsetTop + tile.offsetHeight)).size === 1, '台阶等底边，按题目方向变化');
    check(!go.disabled && go.offsetWidth === width && [...guide.querySelectorAll('.actions button')].every(button =>
      Math.abs(button.getBoundingClientRect().top - go.getBoundingClientRect().top) < 1), '推进按钮与重置、下一题同一行');
    go.click();
    check(go.disabled && go.offsetWidth === width, '推进后原按钮禁用且宽度不变');
    async function finishQuestionArrow() {
      const arrows = guide.querySelectorAll('.seq-arrow:not([hidden])');
      check(arrows.length === 1 && arrows[0].textContent === '?' && !guide.querySelector('.seq-equation'),
        '求差先画一个带问号的箭头，再列式');
      for (let tick = 0; tick < 60 && !guide.querySelector('.seq-equation'); tick++) {
        guide.getAnimations({subtree:true}).forEach(a => a.finish());
        await Promise.resolve();
      }
      check(guide.querySelector('.seq-rule').textContent === '大数 − 小数 = 差值', '说明相邻两个数如何求差');
    }
    await finishQuestionArrow();
    check(!guide.querySelector('[data-tap-cue]'), '选大数时不提示正确答案');
    const operands = guide.querySelectorAll('.seq-tile:enabled');
    check(operands.length === 2 && [...operands].every(tile =>
      tile.matches('.operand') && getComputedStyle(tile).borderTopWidth === '4px' &&
      guide.querySelector('.seq-hint').textContent.includes(tile.textContent)), '找差值同时框出提示里的两个数');
    operands[growing ? 0 : 1].click();
    check(guide.querySelectorAll('.seq-tile:enabled').length === 2 && guide.querySelector('.waiting').textContent === '?',
      '小数不能先放在减号前');
    operands[growing ? 1 : 0].click();
    guide.querySelector('[data-replay]').click();
    await finishQuestionArrow();
    check(guide.querySelectorAll('.seq-tile:enabled').length === 2, '重置恢复选数操作');
    const equation = guide.querySelector('.seq-equation');
    check(getComputedStyle(equation).color === getComputedStyle(guide.querySelector('.seq-tile.blank')).color,
      '找差值的减号和等号用问号的灰色');
    for (const [index, tile] of (growing ? [operands[1], operands[0]] : operands).entries()) {
      tile.click();
      check(!guide.querySelector('[data-tap-cue]'), '点击后停止弹跳再移位');
      const ready = () => index === 0 ? equation.children[1].classList.contains('waiting') : equation.children[2].textContent !== '?';
      for (let tick = 0; tick < 60 && !ready(); tick++) {
        guide.getAnimations({subtree:true}).forEach(a => a.finish());
        await Promise.resolve();
      }
      if (index === 0) {
        const cues = guide.querySelectorAll('[data-tap-cue]');
        check(cues.length === 1 && cues[0] === operands[growing ? 0 : 1], '大数落位后只提示小数');
      }
    }
    check([...equation.children].slice(0, 2).every(n => getComputedStyle(n).color === getComputedStyle(operands[0]).color),
      '找差值的两个数落位后仍与原题同色');
    guide.querySelector('[data-replay]').click();
  }
  const explanation = combined.querySelector('.study-dialog');
  const reviewButton = combined.querySelector('.review-trigger');
  const reviewJump = combined.querySelector('.review-jump');
  check(!explanation.open && !reviewJump.offsetWidth && getComputedStyle(reviewButton).visibility === 'hidden',
    '改答后隐藏解题入口');
  reviewButton.click();
  check(!explanation.open, '未提交不能打开解题思路');
  const previousScore = combinedScore();
  check(reviewJump.offsetWidth && getComputedStyle(reviewButton).visibility === 'visible' &&
    combined.querySelectorAll('.review-trigger').length === rows.length, '提交后每排可查看解题思路');
  reviewButton.click();
  check(explanation.open && !explanation.querySelector('[data-next]') &&
    [...explanation.querySelectorAll('.seq-row b')].every((node, i) =>
      node.textContent === (rows[0].children[i].textContent || '?')), '讲解对应本题且没有换题');
  await checkSequenceGuide(explanation.querySelector('.seq'));
  const beforeReviewInput = combined.querySelector('.selected').value;
  key('4');
  key('r');
  explanation.querySelector('.study-dialog-bar button').click();
  check(!explanation.open && rows[0].isConnected &&
    combined.querySelector('.selected').value === beforeReviewInput &&
    combined.getElementById('score').textContent === previousScore, '关闭解题思路保持答案和得分');
  const tenBox = rows.slice(1).find(row => readSequence(row).start >= 25 &&
    readSequence(row).start <= 85).querySelector('input');
  tenBox.click();
  check([...combined.querySelectorAll('.ans-input')].every(box => !box.placeholder), '空格不提示答案位数');
  check(combined.querySelectorAll('.key:not(.key-clear)').length === 10 && !symbolsShown(), '两位数按位输入');
  answerWith(2);
  check(!reviewJump.offsetWidth && getComputedStyle(reviewButton).visibility === 'hidden', '改答撤销入口');
  check(tenBox.value === '2' && tenBox.matches('.selected'), '十位输入后不跳格');
  combined.querySelector('.key-clear').click();
  check(!tenBox.value && tenBox.matches('.selected'), '可清除输入中的十位');
  answerWith(6);
  answerWith(2);
  combined.querySelector('.key-clear').click();
  check(tenBox.value === '6' && tenBox.matches('.selected[data-partial]'), '跨格退格保留十位');
  combinedScore();
  check(!tenBox.matches('.wrong, .correct'), '只填十位算漏填');
  key('Backspace');
  check(!tenBox.value, '键盘退格清除十位');
  rows[1].querySelector('input').click();
  for (const row of rows.slice(1)) {
    const {start, step} = readSequence(row);
    for (const [i, cell] of [...row.children].entries()) {
      const n = start + i * step;
      const box = cell.querySelector('input');
      check(n >= 1 && n <= 100 && Math.abs(step) >= 1 && Math.abs(step) <= 3, '数列范围 1～100');
      if (!box) {
        check(Number(cell.textContent) === n, '给出的数符合步长');
        continue;
      }
      check(box.matches('.selected'), '两位数填完自动选中下一个空');
      check(+box.dataset.digits === String(n).length, '数列按答案位数输入');
      enterDigits(combined, n);
      check(box.value === String(n), '按位拼成一个数');
    }
  }
  check(!symbolsShown() && combinedScore().endsWith('16 / 66'), '看图数字格只显示数字，两位数按空计分');
  combined.querySelector('.visual-q .op-input').click();
  check(symbolsShown() === '+−' && !combined.querySelector('.keypad-grid'), '看图符号格只显示加减');
  tenBox.click();
  answerWith(9);
  answerWith(9);
  check(tenBox.value === '99' && combinedScore().endsWith('15 / 66'), '重填两位数替换原值');
  check(tenBox.matches('.selected') && !combined.querySelector('[data-ready]'), '改答后留在数列，仍有漏答不提示提交');
  key('Backspace');
  answerWith(8);
  check(tenBox.value === '98' && tenBox.matches('.selected'), '只改个位留在原格');
  key('Backspace');
  key('Backspace');
  enterDigits(combined, 36);
  check(tenBox.value === '36' && tenBox.matches('.selected'), '删空重填保留改答状态');
  const [pictureNumber, pictureSign] = combined.querySelectorAll('.visual-q input');
  pictureNumber.click();
  enterDigits(combined, pictureNumber.dataset.digits === '2' ? 10 : 1);
  check(pictureSign.matches('.selected') && symbolsShown() === '+−', '点空格恢复自动跳格和键盘切换');
  key('r');
  check(!symbol.isConnected && first.isConnected && !symbolsShown() && combined.querySelector('.ans-input').matches('.selected') &&
    !combined.querySelector('.correct, .wrong'), '换题清除进度，恢复原键盘');
  check(!reviewJump.offsetWidth && !explanation.open && !reviewButton.isConnected,
    '换题后移除旧题入口');
  const pattern = combined.querySelector('.pattern-row');
  const [firstBlank, secondBlank] = pattern.querySelectorAll('input');
  pattern.click();
  check(firstBlank.matches('.selected'), '点题目选中首空');
  answerWith(1);
  for (let i = 1; i < +firstBlank.dataset.digits; i++) answerWith(1);
  pattern.click();
  check(secondBlank.matches('.selected'), '点题目选中后续空格');
  check(getComputedStyle(firstBlank).textDecorationLine === 'underline' &&
    getComputedStyle(pattern.firstElementChild).textDecorationLine === 'none' &&
    getComputedStyle(combined.querySelector('.ans-input')).textDecorationLine === 'none',
    '切格后仅启用下划线的填空答案带线，已知数和默认填空不带线');
  answerWith(1);
  for (let i = 1; i < +secondBlank.dataset.digits; i++) answerWith(1);
  pattern.click();
  check(firstBlank.matches('.selected'), '全填后回到首格');
  secondBlank.focus();
  check(secondBlank.matches('.selected'), '焦点切换选格');
  check(document.querySelectorAll('script[src$="pages/exercise.js"]').length === 1, '练习渲染器只加载一次');

  const partial = combined.querySelector('.pattern-row [data-digits="2"]');
  partial.click();
  answerWith(3);
  const lastAnswer = [...combined.querySelectorAll('.ans-input')].pop();
  lastAnswer.click();
  answerWith(1);
  check(combined.querySelector('.selected') === combined.querySelector('.ans-input'), '最后一空后回到第一处漏答');
  for (const cell of combined.querySelectorAll('.ans-input')) {
    if (cell === partial || cell === lastAnswer) continue;
    cell.click();
    if (cell.matches('.op-input')) combined.querySelector('.op-key').click();
    else {
      answerWith(1);
      for (let i = 1; i < +cell.dataset.digits; i++) answerWith(1);
    }
  }
  check(partial.matches('.selected[data-partial]') && !combined.querySelector('[data-ready]'), '漏填个位时定位半格');
  answerWith(0);
  check(partial.value === '30' && combined.querySelector('[data-ready]') && !combined.getElementById('score').textContent,
    '填完 66 空提示提交但不自动批改');

  partial.scrollIntoView({behavior: 'instant', block: 'center'});
  const beforeEdit = partial.getBoundingClientRect().top;
  partial.click();
  key('Backspace');
  check(!combined.querySelector('[data-ready]'), '改答中撤销提交提示');
  key('8');
  check(partial.value === '38' && partial.matches('.selected') && combined.querySelector('[data-ready]') &&
    partial.getBoundingClientRect().top === beforeEdit, '全填后修改最后填写的格子不滚到提交按钮');
  secondBlank.click();
  const beforeReview = secondBlank.getBoundingClientRect().top;
  enterDigits(combined, '112'.slice(-Number(secondBlank.dataset.digits)));
  check(secondBlank.matches('.selected') && combined.querySelector('[data-ready]') &&
    secondBlank.getBoundingClientRect().top === beforeReview, '全填后回头改答不滚动');

  const answersBeforeLecture = [...combined.querySelectorAll('.ans-input')].map(input => input.value);
  const sequencePage = await visit('sequenceLesson');
  const guide = sequencePage.querySelector('.seq');
  check(!guide.querySelector('[data-close], [data-write], input'), '讲台没有返回练习或回填入口');
  check(document.querySelectorAll('script[src$="shared/pages/sequence.js"]').length === 1,
    '讲台和练习只加载一份数列讲解脚本');
  await checkSequenceGuide(guide);

  check(sequencePage.querySelector('.lecture-page.seq') && !sequencePage.querySelector('dialog') &&
    sequencePage.querySelectorAll('.seq-row b').length === 5, '讲台右侧直接显示数列');
  check(sequencePage.querySelector('.actions > [data-replay] + [data-next] + .seq-go') &&
    !sequencePage.querySelector('header button') &&
    sequencePage.querySelector('.actions').getBoundingClientRect().top >=
      sequencePage.querySelector('.seq-stage').getBoundingClientRect().bottom, '讲解功能键排在下方');
  const oldFirst = sequencePage.querySelector('.seq-row b');
  sequencePage.querySelector('[data-next]').click();
  check(!oldFirst.isConnected && sequencePage.querySelector('.seq-compare'), '讲台换题重新判断方向');
  await visit('comprehensive');
  check([...combined.querySelectorAll('.ans-input')].every((input, i) => input.value === answersBeforeLecture[i]),
    '讲台操作不改变练习答案');
  const patterns = await visit('findPattern');
  const hint = patterns.querySelector('[data-pattern-hint]');
  const nextPattern = patterns.querySelector('[data-pattern-nav="next"]');
  const period = patterns.querySelectorAll('[data-group]').length / 3;
  patterns.querySelector('[data-group="0"]').click();
  patterns.querySelector('[data-group="' + (period - 1) + '"]').click();
  nextPattern.click();
  check(patterns.querySelector('[data-pattern-title]').textContent === '拖进空位' &&
    hint.offsetHeight === 1 && hint.textContent, '找规律保留读屏操作说明');

  const sudoku = await visit('sudoku');
  for (const grid of Object.values(sudokuPuzzles).flat()) {
    const solved = solveSudoku(grid);
    check(solved && !solved.flat().includes(0) && !sudokuConflicts(solved).size, '题库可解');
    check(grid.every((row, r) => row.every((n, c) => !n || solved[r][c] === n)), '求解保留题面');
    solved[0][1] = solved[0][0];
    check(solveSudoku(solved) === null, '拒绝冲突终盘');
  }
  sudoku.getElementById('soundBtn').click();
  for (const size of [6, 4]) {
    sudoku.querySelector(`#sizeSeg [data-size="${size}"]`).click();
    const heights = Array.from(sudoku.querySelectorAll('.cell'), cell => cell.getBoundingClientRect().height);
    check(heights.length === size * size && Math.min(...heights) > 0 &&
      Math.max(...heights) - Math.min(...heights) < 0.1, `切换到 ${size} 宫格后所有格子等高`);
  }
  sudoku.querySelectorAll('.cell')[2].click();
  key('1');
  const saved = localStorage.getItem('kidSudoku.v1');
  check(JSON.parse(saved).grid[0][2] === 1, '数独键盘输入');
  sudoku.querySelector('#dots .on').click();
  check(localStorage.getItem('kidSudoku.v1') === saved, '重选当前题保留答案');
  for (const id of ['againBtn', 'goNextBtn']) {
    const hiddenButton = sudoku.getElementById(id);
    hiddenButton.focus();
    check(sudoku.activeElement !== hiddenButton, '隐藏通关按钮不能聚焦');
    hiddenButton.click();
  }
  check(localStorage.getItem('kidSudoku.v1') === saved && sudoku.querySelectorAll('.cell')[2].textContent === '1',
    '触发隐藏按钮不改盘面和存档');
  sudoku.getElementById('hintBtn').click();
  check(sudoku.querySelector('.conflict.sel') && !sudoku.querySelector('.cell.hint'), '冲突盘面先纠错');
  const timed = await visit('timedAddsub');
  checkDigitPad(timed);
  key('3');
  check(localStorage.getItem('kidSudoku.v1') === saved, '隐藏数独保留存档');
  const settingError = timed.getElementById('timed-setting-error');
  check(settingError.hidden && timed.getElementById('timed-setting-hint').offsetHeight === 1, '计时设置默认不显示范围说明');
  timed.getElementById('timed-seconds').value = '0';
  timed.querySelector('.timed-start').click();
  check(!settingError.hidden, '无效秒数显示范围提示');
  enterDigits(timed, 100);
  timed.querySelector('.key-clear').click();
  check(timed.getElementById('timed-seconds').value === '10', '秒数按位退格');
  timed.querySelector('.key-clear').click();
  // 固定第一题为 9 + 9，保证暂停时只填了十位。
  const shuffle = shuffleExerciseItems;
  try {
    shuffleExerciseItems = items => items.sort((a, b) => b.correct - a.correct);
    timed.querySelector('.timed-start').click();
  } finally {
    shuffleExerciseItems = shuffle;
  }
  enterDigits(timed, 1);
  const progress = timed.getElementById('timed-progress');
  const initial = progress.textContent;
  await visit('addsub');
  await delay(1300);
  await visit('timedAddsub');
  check(progress.textContent === initial && timed.getElementById('timed-answer').value === '1', '暂停后保留原题和十位');
  const lastDigit = digitButton(timed, 8);
  lastDigit.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}));
  await delay(1100);
  lastDigit.dispatchEvent(new MouseEvent('click', {bubbles: true, detail: 1}));
  check(progress.textContent.includes('第 2 题') && !timed.getElementById('timed-answer').value,
    '超时只跳一次，上一题抬手不会写进下一题');
  timed.getElementById('timed-restart').click();
  check(!timed.getElementById('timed-countdown').textContent, '重新开始时清除倒计时');

  timed.querySelector('.timed-start').click();
  for (let i = 0; i < 10; i++) {
    const left = Number(timed.getElementById('timed-left').textContent);
    const right = Number(timed.getElementById('timed-right').textContent);
    const answer = timed.getElementById('timed-op').textContent === '+' ? left + right : left - right;
    check(progress.textContent.includes('第 ' + (i + 1) + ' 题'), '计时每次只跳一题');
    if (answer >= 10) {
      key('1');
      check(timed.getElementById('timed-answer').value === '1', '计时十位留在原题');
    }
    enterDigits(timed, answer % 10);
  }
  check(timed.getElementById('timed-score').textContent.includes('10 / 10') &&
    timed.querySelectorAll('#timed-rows tr').length === 10 && !timed.querySelector('#timed-results .hint'),
    '计时结果保留成绩明细，移除耗时说明');

  // 与计时口算的暂停策略不同，听声拼火车离开后应取消本轮，返回时不触发过期结算。
  const host = document.createElement('div');
  const label = document.createElement('p');
  let expirations = 0;
  const clock = mountCountdown(host.attachShadow({mode: 'open'}), label, {
    onExpire() {
      expirations++;
      if (expirations === 1) clock.start(500);
    }
  });
  clock.start(100);
  await delay(150);
  check(expirations === 1 && clock.active && label.textContent === '剩余 1 秒', '到期回调中可直接启动下一轮');
  host.dispatchEvent(new Event('study-cell-hide'));
  host.dispatchEvent(new Event('study-cell-open'));
  await delay(550);
  check(expirations === 1 && !clock.active && !label.textContent, '切页取消后旧倒计时不会触发结算');

  await Promise.all([openItem(findItem('makeTen')), openItem(findItem('subtractTen'))]);
  check(currentId === 'subtractTen', '快速导航以最后一次为准');
  for (const [id, button] of [['makeTen', 'ten-move'], ['subtractTen', 'subtract-move']]) {
    const root = await visit(id);
    const move = root.getElementById(button);
    if (id === 'makeTen') {
      for (const [source, group] of [['inside', 'frame'], ['outside', 'outside']]) {
        const value = root.querySelector('#ten-total .ten-' + source);
        check(Number(value.textContent) === root.querySelectorAll('#ten-' + group + ' .ten-dot').length,
          '凑十法算式对应圆点 ' + source);
      }
    }
    move.click();
    await visit('addsub');
    await delay(10);
    check(!move.disabled && !root.querySelector('.ten-dot-moving'), '切页取消动画 ' + id);
  }

  const manual = await visit('subtractTen');
  const part = selector => manual.querySelector(selector);
  const countDots = id => manual.querySelectorAll('#subtract-' + id + ' .ten-dot').length;
  function dropDot() {
    dragBetween(part('[data-drag]'), part('#subtract-removed .ten-cell:empty'));
  }
  function dragBetween(source, place) {
    const pointer = (type, node) => {
      const box = node.getBoundingClientRect();
      node.dispatchEvent(new PointerEvent(type, {bubbles: true, composed: true, isPrimary: true,
        clientX: box.left + box.width / 2, clientY: box.top + box.height / 2}));
    };
    pointer('pointerdown', source);
    pointer('pointermove', place);
    pointer('pointerup', place);
  }
  part('#subtract-reset').click();
  const extra = countDots('outside');
  const take = part('#subtract-removed').children.length;
  check(!part('#subtract-frame [data-drag]') && countDots('frame') === 10 &&
    part('#subtract-move').textContent === `先拿走 ${extra} 个`, '原演示按钮和手动搬点同屏');
  part('#subtract-outside .ten-dot').click();
  check(part('.ten-dot-moving') && part('#subtract-move').disabled, '点击圆点只启动一次搬移');
  await visit('addsub');
  await delay(10);
  await visit('subtractTen');
  check(!part('.ten-dot-moving') && countDots('outside') === extra, '切页取消尚未完成的手动动画');
  for (let i = 0; i < extra; i++) {
    dropDot();
    if (i + 1 < extra) check(part('#subtract-move').textContent === `再拿走 ${extra - i - 1} 个`, '演示扣除已手动拿走的圆点');
  }
  check(countDots('frame') === 10 && countDots('removed') === extra &&
    part('#subtract-removed-label').textContent === `拿走的圆点 · 已拿走 ${extra} / ${take} 个` &&
    part('#subtract-move').textContent === `再拿走 ${take - extra} 个`, '拿完框外先停在十');
  for (let i = extra; i < take; i++) dropDot();
  check(countDots('removed') === take && countDots('frame') === 10 + extra - take &&
    !part('[data-drag]') && part('#subtract-move').hidden &&
    part('#subtract-total').textContent === `${10 + extra} − ${take} = 10 − ${take - extra} = ${10 + extra - take}`,
    '完成后保留完整的原讲解算式');
  part('#subtract-reset').click();
  check(countDots('outside') === extra && !countDots('removed') && !part('.study-drag-ghost'), '重置恢复原题');
  const previousTotal = part('#subtract-total').textContent;
  part('#subtract-new').click();
  check(previousTotal !== part('#subtract-total').textContent && !countDots('removed'), '讲台换题');

  const algorithmButton = () => part('#subtract-algorithm');
  const lecturePage = manual.querySelector('.lecture-page');
  check(algorithmButton() && algorithmButton().textContent === '换用：先拆十' &&
    algorithmButton().getAttribute('aria-label') === '换用先拆十' && lecturePage.dataset.algorithm === 'ones',
    '跨十减法默认先算个位并提供算法切换按钮');
  const beforeSwitch = part('#subtract-total').textContent;
  algorithmButton().click();
  const breakExtra = countDots('outside');
  const breakTake = part('#subtract-removed').children.length;
  const breakRemain = 10 - breakTake;
  check(part('#subtract-total').textContent === beforeSwitch && lecturePage.dataset.algorithm === 'break-ten' &&
    algorithmButton().textContent === '换用：先算个位' &&
    algorithmButton().getAttribute('aria-label') === '换用先算个位' &&
    !countDots('removed') && countDots('frame') === 10 && countDots('outside') === breakExtra &&
    Boolean(part('#subtract-frame [data-drag]')) && !part('#subtract-outside [data-drag]') &&
    part('#subtract-move').textContent === `从十格框拿走 ${breakTake} 个`,
    '切换到先拆十保留原题并从十格框搬点');
  dropDot();
  check(countDots('frame') === 9 && countDots('removed') === 1 &&
    part('#subtract-removed-label').textContent === `拿走的圆点 · 已拿走 1 / ${breakTake} 个` &&
    part('#subtract-move').textContent === `再拿走 ${breakTake - 1} 个`, '先拆十手动从十格框拿走一颗');
  for (let i = 1; i < breakTake; i++) dropDot();
  check(countDots('frame') === breakRemain && countDots('outside') === breakExtra &&
    countDots('removed') === breakTake && !part('[data-drag]') &&
    part('#subtract-move').hidden && !part('#subtract-result').hidden &&
    part('#subtract-result').textContent === '看答案' &&
    part('#subtract-total').textContent === `${10 + breakExtra} − ${breakTake} = ${breakRemain} + ${breakExtra} = ？` &&
    part('#subtract-step').textContent === `十格框里还剩 ${breakRemain} 个，框外还有 ${breakExtra} 个，合起来是几个？`,
    '先拆十从十格框拿走减数后停在合并框外圆点');
  part('#subtract-result').click();
  check(part('#subtract-result').hidden && part('#subtract-move').hidden &&
    part('#subtract-total').textContent ===
      `${10 + breakExtra} − ${breakTake} = ${breakRemain} + ${breakExtra} = ${10 + breakExtra - breakTake}` &&
    part('#subtract-step').textContent.includes(`10 − ${breakTake} = ${breakRemain}`),
    '先拆十先算十减减数再加框外圆点');
  algorithmButton().click();
  check(lecturePage.dataset.algorithm === 'ones' && algorithmButton().textContent === '换用：先拆十' &&
    !countDots('removed') && countDots('frame') === 10 && countDots('outside') === breakExtra &&
    Boolean(part('#subtract-outside [data-drag]')) && !part('#subtract-frame [data-drag]') &&
    part('#subtract-total').textContent === `${10 + breakExtra} − ${breakTake} = ？` &&
    part('#subtract-move').textContent === `先拿走 ${breakExtra} 个` && part('#subtract-result').hidden,
    '从先拆十切回先算个位仍用同一道题');
  algorithmButton().click();
  const breakTotal = part('#subtract-total').textContent;
  part('#subtract-new').click();
  check(part('#subtract-total').textContent !== breakTotal && lecturePage.dataset.algorithm === 'break-ten' &&
    Boolean(part('#subtract-frame [data-drag]')) && !part('#subtract-outside [data-drag]') &&
    !part('#subtract-move').hidden &&
    part('#subtract-move').textContent === `从十格框拿走 ${part('#subtract-removed').children.length} 个`,
    '换一题保留先拆十算法');
  part('#subtract-move').click();
  check(part('.ten-dot-moving') && algorithmButton().disabled, '先拆十演示中锁定算法切换');
  await visit('addsub');
  await delay(10);
  await visit('subtractTen');
  check(!part('.ten-dot-moving') && !algorithmButton().disabled && countDots('frame') === 10 &&
    lecturePage.dataset.algorithm === 'break-ten', '切页取消先拆十演示并保留算法');
  part('#subtract-reset').click();

  const two = await visit('twoDigitAddSub');
  for (let round = 0; round < 30; round++) {
    const problems = twoDigitProblems();
    check(problems.length === 2 && problems[0][1] > 0 && problems[1][1] < 0, '两位数加减每组一加一减');
    for (const [a, b] of problems) {
      const abs = Math.abs(b);
      check(a >= 10 && a <= 99 && abs >= 1 && abs <= 99, '两位数加减操作数范围');
      check(abs < 10 || abs >= 10, '两位数加减支持一位数和两位数');
      const steps = twoDigitSteps(a, b);
      check(steps.length === 2 && steps[0].place === 'one' && steps[1].place === 'ten', '两位数加减先个位后十位');
      check(steps.every(step => step.result >= 0 && step.result <= 9 &&
        step.result === (b > 0 ? step.left + step.right : step.left - step.right)), '两位数加减不进退位');
      check(steps[1].implicit === (abs < 10), '一位数在十位按 0 参与');
      check(steps[0].result + steps[1].result * 10 === a + b, '两位数加减分位结果合起来');
    }
  }
  const forms = {short: 0, long: 0};
  let lastTwoGroup = [];
  for (let round = 0; round < 40; round++) {
    const group = twoDigitProblems(lastTwoGroup);
    check(group.every(item => !lastTwoGroup.map(String).includes(String(item))), '两位数加减相邻两组不重复');
    for (const [, b] of group) forms[Math.abs(b) < 10 ? 'short' : 'long']++;
    lastTwoGroup = group;
  }
  check(forms.short > 0 && forms.long > 0, '两位数加减题库含一位数和两位数');

  const twoPart = selector => two.querySelector(selector);
  const twoParts = selector => [...two.querySelectorAll(selector)];
  const twoDigits = () => twoParts('.two-digit');
  const twoTags = () => twoParts('.two-tag').map(tag => tag.textContent.trim());
  const twoLayout = () => twoParts('#two-tabs, #two-total, .two-stamps, #two-board, .actions button')
    .map(el => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight].join(',')).join('|');
  const twoProblem = () => [Number(twoPart('#two-total').dataset.a), Number(twoPart('#two-total').dataset.b)];
  const wirePaths = place => twoParts(`#two-wires path.wire.${place}`);
  const flushAnimations = async condition => {
    for (let round = 0; round < 20 && !condition(); round++) {
      for (const animation of two.getAnimations({subtree: true})) {
        try { animation.finish(); } catch {}
      }
      await delay(0);
    }
    check(condition(), '等待两位数加减动画');
  };
  function markAllTwo() {
    const [a, b] = twoProblem();
    for (const place of ['ten', 'one']) {
      if (twoPart(`[data-stamp="${place}"]`).getAttribute('aria-pressed') !== 'true') twoPart(`[data-stamp="${place}"]`).click();
      for (const digit of twoDigitDigits(a, b).filter(item => item.place === place)) {
        twoPart(`.two-digit[data-digit="${digit.key}"]`).click();
      }
    }
  }
  function findTwo(predicate) {
    for (let round = 0; round < 60; round++) {
      for (let i = 0; i < 2; i++) {
        twoPart(`[data-problem="${i}"]`).click();
        const pair = twoProblem();
        if (predicate(...pair)) return pair;
      }
      twoPart('#two-shuffle').click();
    }
    throw new Error('找不到两位数加减题目');
  }
  async function finishPlace(place, expectedInputs, a, b) {
    const step = twoDigitSteps(a, b).find(item => item.place === place);
    const result = String(step.result);
    await flushAnimations(() => {
      const card = twoPart(`.place-card.${place}`);
      const flight = twoPart('.teaching-wire-flight');
      return card.querySelector('.card-src.left').textContent === String(step.left) &&
        card.querySelector('.card-src.right').textContent === String(step.right) &&
        card.querySelector('.card-result').textContent === result &&
        wirePaths(place).length === expectedInputs + 1 &&
        Boolean(flight) && flight.textContent.trim() === result;
    });
    const filledCard = twoPart(`.place-card.${place}`);
    check(filledCard.querySelector('.card-src.left').textContent === String(step.left) &&
      filledCard.querySelector('.card-src.right').textContent === String(step.right),
      '两位数加减原算式数字沿箭头落入小算式空格 ' + place);
    check(filledCard.querySelector('.card-result').textContent === result &&
      filledCard.classList.contains('is-done') && !twoPart('.teaching-number-merge'),
      '两位数加减小算式两个数字落位后直接展示结果 ' + place);
    const resultTiming = twoPart('.teaching-wire-flight').getAnimations()[0]?.effect.getTiming();
    check(!twoPart(`.result-digit[data-result="${place}"]`).classList.contains('is-done') &&
      twoPart(`.place-card.${place}`).classList.contains('is-active') &&
      twoPart('.teaching-wire-flight').textContent.trim() === result &&
      resultTiming && resultTiming.duration === 1400 && resultTiming.easing === 'ease-in-out',
      '两位数加减小算式结果沿箭头填向大算式 ' + place);
    await flushAnimations(() => twoPart(`.result-digit[data-result="${place}"]`).classList.contains('is-done'));
    check(twoPart(`.result-digit[data-result="${place}"]`).textContent === result &&
      wirePaths(place).length === expectedInputs + 1 &&
      twoParts(`#two-wires path.wire-halo`).length === wirePaths('one').length + wirePaths('ten').length,
      '两位数加减得数按数位出现在等号后 ' + place);
    await flushAnimations(() => twoPart('#two-go').textContent !== '…');
  }

  check(twoParts('[data-problem]').length === 2 && twoPart('[data-problem="0"]').getAttribute('aria-pressed') === 'true' &&
    twoPart('[data-problem="1"]').getAttribute('aria-pressed') === 'false' &&
    twoProblem()[1] > 0, '两位数加减默认演示加法');
  check(twoDigits().length === twoDigitDigits(...twoProblem()).length &&
    !twoTags().length && twoPart('#two-board').dataset.phase === 'mark' &&
    twoPart('#two-go').disabled && twoPart('#two-go').textContent === '先标数位' &&
    twoParts('.place-card').length === 2 && twoParts('.card-src.is-empty').length === 4 &&
    twoParts('.result-digit').length === 2 && twoParts('.result-digit').every(digit => digit.textContent === '?') &&
    !wirePaths('one').length && !wirePaths('ten').length, '两位数加减第一步仍是标记十位和个位');
  const initialTwoLayout = twoLayout();
  twoPart('.two-digit[data-digit="a-ten"]').click();
  check(!twoTags().length, '两位数加减未选印章不标记');
  const [sampleA, sampleB] = twoProblem();
  const sampleDigits = twoDigitDigits(sampleA, sampleB);
  const plainBorder = getComputedStyle(twoPart('.two-digit[data-digit="a-ten"]')).borderTopColor;
  twoPart('[data-stamp="one"]').click();
  check(getComputedStyle(twoPart('.two-digit[data-digit="a-ten"]')).borderTopStyle === 'dashed' &&
    getComputedStyle(twoPart('.two-digit[data-digit="a-ten"]')).borderTopColor === plainBorder,
    '两位数加减标记中未标数字保持灰色虚线');
  const wrongSample = sampleDigits.find(digit => digit.place === 'ten');
  twoPart(`.two-digit[data-digit="${wrongSample.key}"]`).click();
  check(!twoTags().length && twoPart('#two-go').disabled, '两位数加减印章放错不标记');
  for (const digit of sampleDigits.filter(item => item.place === 'one')) {
    twoPart(`.two-digit[data-digit="${digit.key}"]`).click();
  }
  check(twoTags().length === sampleDigits.filter(item => item.place === 'one').length &&
    twoTags().every(tag => tag === '个位'), '两位数加减个位数字标对');
  twoPart('[data-stamp="ten"]').click();
  for (const digit of sampleDigits.filter(item => item.place === 'ten')) {
    twoPart(`.two-digit[data-digit="${digit.key}"]`).click();
  }
  check(twoTags().length === sampleDigits.length && twoPart('#two-board').dataset.phase === 'step' &&
    twoLayout() === initialTwoLayout, '两位数加减标完进入连线计算且布局稳定');
  check(twoPart('.place-card.is-active').dataset.place === 'one' &&
    twoParts('.card-src.is-empty').length === 4 &&
    twoParts('.card-src').every(slot => slot.textContent === '') &&
    twoPart('.place-card.ten .card-src.right').classList.contains('is-implicit') === (Math.abs(sampleB) < 10),
    '两位数加减标完后只影响原算式，小算式还没有数字');
  twoPart('#two-reset').click();
  check(twoPart('#two-board').dataset.phase === 'mark' && !twoTags().length &&
    !wirePaths('one').length && twoLayout() === initialTwoLayout, '两位数加减重置回到标记前');
  dragBetween(twoPart('[data-stamp="ten"]'), twoPart('.two-digit-wrap[data-digit="a-ten"]'));
  check(twoTags().length === 1 && twoTags()[0] === '十位', '两位数加减可拖印章到数字');
  dragBetween(twoPart('[data-stamp="ten"]'), twoPart('.two-digit-wrap[data-digit="a-one"]'));
  check(twoTags().length === 1 && twoTags()[0] === '十位' &&
    twoPart('.two-digit-wrap[data-digit="a-one"]').hasAttribute('data-answer-shake') &&
    !twoPart('.two-digit[data-digit="a-one"]').classList.contains('is-marked'),
    '两位数加减印章拖错位置时对应数字抖动且不标记');
  twoPart('#two-reset').click();

  for (let i = 0; i < 2; i++) {
    twoPart(`[data-problem="${i}"]`).click();
    const [a, b] = twoProblem();
    check((i === 0) === (b > 0) && twoPart(`[data-problem="${i}"]`).getAttribute('aria-pressed') === 'true',
      '两位数加减题签可切换');
    markAllTwo();
    check(twoPart('#two-board').dataset.phase === 'step' && twoLayout() === initialTwoLayout &&
      twoPart('.place-card.is-active').dataset.place === 'one' && twoPart('#two-go').textContent === '▶ 算个位' &&
      !twoPart('#two-go').disabled && twoParts('.card-src.is-empty').length === 4,
      '两位数加减两题都能进入计算');
  }
  twoPart('[data-problem="0"]').click();
  check(twoProblem()[1] > 0 && twoPart('#two-board').dataset.phase === 'mark' && !twoTags().length,
    '两位数加减切回加法重新开始标记');

  const [plusA, plusB] = findTwo((a, b) => b > 0);
  markAllTwo();
  const beforePlus = twoLayout();
  twoPart('#two-go').click();
  check(twoPart('#two-go').disabled && wirePaths('one').length === 1 &&
    twoParts('#two-wires path.wire-halo').length === 1, '两位数加减先画出个位第一个数字的引线');
  await flushAnimations(() => twoParts('.teaching-wire-flight').length === 1);
  const dropTiming = twoPart('.teaching-wire-flight').getAnimations()[0]?.effect.getTiming();
  check(wirePaths('one').length === 1 && twoPart('.teaching-wire-flight').textContent.trim() === String(plusA % 10) &&
    dropTiming && dropTiming.duration === 1400 && dropTiming.easing === 'ease-in-out',
    '两位数加减个位第一个数字先沿箭头落向小算式空格 ' + plusA + ' / ' + plusB);
  await flushAnimations(() => {
    const card = twoPart('.place-card.one');
    return card.querySelector('.card-src.left').textContent === String(plusA % 10) &&
      card.querySelector('.card-src.right').textContent === '' && wirePaths('one').length === 2;
  });
  check(!twoPart('.place-card.one .card-src.left').classList.contains('is-empty') &&
    twoPart('.place-card.one .card-src.left').textContent === String(plusA % 10) &&
    twoPart('.place-card.one .card-src.right').textContent === '' &&
    twoPart('.place-card.one .card-src.right').classList.contains('is-empty') &&
    wirePaths('one').length === 2, '两位数加减第一个数字落位后填入第一个空格 ' + plusA + ' / ' + plusB);
  await finishPlace('one', 2, plusA, plusB);
  check(twoPart('.place-card.ten.is-active') && twoPart('#two-go').textContent === '▶ 算十位' &&
    !twoPart('#two-go').disabled && twoPart('.result-digit[data-result="ten"]').textContent === '?' &&
    twoLayout() === beforePlus, '两位数加减个位算完再算十位');
  const tenInputs = Math.abs(plusB) < 10 ? 1 : 2;
  twoPart('#two-go').click();
  check(wirePaths('ten').length === 1 && twoPart('.place-card.ten .card-src.left').textContent === '',
    '两位数加减十位先画第一个数字的引线');
  await flushAnimations(() => twoParts('.teaching-wire-flight').length === 1);
  check(wirePaths('ten').length === 1 &&
    twoPart('.teaching-wire-flight').textContent.trim() === String(Math.floor(plusA / 10)),
    '两位数加减十位先落第一个数字 ' + plusA + ' / ' + plusB);
  await finishPlace('ten', tenInputs, plusA, plusB);
  await flushAnimations(() => twoPart('#two-board').dataset.phase === 'done' && twoPart('#two-go').textContent === '✓');
  check(twoPart('#two-go').disabled && twoPart('#two-next').classList.contains('ui-button--primary') &&
    twoParts('.result-digit').map(el => el.textContent).join('') === String(plusA + plusB) &&
    twoPart('#two-total').textContent.replace(/\s+/g, '').endsWith('=' + (plusA + plusB)) &&
    wirePaths('one').length === 3 && wirePaths('ten').length === tenInputs + 1 &&
    twoLayout() === beforePlus, '两位数加减加法完成 ' + plusA + ' + ' + plusB);

  const [minusA, minusB] = findTwo((a, b) => b < 0);
  markAllTwo();
  twoPart('#two-go').click();
  await finishPlace('one', 2, minusA, minusB);
  const minusTenInputs = Math.abs(minusB) < 10 ? 1 : 2;
  twoPart('#two-go').click();
  await finishPlace('ten', minusTenInputs, minusA, minusB);
  await flushAnimations(() => twoPart('#two-board').dataset.phase === 'done' && twoPart('#two-go').textContent === '✓');
  check(twoParts('.result-digit').map(el => el.textContent).join('') === String(minusA + minusB) &&
    wirePaths('one').length === 3 && wirePaths('ten').length === minusTenInputs + 1,
    '两位数加减减法完成 ' + minusA + ' ' + minusB);

  const [shortA, shortB] = findTwo((a, b) => Math.abs(b) < 10);
  check(twoDigits().length === 3 && twoDigitDigits(shortA, shortB).every(digit => digit.key !== 'b-ten'),
    '两位数加减一位数只标三个数字');
  markAllTwo();
  check(twoParts('.card-src.is-empty').length === 4 &&
    twoPart('.place-card.ten .card-src.right').textContent === '' &&
    twoParts('.card-src.is-implicit').length === 1, '两位数加减一位数标记后小算式仍为空');
  twoPart('#two-go').click();
  await finishPlace('one', 2, shortA, shortB);
  check(twoPart('.place-card.ten .card-src.right').textContent === '', '两位数加减十位开始前一位数不提前出现');
  twoPart('#two-go').click();
  check(wirePaths('ten').length === 1, '两位数加减一位数十位只从原算式的一个数字引线');
  await flushAnimations(() => twoParts('.teaching-wire-flight').length === 1);
  check(twoPart('.teaching-wire-flight').textContent.trim() === String(Math.floor(shortA / 10)),
    '两位数加减一位数十位只落原算式的一个数字');
  await finishPlace('ten', 1, shortA, shortB);
  check(twoPart('.place-card.ten .card-src.right').textContent === '0' &&
    twoPart('.place-card.ten .card-src.right').classList.contains('is-implicit'),
    '两位数加减一位数十位按 0 参与');
  await flushAnimations(() => twoPart('#two-board').dataset.phase === 'done' && twoPart('#two-go').textContent === '✓');
  check(twoParts('.result-digit').map(el => el.textContent).join('') === String(shortA + shortB) &&
    wirePaths('one').length === 3 && wirePaths('ten').length === 2,
    '两位数加减一位数完成 ' + shortA + ' ' + shortB);

  twoPart('#two-shuffle').click();
  const [dragA, dragB] = findTwo((a, b) => b > 0 && b >= 10 && a % 10 !== b % 10);
  markAllTwo();
  const dragCard = place => twoPart(`.place-card[data-place="${place}"]`);
  const dragSlot = (place, side) => dragCard(place).querySelector(`.card-src.${side}`);
  const pointerAt = (type, node, x, y) => node.dispatchEvent(new PointerEvent(type, {
    bubbles: true, composed: true, isPrimary: true, button: 0, clientX: x, clientY: y
  }));
  const ghostSource = twoPart('.two-digit[data-digit="a-one"]');
  const sourceBox = ghostSource.getBoundingClientRect();
  const targetBox = dragSlot('one', 'left').getBoundingClientRect();
  const gx = targetBox.left + targetBox.width / 2;
  const gy = targetBox.top + targetBox.height / 2;
  pointerAt('pointerdown', ghostSource, sourceBox.left + sourceBox.width / 2, sourceBox.top + sourceBox.height / 2);
  pointerAt('pointermove', two, gx, gy);
  const ghostRect = two.querySelector('.study-drag-ghost')?.getBoundingClientRect();
  check(ghostRect && Math.abs(ghostRect.left + ghostRect.width / 2 - gx) <= 1 &&
    Math.abs(ghostRect.top + ghostRect.height / 2 - gy) <= 1, '两位数加减拖影中心跟随指针');
  pointerAt('pointercancel', two, gx, gy);
  two.dispatchEvent(new MouseEvent('click', {bubbles: true, composed: true, detail: 1}));
  check(twoPart('.two-digit[data-digit="a-one"]').hasAttribute('data-drag') &&
    twoPart('.two-digit[data-digit="b-one"]').hasAttribute('data-drag') &&
    !twoPart('.two-digit[data-digit="a-ten"]').hasAttribute('data-drag') &&
    !twoPart('.two-digit[data-digit="b-ten"]').hasAttribute('data-drag') &&
    dragSlot('one', 'left').hasAttribute('data-drop') && dragSlot('ten', 'left').hasAttribute('data-drop') &&
    twoPart('.result-digit[data-result="one"]').hasAttribute('data-drop'),
    '两位数加减当前数位来源数字可拖到空格和得数位');
  dragBetween(twoPart('.two-digit[data-digit="a-one"]'), dragSlot('ten', 'left'));
  check(dragSlot('ten', 'left').hasAttribute('data-answer-shake') &&
    dragSlot('ten', 'left').textContent === '' && dragSlot('ten', 'left').classList.contains('is-empty') &&
    dragSlot('one', 'left').textContent === '' && !wirePaths('one').length &&
    !dragCard('one').classList.contains('is-done'), '两位数加减来源数字拖错数位时对应位置抖动');
  dragBetween(twoPart('.two-digit[data-digit="a-one"]'), dragSlot('one', 'right'));
  check(dragSlot('one', 'right').textContent === String(dragA % 10) &&
    !dragSlot('one', 'right').classList.contains('is-empty') &&
    dragSlot('one', 'left').classList.contains('is-empty') &&
    wirePaths('one').length === 1 && dragCard('one').querySelector('.card-result').textContent === '?' &&
    !twoPart('.two-digit[data-digit="a-one"]').hasAttribute('data-drag') &&
    twoPart('.two-digit[data-digit="b-one"]').hasAttribute('data-drag') &&
    !twoPart('.teaching-wire-flight'), '两位数加法来源数字可拖到分步算式的任一空位');
  dragBetween(twoPart('.two-digit[data-digit="b-one"]'), dragSlot('one', 'right'));
  check(dragSlot('one', 'right').hasAttribute('data-answer-shake') &&
    dragSlot('one', 'right').textContent === String(dragA % 10) &&
    dragSlot('one', 'left').classList.contains('is-empty') &&
    wirePaths('one').length === 1, '两位数加减拖到已填的空格抖动且不覆盖');
  dragBetween(twoPart('.two-digit[data-digit="b-one"]'), dragSlot('one', 'left'));
  const dragResult = String(dragA % 10 + Math.abs(dragB) % 10);
  check(dragSlot('one', 'left').textContent === String(Math.abs(dragB) % 10) &&
    dragSlot('one', 'right').textContent === String(dragA % 10) &&
    dragCard('one').querySelector('.card-result').textContent === dragResult &&
    dragCard('one').classList.contains('is-done') &&
    wirePaths('one').length === 2 && !twoPart('.teaching-wire-flight') && !twoPart('.teaching-number-merge') &&
    dragCard('one').querySelector('.card-result').hasAttribute('data-drag') &&
    twoPart('.result-digit[data-result="one"]').textContent === '?' &&
    twoPart('.result-digit[data-result="one"]').hasAttribute('data-drop'),
    '两位数加法交换两个来源位置仍直接显示结果');
  dragBetween(dragCard('one').querySelector('.card-result'), twoPart('.result-digit[data-result="ten"]'));
  check(twoPart('.result-digit[data-result="ten"]').hasAttribute('data-answer-shake') &&
    !twoPart('.result-digit[data-result="one"]').classList.contains('is-done') &&
    twoPart('.result-digit[data-result="one"]').textContent === '?' &&
    dragCard('one').querySelector('.card-result').hasAttribute('data-drag') &&
    wirePaths('one').length === 2, '两位数加减结果拖错数位时对应得数位抖动');
  dragBetween(dragCard('one').querySelector('.card-result'), twoPart('.result-digit[data-result="one"]'));
  check(twoPart('.result-digit[data-result="one"]').textContent === dragResult &&
    twoPart('.result-digit[data-result="one"]').classList.contains('is-done') &&
    wirePaths('one').length === 3 && twoPart('.place-card.is-active').dataset.place === 'ten' &&
    twoPart('.two-digit[data-digit="a-ten"]').hasAttribute('data-drag') &&
    !dragCard('one').querySelector('.card-result').hasAttribute('data-drag') &&
    !twoPart('.teaching-wire-flight'), '两位数加减手动把结果拖到得数位');
  await flushAnimations(() => twoPart('#two-go').textContent === '▶ 算十位' && !twoPart('#two-go').disabled);
  twoPart('#two-reset').click();
  check(twoPart('#two-board').dataset.phase === 'mark' && !twoTags().length && !wirePaths('one').length,
    '两位数加减重置回到标记前');
  markAllTwo();
  dragBetween(twoPart('.two-digit[data-digit="a-one"]'), dragSlot('one', 'left'));
  twoPart('#two-go').click();
  await flushAnimations(() => twoPart('.teaching-wire-flight'));
  check(twoPart('.teaching-wire-flight').textContent.trim() === String(Math.abs(dragB) % 10) &&
    dragSlot('one', 'left').textContent === String(dragA % 10),
    '两位数加减手动拖一个数字后演示只搬剩余数字');
  await flushAnimations(() => twoPart('.result-digit[data-result="one"]').classList.contains('is-done') &&
    twoPart('#two-go').textContent === '▶ 算十位' && !twoPart('#two-go').disabled);
  check(twoPart('.result-digit[data-result="one"]').textContent === dragResult &&
    wirePaths('one').length === 3 && twoPart('.place-card.is-active').dataset.place === 'ten',
    '两位数加减手动与演示混用完成个位');

  twoPart('#two-shuffle').click();
  markAllTwo();
  twoPart('#two-go').click();
  await flushAnimations(() => twoParts('.teaching-wire-flight').length === 1);
  check(twoPart('#two-go').disabled && wirePaths('one').length === 1 &&
    twoParts('.teaching-wire-flight').length === 1, '两位数加减落位动画进行中');
  twoPart('#two-reset').click();
  check(!wirePaths('one').length && !wirePaths('ten').length && !twoParts('.teaching-wire-flight').length &&
    twoPart('#two-board').dataset.phase === 'mark' && !twoTags().length &&
    twoParts('.card-src.is-empty').length === 4 && twoLayout() === initialTwoLayout,
    '两位数加减重置取消落位回到标记');
  markAllTwo();
  twoPart('#two-go').click();
  await flushAnimations(() => twoPart('.teaching-wire-flight'));
  await visit('addsub');
  await delay(10);
  check(!twoPart('.teaching-wire-flight') && !twoPart('#two-go').disabled &&
    twoPart('#two-board').dataset.phase === 'step' && twoPart('.place-card.one.is-active'),
    '两位数加减切页中断动画');
  await visit('twoDigitAddSub');
  check(twoProblem()[1] > 0 && twoPart('[data-problem="0"]').getAttribute('aria-pressed') === 'true' &&
    twoPart('#two-board').dataset.phase === 'mark' && !twoTags().length && !wirePaths('one').length &&
    twoLayout() === initialTwoLayout, '两位数加减返回重新开始');

  const hundred = await visit('hundredMath');
  const hundredPart = selector => hundred.querySelector(selector);
  const switchLevel = level => hundredPart(`[data-level="${level}"]`).click();
  const boardLayout = () => [...hundred.querySelectorAll('#hundred-total, .math-zone, .vertical-math, .actions button')]
    .map(el => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight].join(',')).join('|');
  const exampleLabels = () => [...hundred.querySelectorAll('[data-example]')].map(button => button.textContent);
  function freshExamples(previous) {
    const labels = exampleLabels();
    check(labels.length === 10 && new Set(labels).size === 10 &&
      labels.every(label => !previous.includes(label)), '同组及相邻两组不重复');
    check(hundredPart('[data-example="0"][aria-pressed="true"]') && hundredPart('.operand'), '新组从首题的完整算式开始');
    return labels;
  }
  for (const level of hundredLessons.keys()) {
    if (level) switchLevel(level);
    const labels = freshExamples([]);
    const problems = labels.map(label => {
      const [, a, op, b] = label.match(/^(\d+)([+−])(\d+)$/);
      return [Number(a), op === '+' ? Number(b) : -Number(b)];
    });
    if (level === 0) {
      for (let i = 0; i < problems.length; i += 2) {
        const [a, b] = problems[i];
        check(a === problems[i + 1][0] && b * 10 === problems[i + 1][1], '几和几十成对对照');
      }
    }
    if (level === 1) {
      check(problems.slice(0, 8).every(([, b]) => Math.abs(b) < 10) &&
        problems[8][1] >= 10 && problems[9][1] <= -10, '进位和退位最后两题为两位数加减');
    }
    for (const [i, [a, b]] of problems.entries()) {
      const units = a % 10 + b % 10;
      check(a + b >= 10 && a + b <= 99 && (units < 0 || units >= 10) === (level === 1 || (level === 2 && i >= 4)),
        '随机例题符合当前进退位要求');
      hundredPart(`[data-example="${i}"]`).click();
      function checkRows(value) {
        const visibleDots = selector => [...hundred.querySelectorAll(selector)]
          .filter(dot => getComputedStyle(dot).visibility === 'visible').length;
        const remaining = Math.abs(a + b - value);
        const lower = b < 0 ? -b : remaining;
        if (b < 0) {
          const dots = [...hundred.querySelectorAll('.pending .ten-dot')];
          const empty = dots.filter(dot => getComputedStyle(dot).outlineStyle === 'dashed');
          check(empty.length === remaining && empty.every(dot =>
            getComputedStyle(dot).backgroundColor === 'rgba(0, 0, 0, 0)') &&
            dots.filter(dot => getComputedStyle(dot).backgroundColor !== 'rgba(0, 0, 0, 0)').length === a - value,
            '减数空圈逐个填实，换步后保留已减掉的圆点');
        }
        check(visibleDots('.ten .ten-dot, .one .ten-dot') === value &&
          visibleDots('.pending[data-unit="ten"] .ten-dot') === Math.floor(lower / 10) * 10 &&
          visibleDots('.pending[data-unit="one"] .ten-dot') === lower % 10 &&
          Number(hundredPart('.row-value').textContent) === value &&
          Number(hundredPart('.row-value span').textContent) === lower,
          '上下排圆点与各自标注的数量相符');
      }
      const operands = [...hundred.querySelectorAll('.operand')];
      const rowLabels = [...hundred.querySelectorAll('.row-value')].map(el => el.textContent);
      check(operands.length === 2 && rowLabels[0] === String(a) &&
        rowLabels[1] === (b > 0 ? '＋' : '−') + Math.abs(b) &&
        !hundredPart('[data-drag], [data-drop], .move-group, .target, #hundred-total u') &&
        hundredPart('#hundred-go').textContent.includes('开始演示'), '开场只展示两数和运算符');
      for (const [row, operand] of operands.entries()) {
        const dots = [...operand.querySelectorAll('.ten-dot')];
        const hollow = row === 1 && b < 0;
        check(dots.length === (row ? Math.abs(b) : a) && dots.every(dot => {
          const style = getComputedStyle(dot);
          return style.visibility === 'visible' && (style.outlineStyle === 'dashed') === hollow &&
            (style.backgroundColor === 'rgba(0, 0, 0, 0)') === hollow;
        }), '开场完整显示两个数，仅减数使用虚线空圆');
      }
      const labelsOnLeft = () => [...hundred.querySelectorAll('.row-value')].every(label => {
        const number = label.getBoundingClientRect();
        const box = label.nextElementSibling.getBoundingClientRect();
        return number.right < box.left && Math.abs(number.top + number.height / 2 - box.top - box.height / 2) < 1;
      });
      check(labelsOnLeft(), '开场数字在对应圆点框左侧居中');
      const startTop = hundredPart('#hundred-go').offsetTop;
      hundredPart('#hundred-go').click();
      check(hundredPart('#hundred-go').offsetTop === startTop, '进入分步演示时按钮位置稳定');
      const frames = hundredSteps(a, b);
      const layout = boardLayout();
      for (const step of frames) {
        check(labelsOnLeft(), '演示中数字保持在对应数位框左侧居中');
        check(!hundredPart('.hundred-steps') && !hundredPart('.ten').textContent.trim() &&
          !hundredPart('.one').textContent.trim(), '数位区只显示教具，省去底部步骤文字');
        check(hundredPart('.tray strong')?.textContent === (b > 0 ? '＋' : '−') && boardLayout() === layout,
          '换十及完成时保留操作区，数位框和按钮位置不变');
        checkRows(step.tens * 10 + step.ones);
        if (level === 1 && i >= 8 && step.from) {
          const tenStep = !step.exchange && (step.from === 'ten' || step.to === 'ten');
          const marked = [...hundred.querySelectorAll('#hundred-total u')].map(el => el.textContent).join('');
          check(marked === [a, Math.abs(b)].map(n => tenStep ? Math.floor(n / 10) : n % 10).join('') &&
            hundredPart('#hundred-total').textContent.endsWith(tenStep ? '?' + step.ones : '??'),
            '先标个位，换算后保留个位答案再标十位');
          if (step.exchange) {
            hundredPart('#hundred-go').click();
            const moving = [...hundred.querySelectorAll('.ten-dot-moving')];
            check(moving.length === 10 && moving.every(dot => dot.getAnimations().length === 1),
              '合十与拆十同步移动十颗圆点');
            moving.forEach(dot => dot.getAnimations()[0].finish());
            await delay(10);
            check(!hundredPart('.ten-dot-moving') && !hundredPart('#hundred-go').disabled &&
              boardLayout() === layout, '换算结束后原位进入下一步');
            continue;
          }
        }
        const tens = hundred.querySelectorAll('.ten .piece:not(.target .piece)').length;
        const ones = hundred.querySelectorAll('.one .piece:not(.target .piece)').length;
        check(tens === step.tens && ones === step.ones, '十位与个位教具同步');
        const bundles = hundred.querySelectorAll('.bundles .place-tray');
        check([...bundles].every(tray => tray.querySelectorAll('.ten-dot').length === 10 &&
          tray.querySelector('.place-outline') && getComputedStyle(tray).gridTemplateColumns.split(' ').length === 5),
          '十位每组十颗圆点，排成两行并圈起');
        // 落点是空框。只检查实际的十，避免有 DOM 却没有画出圆点。
        const actualTens = hundred.querySelectorAll('.ten .place-tray:not(.target .place-tray)');
        check(actualTens.length === tens, '十位与圆点组数相等');
        for (const tray of actualTens) {
          const dots = tray.querySelectorAll('.ten-dot.green');
          const outline = tray.querySelector('.place-outline');
          check(outline.offsetWidth > 0 && outline.offsetHeight > 0 &&
            getComputedStyle(outline).borderStyle === 'dashed', '十位虚线框有尺寸');
          check(dots.length === 10 && [...dots].every(dot =>
            dot.offsetWidth > 0 && dot.offsetHeight > 0 && getComputedStyle(dot).visibility === 'visible') &&
            dots[0].offsetTop === dots[4].offsetTop && dots[5].offsetTop > dots[0].offsetTop,
            '十位每组实际显示两排各五颗绿点');
        }
        if (step.from) {
          const moves = step.exchange ? 1 : step.count;
          for (let n = 0; n < moves; n++) {
            const source = hundredPart('[data-drag]');
            const target = hundredPart('[data-drop]');
            check(source.closest('.' + step.from) && target.matches('.' + step.to), '按正确数位搬移');
            const ten = step.exchange || step.from === 'ten' || step.to === 'ten';
            check(source.querySelectorAll('.ten-dot').length === (ten ? 10 : 1), '一次只拖一个一或一个十');
            if (step.from === 'ten' && step.to === 'tray') {
              const holes = target.querySelectorAll('.target .piece:not(.filled) .ten-dot');
              check(holes.length === (moves - n) * 10 && [...holes].every(dot => {
                const style = getComputedStyle(dot);
                return style.visibility === 'visible' && style.outlineStyle === 'dashed' &&
                  style.backgroundColor === 'rgba(0, 0, 0, 0)';
              }), '减整十时每个未填的十位框内有十个透明虚线圆');
            }
            dragBetween(source, target);
            check(boardLayout() === layout, '每次落位都保持布局稳定');
            if (n + 1 < moves) {
              check(hundred.querySelectorAll('[data-drag]').length === moves - n - 1 &&
                hundred.querySelectorAll('.target .filled').length === n + 1, '落位后保留已搬数量');
              checkRows(step.tens * 10 + step.ones + Math.sign(b) * (n + 1) * (ten ? 10 : 1));
              const place = ten ? 'ten' : 'one';
              const value = (ten ? step.tens : step.ones) + (step.from === 'tray' ? 1 : -1) * (n + 1);
              check(Number(hundredPart('.' + place).getAttribute('aria-label').match(/\d+/)[0]) === value,
                '每落一颗或一组同步更新数位');
            }
          }
        }
      }
      check(hundredPart('#hundred-total').textContent.endsWith('= ' + (a + b)) &&
        !hundredPart('[data-drag]') && hundredPart('#hundred-go').disabled &&
        hundredPart('#hundred-go').textContent === '✓', '加减讲台完成 ' + a + ' / ' + b);
      if (level === 2) check(hundredPart('.result-line').textContent === String(a + b), '竖式结果对齐');
    }
    hundredPart('#hundred-next').click();
    const afterLast = freshExamples(labels);
    hundredPart('#hundred-shuffle').click();
    const shuffled = freshExamples(afterLast);
    switchLevel((level + 1) % 3);
    switchLevel(level);
    freshExamples(shuffled);
  }
  switchLevel(1);
  hundredPart('[data-example="9"]').click();
  hundredPart('#hundred-go').click();
  hundredPart('#hundred-go').click();
  const splitting = [...hundred.querySelectorAll('.ten-dot-moving')];
  hundredPart('#hundred-reset').click();
  await delay(10);
  check(splitting.length === 10 && splitting.every(dot => !dot.getAnimations().length) &&
    hundredPart('#hundred-go').textContent.includes('开始演示'), '拆十中重置清理动画并恢复起点');
  const beforeReset = exampleLabels();
  const multiple = beforeReset.findIndex(text => /[+][3-9]$/.test(text));
  hundredPart(`[data-example="${multiple}"]`).click();
  hundredPart('#hundred-go').click();
  const unitCount = hundred.querySelectorAll('[data-drag]').length;
  dragBetween(hundredPart('[data-drag]'), hundredPart('[data-drop]'));
  hundredPart('#hundred-go').click();
  check(hundred.querySelectorAll('.ten-dot-moving').length === 1 && hundredPart('.ten-dot-moving.blue') &&
    hundredPart('#hundred-go').textContent.includes(String(unitCount - 1)), '手动后从剩余圆点逐颗演示');
  hundredPart('#hundred-reset').click();
  hundredPart('#hundred-go').click();
  hundredPart('[data-drag]').click();
  check(hundredPart('.ten-dot-moving') && hundredPart('#hundred-go').disabled, '点击播放步骤，避免重复搬点');
  hundredPart('#hundred-reset').click();
  check(!hundredPart('.ten-dot-moving') && !hundredPart('#hundred-go').disabled &&
    exampleLabels().join() === beforeReset.join(), '重置取消当前动画并保留原题');
  switchLevel(0);
  hundredPart('[data-example="1"]').click();
  hundredPart('#hundred-go').click();
  hundredPart('#hundred-go').click();
  check(hundred.querySelectorAll('.ten-dot-moving').length === 1 &&
    hundred.querySelectorAll('.place-tray.ten-dot-moving .green').length === 10, '十位每次带框搬一整组');
  await visit('addsub');
  await delay(10);
  check(!hundredPart('.ten-dot-moving') && !hundredPart('#hundred-go').disabled, '切页中断讲解');

  await visit('hundredMath');
  check(hundredPart('[data-level="0"][aria-pressed="true"]'), '返回讲台保持当前小节');
  switchLevel(1);
  freshExamples(beforeReset);

  // 补上缺的数讲台
  let missing = await visit('missingNumber');
  const missingRemount = async () => {
    await visit('addsub');
    const host = mounted.get('missingNumber');
    if (host) {
      host.host.remove();
      mounted.delete('missingNumber');
    }
    return visit('missingNumber');
  };
  const missingRoundLevels = [1, 1, 1, 2, 2, 1, 1, 1, 2, 2];
  const missingRoundForms = ['add-first', 'add-second', 'sub-subtrahend', 'sub-minuend', 'sub-minuend', 'add-first', 'add-second', 'sub-subtrahend', 'sub-minuend', 'sub-minuend'];
  const missingRoundKeys = new Set();
  const missingRoundFirsts = new Set();
  for (let round = 0; round < 80; round++) {
    const specs = missingRound();
    const items = specs.map(spec => missingProblem(spec.form, spec.b, spec.c, spec.level));
    check(specs.length === 10 && specs.map(spec => spec.level).join() === missingRoundLevels.join() &&
      specs.map(spec => spec.form).join() === missingRoundForms.join(), '补上缺的数第一轮结构');
    check(items.every(item => {
      const numbers = item.tokens.filter(value => /^\d+$/.test(value)).map(Number);
      const okMath = item.form === 'sub-minuend' ? item.b + item.c === item.answer : item.answer + item.b === item.c;
      return okMath && item.answer > 0 && item.answer <= 10 && item.whole > 0 && item.whole <= 10 &&
        item.left > 0 && item.left <= 10 && item.right > 0 && item.right <= 10 && item.tokens.length === 5 &&
        item.tokens.filter(value => value === '?').length === 1 && numbers.every(value => value <= 10) &&
        item.newEq[item.newResultIdx] === '□';
    }), '补上缺的数第一轮数值范围');
    const bond = index => `${items[index].whole}/${items[index].left}/${items[index].right}`;
    check(bond(0) === bond(1) && bond(1) === bond(2) && bond(5) === bond(6) && bond(6) === bond(7),
      '补上缺的数两次藏一份的三题共用一张图');
    check(items[3].whole === items[4].whole && items[3].left === items[4].right && items[3].right === items[4].left &&
      items[3].left !== items[3].right, '补上缺的数第一组藏总数两题左右互换');
    check(items[8].whole === items[9].whole && items[8].left === items[9].right && items[8].right === items[9].left &&
      items[8].left !== items[8].right, '补上缺的数第二组藏总数两题左右互换');
    check(items[0].whole >= 5 && items[0].whole <= 10 && items[3].whole >= 5 && items[3].whole <= 10 &&
      items[5].whole >= 5 && items[5].whole <= 10 && items[8].whole >= 5 && items[8].whole <= 10 &&
      items.every(item => item.left >= 2 && item.right >= 2), '补上缺的数 10 以内数域与份数下限');
    missingRoundKeys.add(specs.map(spec => `${spec.form}|${spec.b}|${spec.c}`).join(';'));
    missingRoundFirsts.add(items[0].tokens.join(' '));
  }
  check(missingRoundKeys.size >= 60 && missingRoundFirsts.size >= 8, '补上缺的数第一轮每次进入随机生成');
  const missingFreshFirsts = new Set();
  for (let i = 0; i < 6; i++) {
    missing = await missingRemount();
    missingFreshFirsts.add([...missing.querySelectorAll('#missing-tokens .missing-token')].map(token => token.textContent).join(' '));
  }
  check(missingFreshFirsts.size >= 2, '补上缺的数重新进入第一题随机');
  const originalMissingRandomForRound = missingRandom;
  const stubMissingLegacyRound = () => {
    const values = [0.7, 0.4, 0.2, 0.7, 0.5, 0.3, 0, 0.2];
    missingRandom = () => values.length ? values.shift() : 0;
  };
  stubMissingLegacyRound();
  const missingLegacyRound = missingRound();
  check(missingLegacyRound.map(spec => missingProblem(spec.form, spec.b, spec.c).tokens.join(' ')).join('|') ===
    '? + 4 = 9|4 + ? = 9|9 − ? = 4|? − 3 = 6|? − 6 = 3|? + 3 = 8|3 + ? = 8|8 − ? = 3|? − 2 = 4|? − 4 = 2' &&
    missingLegacyRound.map(spec => missingProblem(spec.form, spec.b, spec.c).answer).join() === '5,5,5,9,9,5,5,5,6,6',
    '补上缺的数固定随机序列复现第一轮');
  stubMissingLegacyRound();
  try {
    missing = await missingRemount();
  } finally {
    missingRandom = originalMissingRandomForRound;
  }
  const missingForms = {1: ['add-first', 'add-second', 'sub-subtrahend'], 2: ['sub-minuend']};
  for (let level = 1; level <= 2; level++) {
    for (let round = 0; round < 40; round++) {
      const spec = makeMissingRandom(level);
      const item = missingProblem(spec.form, spec.b, spec.c);
      const numbers = item.tokens.filter(value => /^\d+$/.test(value)).map(Number);
      const okMath = item.form === 'sub-minuend' ? item.b + item.c === item.answer : item.answer + item.b === item.c;
      check(missingForms[level].includes(item.form) && okMath && item.answer > 0 && item.answer <= 10 &&
        item.whole <= 10 && item.left <= 10 && item.right <= 10 && item.tokens.length === 5 &&
        item.tokens.filter(value => value === '?').length === 1 && numbers.every(value => value <= 10) &&
        item.newEq[item.newResultIdx] === '□' &&
        item.phrases.check.includes(String(item.answer)) && !item.phrases.move2.includes(String(item.answer)),
        '补上缺的数随机题 ' + level);
    }
  }
  const missingBoundProbe = missingProblem('add-first', 2, 10);
  check(missingBoundProbe.tokens.join(' ') === '? + 2 = 10' && missingBoundProbe.answer === 8 && missingBoundProbe.left === 8 &&
    missingBoundProbe.newEq.join(' ') === '10 − 2 = □', '补上缺的数 10 以内最大答案 8');
  const missingBoundWhole = missingProblem('sub-minuend', 8, 2);
  check(missingBoundWhole.tokens.join(' ') === '? − 8 = 2' && missingBoundWhole.answer === 10 && missingBoundWhole.whole === 10 &&
    missingBoundWhole.left === 8 && missingBoundWhole.right === 2, '补上缺的数 10 以内最大份数 8');
  let missingOverflow = false;
  try { missingProblem('add-first', 6, 11); } catch (error) { missingOverflow = true; }
  check(missingOverflow, '补上缺的数不再出 10 以上');
  const missingVarBase = missingProblem('add-first', 4, 9);
  const missingVarSet = missingVariants(missingVarBase);
  const missingVarKeys = missingVarSet.map(item => item.key).join('|');
  check(missingVarSet.map(item => item.tokens.join(' ')).join('|') === '? + 4 = 9|4 + ? = 9|9 − ? = 4|? − 5 = 4' &&
    missingVarSet.every(item => item.whole === 9 && item.left === 5 && item.right === 4) &&
    missingVarSet.every(item => missingVariants(item).map(item => item.key).join('|') === missingVarKeys),
    '补上缺的数四个变体共用一张图');
  check(missingVariants(missingProblem('sub-minuend', 3, 6)).map(item => item.tokens.join(' ')).join('|') ===
    '? + 6 = 9|6 + ? = 9|9 − ? = 6|? − 3 = 6' &&
    missingVariants(missingBoundProbe).every(item => item.whole <= 10 && item.left <= 10 && item.right <= 10 && item.answer <= 10),
    '补上缺的数缺总数变体与 10 以内边界');
  const missingAllPhrases = ['add-first', 'add-second', 'sub-subtrahend', 'sub-minuend']
    .map(form => Object.values(missingPhrases(missingProblem(form, 3, 5))).join(' ')).join(' ');
  check(!/整体|部分|未知数|被减数|减数|差|逆运算|互逆|方程|移项|变号/.test(missingAllPhrases),
    '补上缺的数文案无禁用术语');
  check(missingPhrases(missingProblem('sub-subtrahend', 3, 8)).move2 === '那拿走了几颗？' &&
    missingPhrases(missingProblem('add-first', 4, 9)).move2 === '剩下的就是问号那一份。',
    '补上缺的数搬运旁白不报答案');

  const missingPage = () => missing.querySelector('#missing-page');
  const mPart = selector => missing.querySelector(selector);
  const mParts = selector => [...missing.querySelectorAll(selector)];
  const mTokens = () => mParts('#missing-tokens .missing-token');
  const mNewTokens = () => mParts('#missing-new-eq .missing-token');
  const mEqText = () => mTokens().map(token => token.textContent).join(' ');
  const mNewText = () => mNewTokens().map(token => token.textContent).join(' ');
  const mVariants = () => mParts('#missing-variants .missing-variant');
  const mVariantTexts = () => mVariants().map(item => item.textContent).join('|');
  const mActiveVariant = () => mVariants().findIndex(item => item.getAttribute('aria-pressed') === 'true');
  const mPhase = () => missingPage().dataset.phase;
  const mStep = () => missingPage().dataset.step;
  const mSay = () => mPart('#missing-say').textContent;
  const mDiagramLabel = () => mPart('#missing-diagram').getAttribute('aria-label');
  const mDots = selector => mPart(selector).querySelectorAll('.ten-dot').length;
  const waitFor = async (predicate, label, timeout = 12000) => {
    const started = Date.now();
    while (!predicate()) {
      if (Date.now() - started > timeout) throw new Error('等待超时：' + label);
      for (const animation of missing.getAnimations({subtree: true})) {
        try { animation.finish(); } catch (error) {}
      }
      await delay(10);
    }
  };
  // 无头环境下不产生真实帧，用递增时间戳驱动共享搬点函数的 requestAnimationFrame。
  const originalRequestAnimationFrame = window.requestAnimationFrame;
  // 轮询间隔为 10ms，零延迟的两帧会让测试错过 4b 或读取到已经搬完的 4c。
  let missingFrameTime = 0;
  window.requestAnimationFrame = callback => window.setTimeout(() => {
    missingFrameTime += 2000;
    callback(missingFrameTime);
  }, 16);

  check(mStep() === '0' && !mPhase(), '补上缺的数默认第 0 步');
  check(mParts('.missing-step').every(item => item.dataset.state === 'todo') && !missing.querySelector('[aria-current="step"]'),
    '补上缺的数默认步标签');
  check(mTokens().length === 5 && mEqText() === '? + 4 = 9' && mTokens()[0].getAttribute('aria-label') === '问号',
    '补上缺的数默认算式');
  check(mTokens().every(token => token.classList.contains('lecture-number')) &&
    mTokens().filter(token => token.dataset.role === 'op' || token.dataset.role === 'eq')
      .every(token => token.classList.contains('lecture-number--plain')) &&
    ['#missing-whole-number', '#missing-left-number', '#missing-right-number']
      .every(selector => mPart(selector).classList.contains('lecture-number')) &&
    getComputedStyle(mPart('#missing-left-number')).outlineStyle === 'none' &&
    getComputedStyle(mPart('#missing-left-number')).borderTopStyle === 'dashed',
    '补上缺的数数字格接入讲台数字格控件且初始不显示外圈');
  check(mSay().includes('先看这道题') && mDiagramLabel() === '绿框和蓝框，还没有填数' &&
    getComputedStyle(mPart('.missing-new-card')).visibility === 'hidden' && !mPart('#missing-check'),
    '补上缺的数默认图示与旁白');
  check(mDots('#missing-whole-dots') === 9 && mPart('#missing-whole-dots').children.length === 10 &&
    !missing.getElementById('missing-frame-b') && mDots('#missing-left-dots') === 0 && mDots('#missing-right-dots') === 0 &&
    mPart('#missing-next').textContent === '下一步' && mPart('#missing-play').textContent === '连续播放' &&
    mPart('#missing-new').textContent === '换一题', '补上缺的数默认圆点与按钮');
  check(mParts('.missing-part .missing-role-label').map(item => item.textContent).join('|') === '部分|部分' &&
    !mPart('.missing-original .missing-label') && mPart('#missing-tokens').getAttribute('aria-label') === '这道题',
    '补上缺的数分合图标签为部分且原算式卡无小字标题');
  check(Math.abs(parseFloat(getComputedStyle(mPart('.number-bond-branches')).height) - 22) < 0.5 &&
    getComputedStyle(mPart('.missing-whole-quantity .missing-role-label')).marginBlockEnd === '5px' &&
    getComputedStyle(mPart('.missing-part .missing-role-label')).marginBlockStart === '5px',
    '补上缺的数分合图分支与标签间距');
  check(mPart('#missing-page').firstElementChild.classList.contains('missing-variants') &&
    mPart('.missing-variants').children.length === 1 && !mPart('.missing-variants-label') &&
    mPart('#missing-variants').getAttribute('role') === 'group' &&
    mPart('#missing-variants').getAttribute('aria-label') === '同一张图的几种问法' &&
    mVariantTexts() === '? + 4 = 9|4 + ? = 9|9 − ? = 4|? − 5 = 4' && mActiveVariant() === 0 &&
    mVariants().filter(item => item.dataset.active === 'true').length === 1,
    '补上缺的数顶部列出同一张图的四个变体');
  mVariants()[1].click();
  check(mEqText() === '4 + ? = 9' && mStep() === '0' && !mPhase() && mActiveVariant() === 1 &&
    mVariantTexts() === '? + 4 = 9|4 + ? = 9|9 − ? = 4|? − 5 = 4' &&
    mDots('#missing-whole-dots') === 9 && mSay().includes('先看这道题') &&
    mPart('#missing-next').textContent === '下一步', '补上缺的数点顶部变体切换题目');
  mVariants()[3].click();
  check(mEqText() === '? − 5 = 4' && mActiveVariant() === 3 && mStep() === '0' && mPhase() === undefined &&
    mDots('#missing-whole-dots') === 0 && mDots('#missing-left-dots') === 5 && mDots('#missing-right-dots') === 4 &&
    mTokens()[0].getAttribute('aria-label') === '问号' && mTokens()[2].dataset.role === 'part',
    '补上缺的数切到缺总数变体');
  mVariants()[0].click();
  check(mEqText() === '? + 4 = 9' && mStep() === '0' && !mPhase() && mActiveVariant() === 0,
    '补上缺的数切回第一个变体');

  mPart('#missing-next').click();
  check(mStep() === '1' && mParts('.missing-step')[0].dataset.state === 'active' &&
    mSay().includes('又添上 4，变成 9'), '补上缺的数第 1 步');
  mPart('#missing-next').click();
  check(mStep() === '2' && mTokens()[4].dataset.role === 'whole' && mTokens()[0].dataset.role === 'part' &&
    mTokens()[2].dataset.role === 'part' && mSay().includes('等号后面的 9 是合完的总数') &&
    mDiagramLabel() === '绿框是全部，两个蓝框是两份', '补上缺的数第 2 步找全部');
  check(getComputedStyle(mPart('#missing-left-number')).outlineStyle === 'dashed' &&
    getComputedStyle(mPart('#missing-left-number')).borderTopStyle === 'dashed' &&
    !mPart('#missing-right-number').hasAttribute('data-solved') &&
    getComputedStyle(mPart('#missing-right-number')).borderTopStyle === 'dashed' &&
    getComputedStyle(mTokens()[0]).borderTopStyle === 'dashed' &&
    getComputedStyle(mTokens()[0]).color !== getComputedStyle(mTokens()[4]).color,
    '补上缺的数揭晓角色后空白格为彩色虚线并出现外圈');
  mPart('#missing-next').click();
  await waitFor(() => mStep() === '3' && mPart('#missing-whole-number').textContent === '9' &&
    mPart('#missing-left-number').textContent === '?' && mPart('#missing-right-number').textContent === '4' &&
    !mPart('#missing-next').classList.contains('disabled'), '补上缺的数第 1 题第 3 步');
  check(mSay() === '③ 请进框里：绿框里是 9，左边的蓝框是问号，右边的蓝框是 4。',
    '补上缺的数第 3 步旁白按图上位置');
  check(mPart('#missing-whole-number').hasAttribute('data-solved') &&
    mPart('#missing-right-number').hasAttribute('data-solved') &&
    !mPart('#missing-left-number').hasAttribute('data-solved') &&
    getComputedStyle(mPart('#missing-whole-number')).borderTopStyle === 'solid' &&
    getComputedStyle(mPart('#missing-right-number')).borderTopStyle === 'solid' &&
    getComputedStyle(mPart('#missing-left-number')).borderTopStyle === 'dashed' &&
    getComputedStyle(mPart('#missing-left-number')).outlineStyle === 'dashed',
    '补上缺的数第 3 步已知数字落稳后转实线，未知格保留虚线外圈');
  const blueFlight = document.createElement('span');
  blueFlight.className = 'teaching-number-flight';
  mPart('#missing-right-number').appendChild(blueFlight);
  check(getComputedStyle(blueFlight).color === getComputedStyle(mPart('#missing-right-number')).color &&
    getComputedStyle(blueFlight).color === getComputedStyle(mTokens()[2]).color,
    '补上缺的数蓝格飞行副本继承蓝色字色');
  blueFlight.remove();
  mPart('#missing-next').click();
  check(mStep() === '4' && mPhase() === '4a' && mNewText() === '9 − 4 = □' && mEqText() === '? + 4 = 9' &&
    mSay().includes('问号在蓝框') && !mSay().includes('5') && mNewTokens()[4].getAttribute('aria-label') === '方框' &&
    mNewTokens()[4].dataset.role === 'result' && !mNewText().includes('5') && !mDiagramLabel().includes('5'),
    '补上缺的数第 4 步先提问不报答案');
  check(getComputedStyle(mNewTokens()[4]).borderTopStyle === 'dashed' &&
    getComputedStyle(mNewTokens()[4]).boxShadow === 'none',
    '补上缺的数结果格未落位前保持虚线且无柔光');
  check(mNewTokens()[0].dataset.role === 'whole' && mNewTokens()[2].dataset.role === 'part' &&
    getComputedStyle(mNewTokens()[0]).backgroundColor === getComputedStyle(mTokens()[4]).backgroundColor &&
    getComputedStyle(mNewTokens()[0]).color === getComputedStyle(mTokens()[4]).color &&
    getComputedStyle(mNewTokens()[2]).backgroundColor === getComputedStyle(mTokens()[2]).backgroundColor &&
    getComputedStyle(mNewTokens()[2]).color === getComputedStyle(mTokens()[2]).color,
    '补上缺的数新算式数字按整体与部分上色');
  await waitFor(() => mPhase() === '4b', '第 1 题 4b');
  check(mSay() === '这 4 颗是添上的，先放到一边。' && !mSay().includes('5'), '补上缺的数第 4 步第一次搬运旁白');
  await waitFor(() => mPhase() === '4c', '第 1 题 4c');
  check(mDots('#missing-right-dots') === 4 && mDots('#missing-whole-dots') === 5 &&
    mSay() === '剩下的就是问号那一份。' && !mSay().includes('5') &&
    mNewText() === '9 − 4 = □' && mEqText() === '? + 4 = 9' && !mDiagramLabel().includes('5'),
    '补上缺的数第 4 步第二次搬运旁白不报答案');
  await waitFor(() => mPhase() === '4d', '第 1 题 4d');
  check(mNewText() === '9 − 4 = 5' && mNewTokens()[4].hasAttribute('data-solved') && mNewTokens()[4].dataset.role === 'part' &&
    mEqText() === '? + 4 = 9', '补上缺的数第 4 步圆点落稳后揭晓');
  check(getComputedStyle(mNewTokens()[4]).borderTopStyle === 'solid' &&
    getComputedStyle(mNewTokens()[4]).boxShadow === 'none' &&
    !mPart('#missing-left-number').hasAttribute('data-solved') &&
    getComputedStyle(mPart('#missing-left-number')).borderTopStyle === 'dashed',
    '补上缺的数新算式结果先转实线且无柔光，分合图目标等待落位');
  await waitFor(() => mPhase() === '4e', '第 1 题 4e');
  check(mNewText() === '9 − 4 = 5' && mEqText() === '? + 4 = 9' && mTokens()[0].textContent === '?' &&
    !mTokens()[0].hasAttribute('data-solved') &&
    mPart('#missing-left-number').textContent === '5' && mPart('#missing-left-number').hasAttribute('data-solved') &&
    mDiagramLabel() === '绿框是 9，左边的蓝框是 5，右边的蓝框是 4',
    '补上缺的数先更新分合图再从分合图飞回原式');
  check(getComputedStyle(mPart('#missing-left-number')).borderTopStyle === 'solid' &&
    getComputedStyle(mPart('#missing-left-number')).boxShadow !== 'none' &&
    getComputedStyle(mTokens()[0]).borderTopStyle === 'dashed' &&
    getComputedStyle(mTokens()[0]).boxShadow === 'none',
    '补上缺的数答案落到分合图后仅目标格有柔光，原题仍为虚线');
  await waitFor(() => mTokens()[0].querySelector('.teaching-number-flight'), '原题收到从分合图飞来的数字');
  check(mTokens()[0].hasAttribute('data-unknown') && mTokens()[0].getAttribute('aria-label') === '问号' &&
    !mTokens()[0].hasAttribute('data-solved') &&
    getComputedStyle(mTokens()[0].querySelector('.teaching-number-flight')).color === getComputedStyle(mTokens()[0]).color,
    '补上缺的数飞回原式时数字沿用原式角色色');
  await waitFor(() => mPhase() === 'done', '第 1 题完成');
  check(mEqText() === '5 + 4 = 9' && mTokens()[0].hasAttribute('data-solved') && mTokens()[0].dataset.role === 'part' &&
    mNewTokens()[4].dataset.role === 'part' &&
    getComputedStyle(mTokens()[0]).color === getComputedStyle(mNewTokens()[4]).color &&
    getComputedStyle(mTokens()[0]).color !== getComputedStyle(mTokens()[4]).color &&
    mPart('#missing-left-number').textContent === '5' && mPart('#missing-left-number').hasAttribute('data-solved') &&
    mSay() === '把 5 放回问号里，读一读：5 添上 4，变成 9，对上了！' &&
    mDiagramLabel() === '绿框是 9，左边的蓝框是 5，右边的蓝框是 4' &&
    mDots('#missing-whole-dots') === 0 && mDots('#missing-left-dots') === 5 && mDots('#missing-right-dots') === 4 &&
    mPart('#missing-next').textContent === '从头看' && mPart('#missing-play').textContent === '连续重播' &&
    mParts('.missing-step')[3].dataset.state === 'active', '补上缺的数第 1 题完成态');
  check(getComputedStyle(mTokens()[0]).borderTopStyle === 'solid' &&
    getComputedStyle(mTokens()[0]).boxShadow === 'none' &&
    getComputedStyle(mPart('#missing-left-number')).boxShadow !== 'none',
    '补上缺的数原题回填后转实线，柔光只留在分合图目标格');

  mPart('#missing-play').click();
  check(mPart('#missing-next').classList.contains('disabled') && mPart('#missing-play').classList.contains('disabled') &&
    mPart('#missing-next').getAttribute('aria-disabled') === 'true' && mStep() === '3' && mEqText() === '? + 4 = 9',
    '补上缺的数完成态直接连续重播');
  await waitFor(() => mPhase() === '4a', '连续重播进入第 4 步', 12000);
  await waitFor(() => mPhase() === 'done', '连续重播完成', 12000);
  check(mEqText() === '5 + 4 = 9' && mNewText() === '9 − 4 = 5' &&
    mSay() === '把 5 放回问号里，读一读：5 添上 4，变成 9，对上了！', '补上缺的数同一道题再次完整播完');
  mPart('#missing-next').click();
  check(mStep() === '0' && !mPhase() && mEqText() === '? + 4 = 9' && !mTokens()[0].hasAttribute('data-solved') &&
    getComputedStyle(mPart('.missing-new-card')).visibility === 'hidden' &&
    mPart('#missing-next').textContent === '下一步' && mPart('#missing-play').textContent === '连续播放',
    '补上缺的数从头看只复位当前题');
  check(['#missing-whole-number', '#missing-left-number', '#missing-right-number'].every(selector =>
    mPart(selector).textContent === '' && !mPart(selector).hasAttribute('data-solved') &&
    getComputedStyle(mPart(selector)).borderTopStyle === 'dashed' &&
    getComputedStyle(mPart(selector)).outlineStyle === 'none' &&
    getComputedStyle(mPart(selector)).boxShadow === 'none') &&
    mTokens().filter(token => /^\d$/.test(token.textContent)).every(token =>
      getComputedStyle(token).borderTopStyle === 'solid') &&
    getComputedStyle(mTokens()[0]).borderTopStyle === 'dashed' &&
    getComputedStyle(mTokens()[0]).color !== getComputedStyle(mTokens()[2]).color,
    '补上缺的数重置后与首次展示一致，分合图清空且无外圈或柔光残留');

  mPart('#missing-play').click();
  check(mPart('#missing-next').classList.contains('disabled') && mPart('#missing-play').getAttribute('aria-disabled') === 'true',
    '补上缺的数播放中禁用推进');
  await waitFor(() => mPhase() === '4b', '取消测试进入 4b', 12000);
  await visit('addsub');
  await delay(10);
  await visit('missingNumber');
  check(!missing.querySelector('.ten-dot-moving') && !missing.querySelector('.teaching-number-flight') &&
    mStep() === '0' && !mPhase() && mEqText() === '? + 4 = 9' &&
    !mPart('#missing-next').classList.contains('disabled') && mPart('#missing-next').getAttribute('aria-disabled') === 'false',
    '补上缺的数切页取消播放并复位');

  mPart('#missing-play').click();
  await waitFor(() => mPhase() === '4b', '变体切换取消播放进入 4b', 12000);
  mVariants()[1].click();
  await delay(10);
  check(mEqText() === '4 + ? = 9' && mStep() === '0' && !mPhase() && mActiveVariant() === 1 &&
    !missing.querySelector('.ten-dot-moving') && !missing.querySelector('.teaching-number-flight') &&
    !mPart('#missing-next').classList.contains('disabled') && mPart('#missing-next').getAttribute('aria-disabled') === 'false' &&
    mPart('#missing-play').getAttribute('aria-disabled') === 'false',
    '补上缺的数播放中点变体取消并切换');
  mVariants()[0].click();
  check(mEqText() === '? + 4 = 9' && mStep() === '0' && !mPhase() && mActiveVariant() === 0,
    '补上缺的数播放取消后切回原题');

  for (let i = 0; i < 5; i++) mPart('#missing-new').click();
  check(mVariantTexts() === '? + 3 = 8|3 + ? = 8|8 − ? = 3|? − 5 = 3' && mActiveVariant() === 0,
    '补上缺的数第 6 题顶部四个变体');
  mVariants()[3].click();
  check(mEqText() === '? − 5 = 3' && mStep() === '0' && mActiveVariant() === 3 &&
    mDots('#missing-whole-dots') === 0 && mDots('#missing-left-dots') === 5 && mDots('#missing-right-dots') === 3 &&
    mPart('#missing-whole-number').textContent === '', '补上缺的数第 6 题切到缺总数变体');
  mVariants()[0].click();
  check(mEqText() === '? + 3 = 8' && mStep() === '0' && mActiveVariant() === 0, '补上缺的数第 6 题切回原题');
  const missingTrio = [];
  for (let q = 0; q < 3; q++) {
    mPart('#missing-next').click();
    mPart('#missing-next').click();
    mPart('#missing-next').click();
    await waitFor(() => mStep() === '3' && mPart('#missing-whole-number').textContent === '8' &&
      mPart('#missing-left-number').textContent === '?' && mPart('#missing-right-number').textContent === '3' &&
      !mPart('#missing-next').classList.contains('disabled'), '同图口令 ' + q);
    missingTrio.push({
      eq: mEqText(), say: mSay(),
      left: mPart('#missing-left-number').textContent, right: mPart('#missing-right-number').textContent
    });
    if (q < 2) mPart('#missing-new').click();
  }
  check(missingTrio.map(item => item.eq).join('|') === '? + 3 = 8|3 + ? = 8|8 − ? = 3',
    '补上缺的数第 6～8 题顺序');
  check(missingTrio.every(item => item.say === '③ 请进框里：绿框里是 8，左边的蓝框是问号，右边的蓝框是 3。' &&
    item.left === '?' && item.right === '3'), '补上缺的数第 6～8 题同图口令');

  mPart('#missing-next').click();
  check(mStep() === '4' && mPhase() === '4a' && mEqText() === '8 − ? = 3' && mNewText() === '8 − 3 = □' &&
    mSay() === '问号在蓝框。一共有 8 颗，先找一找还剩几颗？' && !mSay().includes('5') &&
    mNewTokens()[4].getAttribute('aria-label') === '方框' && !mNewText().includes('5') && !mDiagramLabel().includes('5'),
    '补上缺的数第 8 题 4a 提问不报答案');
  await waitFor(() => mPhase() === '4b', '第 8 题 4b');
  check(mSay() === '这 3 颗是留下来的，先放到一边。' && !mSay().includes('5'), '补上缺的数第 8 题 4b');
  await waitFor(() => mPhase() === '4c', '第 8 题 4c');
  check(mDots('#missing-right-dots') === 3 && mDots('#missing-whole-dots') === 5 &&
    mSay() === '那拿走了几颗？' && !mSay().includes('5') && mNewText() === '8 − 3 = □' &&
    mEqText() === '8 − ? = 3' && !mDiagramLabel().includes('5'), '补上缺的数第 8 题 4c 只提问不报答案');
  await waitFor(() => mPhase() === '4d', '第 8 题 4d');
  check(mNewText() === '8 − 3 = 5' && mNewTokens()[4].hasAttribute('data-solved') && mNewTokens()[4].dataset.role === 'part' &&
    mEqText() === '8 − ? = 3', '补上缺的数第 8 题 4d 揭晓');
  await waitFor(() => mPhase() === 'done', '第 8 题完成');
  check(mEqText() === '8 − 5 = 3' && mTokens()[2].hasAttribute('data-solved') && mTokens()[2].dataset.role === 'part' &&
    getComputedStyle(mTokens()[2]).color === getComputedStyle(mNewTokens()[4]).color &&
    mPart('#missing-left-number').textContent === '5' && mPart('#missing-left-number').hasAttribute('data-solved') &&
    mDots('#missing-left-dots') === 5 && mDots('#missing-right-dots') === 3 && mDots('#missing-whole-dots') === 0 &&
    mSay() === '把 5 放回问号里，读一读：8 颗，拿走 5 颗，还剩 3 颗，对上了！' &&
    mDiagramLabel() === '绿框是 8，左边的蓝框是 5，右边的蓝框是 3', '补上缺的数第 8 题完成态');

  mPart('#missing-new').click();
  mPart('#missing-new').click();
  check(mEqText() === '? − 4 = 2' && mStep() === '0' && mDots('#missing-left-dots') === 4 &&
    mDots('#missing-right-dots') === 2 && mDots('#missing-whole-dots') === 0 &&
    mPart('#missing-whole-number').textContent === '', '补上缺的数第 10 题缺总数与托盘圆点');
  mPart('#missing-next').click();
  mPart('#missing-next').click();
  mPart('#missing-next').click();
  await waitFor(() => mStep() === '3' && mPart('#missing-left-number').textContent === '4' &&
    mPart('#missing-right-number').textContent === '2' && mPart('#missing-whole-number').textContent === '?' &&
    !mPart('#missing-next').classList.contains('disabled'), '第 10 题第 3 步');
  check(mSay() === '③ 请进框里：绿框里是问号，左边的蓝框是 4，右边的蓝框是 2。', '补上缺的数第 10 题第 3 步旁白');
  check(mPart('#missing-left-number').hasAttribute('data-solved') &&
    mPart('#missing-right-number').hasAttribute('data-solved') &&
    !mPart('#missing-whole-number').hasAttribute('data-solved') &&
    getComputedStyle(mPart('#missing-left-number')).borderTopStyle === 'solid' &&
    getComputedStyle(mPart('#missing-right-number')).borderTopStyle === 'solid' &&
    getComputedStyle(mPart('#missing-whole-number')).borderTopStyle === 'dashed' &&
    getComputedStyle(mPart('#missing-whole-number')).outlineStyle === 'dashed',
    '补上缺的数求全部：两个蓝格先落位转实线，绿色整体格保留虚线外圈');
  mPart('#missing-next').click();
  check(mPhase() === '4a' && mNewText() === '4 + 2 = □' && mSay().includes('问号在绿框'), '补上缺的数第 10 题 4a');
  check(mNewTokens()[0].dataset.role === 'part' && mNewTokens()[2].dataset.role === 'part' &&
    getComputedStyle(mNewTokens()[0]).backgroundColor === getComputedStyle(mTokens()[2]).backgroundColor &&
    getComputedStyle(mNewTokens()[2]).backgroundColor === getComputedStyle(mTokens()[4]).backgroundColor,
    '补上缺的数缺总数新算式两个数字都是部分色');
  await waitFor(() => mPhase() === '4e', '第 10 题 4e');
  check(mNewText() === '4 + 2 = 6' && mEqText() === '? − 4 = 2' && mTokens()[0].textContent === '?' &&
    !mTokens()[0].hasAttribute('data-solved') &&
    mPart('#missing-whole-number').textContent === '6' && mPart('#missing-whole-number').hasAttribute('data-solved'),
    '补上缺的数缺总数先更新分合图再飞回原式');
  await waitFor(() => mPhase() === 'done', '第 10 题完成', 12000);
  check(mEqText() === '6 − 4 = 2' && mNewText() === '4 + 2 = 6' && mNewTokens()[4].dataset.role === 'whole' &&
    mTokens()[0].dataset.role === 'whole' &&
    getComputedStyle(mTokens()[0]).color === getComputedStyle(mNewTokens()[4]).color &&
    getComputedStyle(mTokens()[0]).color !== getComputedStyle(mTokens()[2]).color &&
    mPart('#missing-whole-number').textContent === '6' && mPart('#missing-whole-number').hasAttribute('data-solved') &&
    mDots('#missing-whole-dots') === 6 && mDots('#missing-left-dots') === 0 && mDots('#missing-right-dots') === 0 &&
    mSay() === '把 6 放回问号里，读一读：6 颗，拿走 4 颗，还剩 2 颗，对上了！', '补上缺的数第 10 题完成态');

  const originalMissingRandom = missingRandom;
  const missingSequence = [0.6, 0.99, 0];
  missingRandom = () => missingSequence.length ? missingSequence.shift() : 0;
  try {
    mPart('#missing-new').click();
  } finally {
    missingRandom = originalMissingRandom;
  }
  check(mEqText() === '? − 8 = 2' && mStep() === '0' && mDots('#missing-whole-dots') === 0 &&
    mDots('#missing-left-dots') === 8 && mDots('#missing-right-dots') === 2,
    '补上缺的数随机边界题 ? − 8 = 2');
  mPart('#missing-next').click();
  mPart('#missing-next').click();
  mPart('#missing-next').click();
  await waitFor(() => mStep() === '3' && mPart('#missing-left-number').textContent === '8' &&
    mPart('#missing-right-number').textContent === '2' && mPart('#missing-whole-number').textContent === '?' &&
    !mPart('#missing-next').classList.contains('disabled'), '边界题第 3 步');
  mPart('#missing-next').click();
  await waitFor(() => mPhase() === 'done', '边界题完成', 12000);
  check(mEqText() === '10 − 8 = 2' && mNewText() === '8 + 2 = 10' &&
    mDots('#missing-whole-dots') === 10 && mDots('#missing-left-dots') === 0 && mDots('#missing-right-dots') === 0,
    '补上缺的数 10 颗全部容量');
  check(mPart('#missing-left-dots').scrollWidth <= mPart('#missing-left-dots').clientWidth + 1 &&
    mPart('#missing-right-dots').scrollWidth <= mPart('#missing-right-dots').clientWidth + 1 &&
    mPart('#missing-whole-dots').scrollWidth <= mPart('#missing-whole-dots').clientWidth + 1,
    '补上缺的数托盘不溢出');
  const originalMissingRandomFive = missingRandom;
  const fiveSequence = [0.9, 0.45];
  missingRandom = () => fiveSequence.length ? fiveSequence.shift() : 0;
  try {
    missing = await missingRemount();
  } finally {
    missingRandom = originalMissingRandomFive;
  }
  check(mEqText() === '? + 5 = 10' && mDots('#missing-whole-dots') === 10 &&
    mDots('#missing-left-dots') === 0 && mDots('#missing-right-dots') === 0,
    '补上缺的数 5 和 5 同图题 ? + 5 = 10');
  mPart('#missing-next').click();
  mPart('#missing-next').click();
  const fiveLeft = mPart('#missing-left-dots').getBoundingClientRect();
  const fiveRight = mPart('#missing-right-dots').getBoundingClientRect();
  const fiveLeftNum = mPart('#missing-left-number').getBoundingClientRect();
  const fiveRightNum = mPart('#missing-right-number').getBoundingClientRect();
  const fiveLeftLabel = mPart('#missing-left-part .missing-role-label').getBoundingClientRect();
  const fiveRightLabel = mPart('#missing-right-part .missing-role-label').getBoundingClientRect();
  check(fiveLeft.right <= fiveRight.left && fiveLeftNum.right <= fiveRightNum.left &&
    fiveLeftLabel.right <= fiveRightLabel.left && fiveLeft.width > 0 && fiveRight.width > 0,
    '补上缺的数两个部分都是 5 时不重叠');
  window.requestAnimationFrame = originalRequestAnimationFrame;

  const comm = await visit('commutativeAddition');
  const commNums = [...comm.querySelectorAll('.commutative-equation .commutative-number')];
  check(commNums.length === 9 && commNums.every(node => node.classList.contains('lecture-number') &&
    getComputedStyle(node).borderTopWidth === '2px' && getComputedStyle(node).borderTopStyle === 'dashed' &&
    getComputedStyle(node).borderRadius === '8px'),
    '加法交换律数字格接入讲台数字格控件');
  const [commGreen, , commBlue] = commNums;
  commGreen.dataset.color = 'green';
  commBlue.dataset.color = 'blue';
  check(getComputedStyle(commGreen).borderTopStyle === 'solid' &&
    getComputedStyle(commGreen).backgroundColor === getComputedStyle(comm.querySelector('.commutative-whole')).backgroundColor &&
    getComputedStyle(commBlue).borderTopStyle === 'solid' &&
    getComputedStyle(commBlue).backgroundColor !== getComputedStyle(commGreen).backgroundColor &&
    getComputedStyle(commBlue).color !== getComputedStyle(commGreen).color,
    '加法交换律数字格按绿蓝角色切换实线浅底');
  delete commGreen.dataset.color;
  delete commBlue.dataset.color;

  const originalSudoku = await visit('sudoku');
  originalSudoku.getElementById('restartBtn').click();
  for (const digit of sudokuPuzzles['4_easy'][0].flat()) {
    if (digit) continue;
    const hint = originalSudoku.getElementById('hintBtn');
    const before = localStorage.getItem('kidSudoku.v1');
    hint.click();
    check(originalSudoku.querySelector('.clue.sel') && localStorage.getItem('kidSudoku.v1') === before, '首次提示只显示线索');
    hint.click();
    check(originalSudoku.querySelector('.hint') && !originalSudoku.querySelector('.clue'), '再次提示填入答案');
  }
  check(originalSudoku.querySelector('#winLayer.show'), '正常完成显示通关操作');
  // 重新挂载，验证从存档恢复时不依赖内存中的 won。
  async function reloadSudoku() {
    await visit('addsub');
    mounted.get('sudoku').host.remove();
    mounted.delete('sudoku');
    return visit('sudoku');
  }
  const won = await reloadSudoku();
  const finished = localStorage.getItem('kidSudoku.v1');
  check(won.querySelector('#winLayer.show') && !won.querySelector('.confetti'), '恢复通关不重复播放庆祝');
  won.querySelectorAll('.cell')[2].click();
  key('Delete');
  check(localStorage.getItem('kidSudoku.v1') === finished, '恢复后锁定已完成棋盘');
  won.getElementById('againBtn').click();
  const replay = await reloadSudoku();
  check(!replay.querySelector('#winLayer.show') && replay.querySelector('.dot.done.on'), '重玩保留通关记录但不锁定新盘');
  replay.querySelectorAll('.cell')[2].click();
  key('3');
  check(replay.querySelectorAll('.cell')[2].textContent === '3', '重玩后可正常答题');
  check(replay.querySelectorAll('.lit').length === 4, '填满一行点亮四格');
  replay.querySelectorAll('.cell')[14].click();
  key('2');
  replay.querySelectorAll('.cell')[2].click();
  key('Delete');
  key('3');
  check(replay.querySelectorAll('.lit').length === 7 && replay.querySelector('.star.sel'), '交叉点同时点亮行列');
  for (let phase = 1; phase <= 3; phase++) {
    if (phase > 1) replay.getElementById('goNextBtn').click();
    if (phase === 3) replay.querySelector('#sizeSeg [data-size="6"]').click();
    for (const empty of replay.querySelectorAll('.cell .v:empty')) {
      replay.getElementById('hintBtn').click();
      replay.getElementById('hintBtn').click();
    }
    check(replay.querySelector('#winLayer.show') && replay.querySelectorAll('.earned').length === phase,
      '重玩不重复计数，跨尺寸累计孵蛋进度');
  }
  const hatched = await reloadSudoku();
  check(hatched.querySelector('#winEmoji.hatch') && hatched.getElementById('count').textContent === '× 1',
    '刷新保留孵化结果');
  hatched.getElementById('goNextBtn').click();

  // ----- ClockCore 纯时间模型 -----
  {
    const near = (a, b) => Math.abs(a - b) < 1e-6;
    check(ClockCore.normalize(-1) === 86399 && ClockCore.normalize(86401) === 1 && ClockCore.normalize(90000) === 3600, 'ClockCore.normalize 跨日归一');
    const angle7 = ClockCore.angles(7 * 3600);
    const angle71530 = ClockCore.angles(7 * 3600 + 15 * 60 + 30);
    check(near(angle7.hour, 210) && near(angle7.minute, 0) && near(angle7.second, 0) &&
      near(angle71530.hour, 217.75) && near(angle71530.minute, 93) && near(angle71530.second, 180), 'ClockCore.angles 三针角度');
    check(ClockCore.rotateMinute(7 * 3600, 30) === 7 * 3600 + 300 && ClockCore.rotateMinute(7 * 3600, -30) === 7 * 3600 - 300 &&
      ClockCore.rotateSecond(7 * 3600, 360) === 7 * 3600 + 60 && ClockCore.rotateSecond(7 * 3600, -360) === 7 * 3600 - 60, 'ClockCore 拨针换算');
    check(ClockCore.magnetMinute(7 * 3600 + 20) === 7 * 3600 && ClockCore.magnetMinute(7 * 3600 + 59 * 60) === 8 * 3600 &&
      ClockCore.magnetMinute(7 * 3600 + 58 * 60 + 59) === 7 * 3600 + 58 * 60 + 59 && ClockCore.magnetMinute(7 * 3600 + 60) === 7 * 3600 &&
      ClockCore.magnetMinute(7 * 3600 + 61) === 7 * 3600 + 61, 'ClockCore.magnetMinute 整点前后吸附');
    check(ClockCore.snapHour(6 * 3600 + 30 * 60, 45) === 8 * 3600 && ClockCore.snapHour(6 * 3600 + 30 * 60, -45) === 5 * 3600 &&
      ClockCore.snapHour(7 * 3600, 360) === 19 * 3600 && ClockCore.snapHour(6 * 3600 + 30 * 60, 10) === 7 * 3600 &&
      ClockCore.snapHour(6 * 3600 + 30 * 60, -10) === 6 * 3600, 'ClockCore.snapHour 正反拨与整圈');
    check(ClockCore.period(0) === '午夜' && ClockCore.period(1) === '凌晨' && ClockCore.period(5 * 3600 + 59 * 60 + 59) === '凌晨' &&
      ClockCore.period(6 * 3600) === '早上' && ClockCore.period(8 * 3600 + 59 * 60 + 59) === '早上' && ClockCore.period(9 * 3600) === '上午' &&
      ClockCore.period(10 * 3600 + 59 * 60 + 59) === '上午' && ClockCore.period(11 * 3600) === '中午' && ClockCore.period(12 * 3600 + 59 * 60 + 59) === '中午' &&
      ClockCore.period(13 * 3600) === '下午' && ClockCore.period(17 * 3600 + 59 * 60 + 59) === '下午' && ClockCore.period(18 * 3600) === '晚上' &&
      ClockCore.period(23 * 3600 + 59 * 60 + 59) === '晚上', 'ClockCore.period 时段边界');
    check(ClockCore.describe(0) === '午夜 12 时' && ClockCore.describe(7 * 3600) === '早上 7 时' &&
      ClockCore.describe(7 * 3600 + 15 * 60 + 30) === '早上 7 时 15 分 30 秒' && ClockCore.describe(10 * 3600) === '上午 10 时' &&
      ClockCore.describe(12 * 3600) === '中午 12 时' && ClockCore.describe(19 * 3600) === '晚上 7 时' &&
      ClockCore.describe(7 * 3600 + 10) === '早上 7 时 10 秒', 'ClockCore.describe 读数文本');
    check(!ClockCore.isDay(5 * 3600 + 59 * 60 + 59) && ClockCore.isDay(6 * 3600) && ClockCore.isDay(17 * 3600 + 59 * 60 + 59) &&
      !ClockCore.isDay(18 * 3600), 'ClockCore.isDay 昼夜边界');
    check(near(ClockCore.ringAngle(6 * 3600), 0) && near(ClockCore.ringAngle(7 * 3600), 15) &&
      near(ClockCore.ringAngle(12 * 3600), 90) && near(ClockCore.ringAngle(18 * 3600), 180) &&
      near(ClockCore.ringAngle(0), 270), 'ClockCore.ringAngle 环形时间盘角度');
    const ringNormal = ClockCore.layoutRingMarkers([
      {id: 'sleep', at: 21 * 3600}, {id: 'school', at: 8 * 3600}, {id: 'lunch', at: 12 * 3600},
      {id: 'breakfast', at: 7 * 3600}, {id: 'dinner', at: 19 * 3600}
    ], {size: 250});
    const markerPx = marker => {
      const radians = marker.angleDeg * Math.PI / 180;
      return {x: Math.sin(radians) * marker.radius / 100 * 250, y: -Math.cos(radians) * marker.radius / 100 * 250};
    };
    const pairDistance = (a, b) => {
      const pa = markerPx(a), pb = markerPx(b);
      return Math.hypot(pa.x - pb.x, pa.y - pb.y);
    };
    check([0, 1, 2, 4].every(index => ringNormal[index].lane === 0 && ringNormal[index].radius === 39 && !ringNormal[index].linked) &&
      ringNormal[3].lane === 1 && ringNormal[3].radius === 9.5 && ringNormal[3].linked &&
      ringNormal.every((marker, index) => ringNormal.slice(index + 1).every(other => pairDistance(marker, other) >= 46)),
      '上学、午饭、晚饭、睡觉留在活动主环，早饭因与上学相邻 1 小时退到内圈 9.5% 并保持间距');
    const ringClose = ClockCore.layoutRingMarkers([
      {id: 'a', at: 7 * 3600}, {id: 'b', at: 7 * 3600 + 30 * 60}
    ], {size: 250});
    check(ringClose[0].lane === 0 && ringClose[0].radius === 39 && !ringClose[0].linked &&
      ringClose[1].lane === 1 && ringClose[1].radius === 9.5 && ringClose[1].linked &&
      pairDistance(ringClose[0], ringClose[1]) >= 46,
      '时间相近的两个事件自动错层并保持 46px 间距');
  }

  // ----- mountClock 独立组件：分针慢拖、预览/确认/取消、时针立即提交与自动走秒互斥 -----
  {
    const near = (a, b) => Math.abs(a - b) < 1e-6;
    const circular = degrees => ((degrees % 360) + 360) % 360;
    let pointerSeq = 200;
    const nextPointerId = () => ++pointerSeq;
    const clockEvents = [];
    const standaloneHost = document.createElement('div');
    standaloneHost.style.cssText = 'position:fixed;left:10px;top:10px;width:200px;height:200px;z-index:100;';
    const standaloneFace = document.createElement('div');
    standaloneFace.style.cssText = 'width:200px;height:200px;';
    standaloneHost.append(standaloneFace);
    document.body.append(standaloneHost);
    const standaloneClock = mountClock(standaloneFace, {
      time: 7 * 3600,
      onTimeChange: payload => clockEvents.push(payload)
    });
    const standaloneHour = standaloneFace.querySelector('.clock-hand--hour');
    const standaloneMinute = standaloneFace.querySelector('.clock-hand--minute');
    const standaloneSecond = standaloneFace.querySelector('.clock-hand--second');
    const standaloneAngle = hand => parseFloat(hand.style.getPropertyValue('--angle'));
    const standalonePoint = (degrees, ratio = 0.2) => {
      const rect = standaloneFace.getBoundingClientRect();
      const radius = rect.width * ratio;
      const radians = degrees * Math.PI / 180;
      return {x: rect.left + rect.width / 2 + Math.sin(radians) * radius, y: rect.top + rect.height / 2 - Math.cos(radians) * radius};
    };
    const fireStandalone = (target, type, point, pointerId) => target.dispatchEvent(new PointerEvent(type, {
      bubbles: true, composed: true, cancelable: true, isPrimary: true, button: 0,
      buttons: type === 'pointerup' ? 0 : 1, pointerId, clientX: point.x, clientY: point.y
    }));

    // 分针慢拖：每次移动 1°、3°、6°、30°，顺转与反转各一整圈；磁吸只影响预览，不吞累计角度。
    for (const step of [1, 3, 6, 30]) {
      for (const direction of [1, -1]) {
        standaloneClock.setTime(7 * 3600, {source: 'reset'});
        clockEvents.length = 0;
        const pointerId = nextPointerId();
        fireStandalone(standaloneMinute, 'pointerdown', standalonePoint(0), pointerId);
        let progressed = false;
        for (let degrees = step; degrees <= 360; degrees += step) {
          fireStandalone(window, 'pointermove', standalonePoint(direction * degrees), pointerId);
          if (degrees > 6 && degrees < 60) {
            const latest = clockEvents[clockEvents.length - 1];
            if (latest && latest.phase === 'preview' && direction > 0 &&
              latest.time > 7 * 3600 && latest.time < 7 * 3600 + 600) progressed = true;
            if (latest && latest.phase === 'preview' && direction < 0 &&
              latest.time < 7 * 3600 && latest.time > 7 * 3600 - 600) progressed = true;
          }
        }
        fireStandalone(window, 'pointerup', standalonePoint(direction * 360), pointerId);
        const commits = clockEvents.filter(item => item.phase === 'commit' && item.source === 'minute');
        const expected = direction > 0 ? 8 * 3600 : 6 * 3600;
        const expectedHourAngle = direction > 0 ? 240 : 180;
        check(progressed && near(standaloneClock.time, expected) && commits.length === 1 && near(commits[0].time, expected) &&
          circular(standaloneAngle(standaloneMinute)) < 0.01 && near(circular(standaloneAngle(standaloneHour)), expectedHourAngle),
          '分针慢拖 ' + step + '° ' + (direction > 0 ? '顺转' : '反转') + '整圈');
      }
    }

    // 预览不改正式 T；取消恢复起点。
    standaloneClock.setTime(7 * 3600, {source: 'reset'});
    clockEvents.length = 0;
    let pointerId = nextPointerId();
    fireStandalone(standaloneMinute, 'pointerdown', standalonePoint(0), pointerId);
    fireStandalone(window, 'pointermove', standalonePoint(90), pointerId);
    check(near(standaloneClock.time, 7 * 3600) && clockEvents.some(item => item.phase === 'preview' && near(item.time, 7 * 3600 + 15 * 60)) &&
      near(circular(standaloneAngle(standaloneMinute)), 90), '分针预览联动钟面但不改正式 T');
    fireStandalone(window, 'pointercancel', standalonePoint(90), pointerId);
    check(near(standaloneClock.time, 7 * 3600) && clockEvents[clockEvents.length - 1].phase === 'cancel' &&
      circular(standaloneAngle(standaloneMinute)) < 0.01 && near(circular(standaloneAngle(standaloneHour)), 210), '取消分针拖动恢复起点');

    // 轻点分针（未拖动）：即使处于整点磁吸范围内，也不改时间、不触发预览或确认。
    standaloneClock.setTime(7 * 3600 + 10, {source: 'reset'});
    clockEvents.length = 0;
    pointerId = nextPointerId();
    fireStandalone(standaloneMinute, 'pointerdown', standalonePoint(0), pointerId);
    fireStandalone(window, 'pointerup', standalonePoint(0), pointerId);
    check(near(standaloneClock.time, 7 * 3600 + 10) && clockEvents.length === 0, '轻点分针在整点磁吸范围内不改时间');
    standaloneClock.setTime(7 * 3600 + 59 * 60 + 30, {source: 'reset'});
    clockEvents.length = 0;
    pointerId = nextPointerId();
    fireStandalone(standaloneMinute, 'pointerdown', standalonePoint(0), pointerId);
    fireStandalone(window, 'pointerup', standalonePoint(0), pointerId);
    check(near(standaloneClock.time, 7 * 3600 + 59 * 60 + 30) && clockEvents.length === 0, '轻点在下一整点前一分钟内也不改时间');

    // 外部预览后确认值等于正式 T：仍需重绘恢复显示并发出唯一 commit。
    standaloneClock.setTime(7 * 3600, {source: 'reset'});
    clockEvents.length = 0;
    standaloneClock.beginExternalGesture('band');
    standaloneClock.previewTime(7 * 3600 + 180, {source: 'band'});
    check(near(standaloneClock.time, 7 * 3600) && clockEvents.some(item => item.phase === 'preview'), '外部预览不改正式 T');
    standaloneClock.setTime(7 * 3600, {source: 'band'});
    standaloneClock.endExternalGesture('band');
    check(clockEvents.filter(item => item.phase === 'commit').length === 1 && clockEvents[clockEvents.length - 1].time === 7 * 3600 &&
      near(circular(standaloneAngle(standaloneMinute)), 0), '终值等于正式 T 仍重绘恢复并确认');

    // 预览后回到起点松手：终值与起点相同，不重复确认，但手势收尾后自动走秒能恢复。
    standaloneClock.setTime(6 * 3600 + 30 * 60, {source: 'reset'});
    standaloneClock.setAutoSeconds(true);
    clockEvents.length = 0;
    pointerId = nextPointerId();
    fireStandalone(standaloneMinute, 'pointerdown', standalonePoint(0), pointerId);
    fireStandalone(window, 'pointermove', standalonePoint(90), pointerId);
    fireStandalone(window, 'pointermove', standalonePoint(0), pointerId);
    fireStandalone(window, 'pointerup', standalonePoint(0), pointerId);
    check(clockEvents.filter(item => item.phase === 'commit').length === 0 && near(standaloneClock.time, 6 * 3600 + 30 * 60),
      '同值确认不重复发出 commit');
    await delay(1100);
    check(near(standaloneClock.time, 6 * 3600 + 30 * 60 + 1), '同值确认后手势收尾并恢复自动走秒');
    standaloneClock.setAutoSeconds(false);

    // 时针松手立即确认，收拢动画只是表现层；100ms 后点晚饭，旧动画不得覆盖新时刻。
    standaloneClock.setTime(7 * 3600 + 15 * 60, {source: 'reset'});
    clockEvents.length = 0;
    pointerId = nextPointerId();
    fireStandalone(standaloneHour, 'pointerdown', standalonePoint(217.5), pointerId);
    fireStandalone(window, 'pointermove', standalonePoint(232.5), pointerId);
    fireStandalone(window, 'pointermove', standalonePoint(247.5), pointerId);
    fireStandalone(window, 'pointerup', standalonePoint(247.5), pointerId);
    check(near(standaloneClock.time, 8 * 3600) && clockEvents.filter(item => item.phase === 'commit' && item.source === 'hour').length === 1,
      '时针 7:15 拖到 8 立即确认 8:00:00');
    standaloneClock.setTime(19 * 3600, {source: 'icon'});
    await delay(260);
    check(near(standaloneClock.time, 19 * 3600) && near(circular(standaloneAngle(standaloneHour)), 210) &&
      near(circular(standaloneAngle(standaloneMinute)), 0) && near(circular(standaloneAngle(standaloneSecond)), 0),
      '旧收拢动画不会覆盖后续点击晚饭');

    // 时针整圈：角度按圆周比较（整圈后为 0°），同时断言 T 真实增减 43200 秒。
    standaloneClock.setTime(7 * 3600, {source: 'reset'});
    pointerId = nextPointerId();
    fireStandalone(standaloneHour, 'pointerdown', standalonePoint(210), pointerId);
    for (const degrees of [240, 270, 300, 330, 0, 30, 60, 90, 120, 150, 180, 210]) {
      fireStandalone(window, 'pointermove', standalonePoint(degrees), pointerId);
    }
    fireStandalone(window, 'pointerup', standalonePoint(210), pointerId);
    check(near(standaloneClock.time, 19 * 3600) && near(circular(standaloneAngle(standaloneHour)), 210), '时针顺拨一整圈前进 12 小时');
    pointerId = nextPointerId();
    fireStandalone(standaloneHour, 'pointerdown', standalonePoint(210), pointerId);
    for (const degrees of [180, 150, 120, 90, 60, 30, 0, 330, 300, 270, 240, 210]) {
      fireStandalone(window, 'pointermove', standalonePoint(degrees), pointerId);
    }
    fireStandalone(window, 'pointerup', standalonePoint(210), pointerId);
    check(near(standaloneClock.time, 7 * 3600) && near(circular(standaloneAngle(standaloneHour)), 210), '时针逆拨一整圈退回 12 小时');

    // 自动走秒与外部手势互斥：时间带拖动期间自动走秒不得改动时刻或预览。
    standaloneClock.setTime(6 * 3600 + 59 * 60 + 59, {source: 'reset'});
    standaloneClock.setAutoSeconds(true);
    await delay(1100);
    check(near(standaloneClock.time, 7 * 3600), '自动走秒到 7 时');
    standaloneClock.beginExternalGesture('band');
    await delay(1150);
    check(near(standaloneClock.time, 7 * 3600), '外部手势期间自动走秒暂停');
    standaloneClock.previewTime(7 * 3600 + 20 * 60, {source: 'band'});
    standaloneClock.cancelExternalGesture('band');
    standaloneClock.endExternalGesture('band');
    check(near(standaloneClock.time, 7 * 3600), '取消外部预览不改正式时刻');
    await delay(1100);
    check(near(standaloneClock.time, 7 * 3600 + 1), '外部手势结束后恢复自动走秒');
    standaloneClock.setPaused(true);
    await delay(1100);
    check(near(standaloneClock.time, 7 * 3600 + 1), '暂停后自动走秒停止');
    standaloneClock.setPaused(false);
    standaloneClock.setAutoSeconds(false);

    // 隐藏秒针：切换隐藏类并拒绝秒针拖动，重新显示后恢复。
    standaloneClock.setTime(7 * 3600, {source: 'reset'});
    standaloneClock.setShowSeconds(false);
    pointerId = nextPointerId();
    fireStandalone(standaloneSecond, 'pointerdown', standalonePoint(0), pointerId);
    fireStandalone(window, 'pointermove', standalonePoint(60), pointerId);
    fireStandalone(window, 'pointerup', standalonePoint(60), pointerId);
    check(standaloneFace.classList.contains('clock--no-seconds') && near(standaloneClock.time, 7 * 3600), '隐藏秒针后拒绝秒针拖动');
    standaloneClock.setShowSeconds(true);
    check(!standaloneFace.classList.contains('clock--no-seconds'), '重新显示秒针移除隐藏类');
    standaloneHost.remove();
  }

  // ----- 认识钟表：一天时间带与生活场景 -----
  const clockRoot = await visit('clockIntro');
  const clockGet = id => clockRoot.getElementById(id);
  const clockFace = clockGet('clock');
  const clockReadoutRaw = () => clockGet('clock-readout').textContent;
  const clockLiveRaw = () => clockGet('clock-live').textContent;
  const clockHourHand = clockFace.querySelector('.clock-hand--hour');
  const clockMinuteHand = clockFace.querySelector('.clock-hand--minute');
  const clockSecondHand = clockFace.querySelector('.clock-hand--second');
  const clockHourBar = clockHourHand.querySelector('.clock-hand-bar');
  const clockMinuteBar = clockMinuteHand.querySelector('.clock-hand-bar');
  const clockSecondBar = clockSecondHand.querySelector('.clock-hand-bar');
  const clockHourDot = clockFace.querySelector('.clock-dot--hour');
  const clockMinuteDot = clockFace.querySelector('.clock-dot--minute');
  const clockSecondDot = clockFace.querySelector('.clock-dot--second');
  const clockAngle = hand => parseFloat(hand.style.getPropertyValue('--angle'));
  const clockDotAngle = dot => parseFloat(dot.getAttribute('transform').match(/rotate\(([-\d.]+)/)[1]);
  const clockCircular = degrees => ((degrees % 360) + 360) % 360;
  const clockPoint = (degrees, ratio) => {
    const rect = clockFace.getBoundingClientRect();
    const radius = rect.width * ratio;
    const radians = degrees * Math.PI / 180;
    return {x: rect.left + rect.width / 2 + Math.sin(radians) * radius, y: rect.top + rect.height / 2 - Math.cos(radians) * radius};
  };
  const fireClockPointer = (target, type, point, pointerId) => target.dispatchEvent(new PointerEvent(type, {
    bubbles: true, composed: true, cancelable: true, isPrimary: true, button: 0,
    buttons: type === 'pointerup' ? 0 : 1, pointerId, clientX: point.x, clientY: point.y
  }));
  const clockKey = (node, keyName) => node.dispatchEvent(new KeyboardEvent('keydown', {key: keyName, bubbles: true, cancelable: true}));
  const clockBand = clockGet('clock-band');
  const clockRingWrap = clockGet('clock-ring-wrap');
  const clockEvent = id => clockRoot.querySelector('[data-event="' + id + '"]');
  const clockPressed = id => [...clockRoot.querySelectorAll('[data-event]')].filter(btn => btn.getAttribute('aria-pressed') === 'true').map(btn => btn.dataset.event).join(',');
  const clockBandAngle = seconds => ((seconds - 6 * 3600 + 86400) % 86400) / 86400 * 360;
  const clockBandPoint = seconds => {
    const rect = clockBand.getBoundingClientRect();
    const radians = clockBandAngle(seconds) * Math.PI / 180;
    const radius = Math.min(rect.width, rect.height) * 0.39;
    return {x: rect.left + rect.width / 2 + Math.sin(radians) * radius, y: rect.top + rect.height / 2 - Math.cos(radians) * radius};
  };
  const clockBandCursorAngle = () => parseFloat(clockBand.style.getPropertyValue('--angle'));
  let clockPointerSeq = 300;
  const nextClockPointer = () => ++clockPointerSeq;

  check(clockRoot.querySelectorAll('.lecture-page').length === 1 && clockGet('clock-page') &&
    [...clockRoot.querySelectorAll('button')].length === 12 &&
    clockRoot.querySelectorAll('[data-event]').length === 7 &&
    clockBand.getAttribute('role') === 'slider' && clockBand.tabIndex === 0 &&
    clockGet('clock-show-seconds').getAttribute('role') === 'switch' && clockGet('clock-show-seconds').getAttribute('aria-checked') === 'false' &&
    clockGet('clock-show-ring').getAttribute('role') === 'switch' && clockGet('clock-show-ring').getAttribute('aria-checked') === 'false' &&
    clockRoot.querySelector('#clock-auto-row').lastElementChild === clockGet('clock-show-ring') &&
    clockGet('clock-show-ring').textContent.trim() === '显示事件环' &&
    clockRingWrap.hidden && clockGet('clock-page').classList.contains('clock-page--no-ring') &&
    getComputedStyle(clockRingWrap).display === 'none' &&
    getComputedStyle(clockSecondHand).display === 'none' && getComputedStyle(clockSecondDot).display === 'none' &&
    clockGet('clock-auto').disabled &&
    clockFace.querySelectorAll('.clock-hand--hour, .clock-hand--minute, .clock-hand--second').length === 3,
    '认识钟表默认隐藏事件环与秒针，自动走开关禁用，事件环开关在开关行最右侧');
  check(['clock-next', 'clock-skip', 'clock-options-toggle', 'clock-new', 'clock-free', 'clock-turn-again', 'clock-replay',
    'clock-prompt', 'clock-feedback', 'clock-legend', 'clock-progress', 'clock-options', 'clock-context']
    .every(id => clockRoot.getElementById(id) === null) &&
    !clockFace.querySelector('.clock-hand--ghost, .clock-direction, .clock-arc') &&
    !clockFace.hasAttribute('data-mode') && !clockFace.hasAttribute('data-hands') &&
    clockRoot.querySelector('#clock-auto-row') && clockGet('clock-auto').getAttribute('role') === 'switch',
    '步骤、提示、选项、进度等旧讲解控件全部移除');
  const clockNumbers = [...clockFace.querySelectorAll('.clock-number')];
  check(clockNumbers.length === 12 && clockNumbers.map(node => node.textContent).join(',') === '1,2,3,4,5,6,7,8,9,10,11,12' &&
    clockNumbers.every(node => node.tagName === 'SPAN' && getComputedStyle(node).pointerEvents === 'none'),
    '钟面 12 个数字只作展示');
  check(clockReadoutRaw() === '太阳 · 早上 7 时 · 吃早饭' && clockGet('clock-readout').getAttribute('aria-hidden') === 'true' &&
    clockLiveRaw() === '早上，吃早饭' &&
    clockFace.getAttribute('aria-label') === '钟面显示 早上 7 时' &&
    Math.abs(clockAngle(clockHourHand) - 210) < 0.01 && clockAngle(clockMinuteHand) === 0 && clockAngle(clockSecondHand) === 0 &&
    Math.abs(clockDotAngle(clockHourDot) - 210) < 0.01 && clockDotAngle(clockMinuteDot) === 0 && clockDotAngle(clockSecondDot) === 0 &&
    clockPressed('breakfast') === 'breakfast' && clockGet('clock-auto').getAttribute('aria-checked') === 'false' &&
    clockBand.getAttribute('aria-valuenow') === '60' && clockBand.getAttribute('aria-valuetext') === '早上 7 时',
    '首次打开显式首绘：早上 7 时吃早饭且时间带与图标同步');
  const clockDotRing = 110 - Number(clockHourDot.getAttribute('cy'));
  const clockSecondDotRing = 110 - Number(clockSecondDot.getAttribute('cy'));
  check(clockDotRing > 99 && clockDotRing < 103 && clockSecondDotRing >= 102 && clockSecondDotRing < 105 &&
    Number(clockHourDot.getAttribute('r')) > 0 && Number(clockHourDot.getAttribute('r')) < 3.2 &&
    Number(clockMinuteDot.getAttribute('r')) > 0 && Number(clockMinuteDot.getAttribute('r')) < 3.2 &&
    Number(clockSecondDot.getAttribute('r')) > 0 && Number(clockSecondDot.getAttribute('r')) < 3.2 &&
    getComputedStyle(clockHourDot).fill === getComputedStyle(clockHourBar).backgroundColor &&
    getComputedStyle(clockMinuteDot).fill === getComputedStyle(clockMinuteBar).backgroundColor &&
    getComputedStyle(clockSecondDot).fill === getComputedStyle(clockSecondBar).backgroundColor &&
    new Set([getComputedStyle(clockHourDot).fill, getComputedStyle(clockMinuteDot).fill, getComputedStyle(clockSecondDot).fill]).size === 3,
    '表盘刻度圈有三个同色小圆点');
  // 默认不展示事件环；打开“显示事件环”后再检查圆环内容与布局。
  clockGet('clock-show-ring').click();
  check(clockGet('clock-show-ring').getAttribute('aria-checked') === 'true' && !clockRingWrap.hidden &&
    !clockGet('clock-page').classList.contains('clock-page--no-ring') &&
    getComputedStyle(clockRingWrap).display !== 'none', '显示事件环开关可打开圆环');
  // 后续测试需要秒针可见：打开“显示秒针”，同时恢复“秒针自动走”开关可用。
  clockGet('clock-show-seconds').click();
  check(clockGet('clock-show-seconds').getAttribute('aria-checked') === 'true' && !clockGet('clock-auto').disabled &&
    getComputedStyle(clockSecondHand).display !== 'none' && getComputedStyle(clockSecondDot).display !== 'none',
    '显示秒针开关可打开秒针与刻度圆点');
  const clockDaySegment = clockBand.querySelector('.day-band-segment--day');
  const clockNightSegment = clockBand.querySelector('.day-band-segment--night');
  const clockTracks = [...clockBand.querySelectorAll('.day-band-base')];
  const clockSchoolSegments = [...clockBand.querySelectorAll('.day-band-segment--school')];
  const clockActivityTones = ['breakfast', 'school', 'lunch', 'dinner', 'sleep'];
  const clockActivityColors = clockActivityTones.map(tone => getComputedStyle(clockBand.querySelector('.day-band-segment--' + tone)).stroke);
  const clockSegmentWidth = selector => parseFloat(clockBand.querySelector(selector).getAttribute('stroke-dasharray'));
  const clockEventPercent = (id, axis) => parseFloat(clockEvent(id).style.getPropertyValue(axis));
  check(clockRingWrap && clockBand.parentElement === clockRingWrap && clockGet('clock-events').parentElement === clockRingWrap &&
    clockDaySegment && clockNightSegment && clockTracks.length === 2 &&
    clockTracks.map(track => track.getAttribute('r')).join(',') === '25,39' &&
    clockTracks.map(track => track.getAttribute('stroke-width')).join(',') === '3.5,4.5' &&
    clockDaySegment.getAttribute('r') === '25' && clockNightSegment.getAttribute('r') === '25' &&
    clockSchoolSegments.length === 2 && clockSchoolSegments.every(segment => segment.getAttribute('r') === '39') &&
    getComputedStyle(clockDaySegment).stroke && getComputedStyle(clockNightSegment).stroke &&
    getComputedStyle(clockDaySegment).stroke !== getComputedStyle(clockNightSegment).stroke &&
    new Set(clockActivityColors).size === 5 && clockActivityColors.every(color => color && color !== 'none') &&
    !clockBand.querySelector('.day-band-segment--sunrise') && !clockBand.querySelector('.day-band-segment--sunset') &&
    Math.abs(clockSegmentWidth('.day-band-segment--breakfast') - 100 / 48) < 0.01 &&
    Math.abs(clockSegmentWidth('.day-band-segment--lunch') - 100 / 24) < 0.01 &&
    Math.abs(clockSegmentWidth('.day-band-segment--sleep') - 100 * 9 / 24) < 0.01 &&
    Math.abs(clockBandCursorAngle() - 15) < 0.01 &&
    Math.abs(clockEventPercent('sunrise', '--x') - 50) < 0.01 && Math.abs(clockEventPercent('sunrise', '--y') - 25) < 0.01 &&
    Math.abs(clockEventPercent('sunset', '--x') - 50) < 0.01 && Math.abs(clockEventPercent('sunset', '--y') - 75) < 0.01 &&
    clockEvent('sunrise').classList.contains('clock-event--sky') && clockEvent('sunset').classList.contains('clock-event--sky') &&
    Math.abs(parseFloat(getComputedStyle(clockEvent('sunrise')).width) - 32) < 0.5 &&
    Math.abs(clockEventPercent('school', '--x') - 69.5) < 0.01 && Math.abs(clockEventPercent('school', '--y') - 16.225) < 0.01 &&
    Math.abs(clockEventPercent('lunch', '--x') - 89) < 0.01 && Math.abs(clockEventPercent('lunch', '--y') - 50) < 0.01 &&
    Math.abs(clockEventPercent('dinner', '--x') - 39.906) < 0.01 && Math.abs(clockEventPercent('dinner', '--y') - 87.671) < 0.01 &&
    Math.abs(clockEventPercent('sleep', '--x') - 22.423) < 0.01 && Math.abs(clockEventPercent('sleep', '--y') - 77.577) < 0.01 &&
    Math.abs(clockEventPercent('breakfast', '--x') - 52.459) < 0.01 && Math.abs(clockEventPercent('breakfast', '--y') - 40.824) < 0.01 &&
    clockGet('clock-event-links').querySelectorAll('line').length === 1 &&
    [...clockRoot.querySelectorAll('[data-event]')].every(button => getComputedStyle(button).transform === 'none'),
    '同心双环：内环只分昼夜并在 6 时与 18 时放置日出日落小图标，外环用 5 种颜色画活动分段，相近事件自动错层并画出引线');

  const clockPage = clockGet('clock-page');
  const clockRectWide = clockFace.getBoundingClientRect();
  const clockRingRectWide = clockRingWrap.getBoundingClientRect();
  check(Math.abs((clockRectWide.top + clockRectWide.height / 2) - (clockRingRectWide.top + clockRingRectWide.height / 2)) < 1 &&
    clockRectWide.right <= clockRingRectWide.left + 0.5, '默认横向并排：钟面与环盘中心对齐');
  clockPage.style.width = '360px';
  const clockRectNarrow = clockFace.getBoundingClientRect();
  const clockRingNarrow = clockRingWrap.getBoundingClientRect();
  check(clockRectNarrow.bottom <= clockRingNarrow.top + 0.5 &&
    Math.abs((clockRectNarrow.left + clockRectNarrow.width / 2) - (clockRingNarrow.left + clockRingNarrow.width / 2)) < 1,
    '水平空间不足时改为竖向排列');
  clockPage.style.removeProperty('width');

  // 真实命中测试：把环盘临时固定到视口内，五个图标中心都必须命中按钮本身。
  clockRingWrap.style.position = 'fixed';
  clockRingWrap.style.left = '20px';
  clockRingWrap.style.top = '20px';
  clockRingWrap.style.zIndex = '20';
  const clockIconHit = id => {
    const button = clockEvent(id);
    const rect = button.getBoundingClientRect();
    return clockRoot.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  };
  check(['sunrise', 'breakfast', 'school', 'lunch', 'sunset', 'dinner', 'sleep'].every(id => {
    const hit = clockIconHit(id);
    return hit && hit.closest('.clock-event') === clockEvent(id);
  }), '环盘七个图标均可被指针真实命中');
  clockIconHit('lunch').dispatchEvent(new MouseEvent('click', {bubbles: true, composed: true}));
  check(clockReadoutRaw() === '太阳 · 中午 12 时 · 吃午饭' && clockPressed('lunch') === 'lunch', '点击命中的午饭图标可定位到 12 时');

  // 游标与外环事件图标同半径：二者重叠时，从游标实际坐标命中的元素开始拖动，仍应拨动时间。
  for (const [id, at] of [['school', 8 * 3600], ['lunch', 12 * 3600], ['dinner', 19 * 3600], ['sleep', 21 * 3600]]) {
    clockEvent(id).click();
    const cursorPoint = clockBandPoint(at);
    const hit = clockRoot.elementFromPoint(cursorPoint.x, cursorPoint.y);
    check(hit && hit.closest('.clock-event') === clockEvent(id), '游标与 ' + id + ' 图标重叠（复现遮挡场景）');
  }
  clockEvent('lunch').click();
  const cursorLunchPoint = clockBandPoint(12 * 3600);
  const cursorLunchHit = clockRoot.elementFromPoint(cursorLunchPoint.x, cursorLunchPoint.y);
  let cursorDragId = nextClockPointer();
  cursorLunchHit.dispatchEvent(new PointerEvent('pointerdown', {
    bubbles: true, composed: true, cancelable: true, isPrimary: true, button: 0, buttons: 1,
    pointerId: cursorDragId, clientX: cursorLunchPoint.x, clientY: cursorLunchPoint.y
  }));
  fireClockPointer(window, 'pointermove', clockBandPoint(17 * 3600), cursorDragId);
  check(clockReadoutRaw() === '太阳 · 下午 5 时', '从被图标覆盖的游标处按住拖动可预览拨时间');
  fireClockPointer(window, 'pointerup', clockBandPoint(17 * 3600), cursorDragId);
  check(clockReadoutRaw() === '太阳 · 下午 5 时' && clockBand.getAttribute('aria-valuetext') === '下午 5 时' &&
    clockBand.getAttribute('aria-valuenow') === '660', '从图标处拖动松手吸附整点并同步事件环');
  clockEvent('lunch').dispatchEvent(new MouseEvent('click', {bubbles: true, composed: true}));
  check(clockReadoutRaw() === '太阳 · 下午 5 时', '从图标拖动后的 click 被吞掉，不会切回午饭');
  clockEvent('breakfast').click();
  clockRingWrap.style.removeProperty('position');
  clockRingWrap.style.removeProperty('left');
  clockRingWrap.style.removeProperty('top');
  clockRingWrap.style.removeProperty('z-index');

  clockEvent('sunrise').click();
  check(clockReadoutRaw() === '太阳 · 早上 6 时 · 日出' && clockPressed('sunrise') === 'sunrise' &&
    Math.abs(clockBandCursorAngle()) < 0.01 && Math.abs(clockAngle(clockHourHand) - 180) < 0.01,
    '点日出：早上 6 时，环盘游标回到正上方');
  clockEvent('sunset').click();
  check(clockReadoutRaw() === '月亮 · 晚上 6 时 · 日落' && clockPressed('sunset') === 'sunset' &&
    Math.abs(clockBandCursorAngle() - 180) < 0.01 && Math.abs(clockAngle(clockHourHand) - 180) < 0.01,
    '点日落：晚上 6 时，环盘游标指向正下方');
  clockEvent('breakfast').click();

  const clockLayout = clockFace.getBoundingClientRect();
  const clockSameLayout = () => {
    const rect = clockFace.getBoundingClientRect();
    return Math.abs(rect.left - clockLayout.left) < 0.5 && Math.abs(rect.top - clockLayout.top) < 0.5 &&
      Math.abs(rect.width - clockLayout.width) < 0.5 && Math.abs(rect.height - clockLayout.height) < 0.5;
  };

  // 早晚两个 7 点：钟面针位相同，时段、场景、游标、图标同步往返。
  clockEvent('dinner').click();
  check(clockReadoutRaw() === '月亮 · 晚上 7 时 · 吃晚饭' && clockLiveRaw() === '晚上，吃晚饭' &&
    clockPressed('dinner') === 'dinner' && Math.abs(clockAngle(clockHourHand) - 210) < 0.01 && clockAngle(clockMinuteHand) === 0 &&
    clockBand.getAttribute('aria-valuenow') === '780' && clockBand.getAttribute('aria-valuetext') === '晚上 7 时' &&
    Math.abs(clockBandCursorAngle() - 195) < 0.01 && clockSameLayout(),
    '点晚饭：晚上 7 时吃晚饭，钟面位置不变');
  clockEvent('breakfast').click();
  check(clockReadoutRaw() === '太阳 · 早上 7 时 · 吃早饭' && clockPressed('breakfast') === 'breakfast' &&
    clockBand.getAttribute('aria-valuenow') === '60' && clockSameLayout(), '点早饭回到早上 7 时');

  // 临时固定到视口内做真实命中测试（无头窗口较矮，钟面中心在折叠线以下）
  clockFace.style.position = 'fixed';
  clockFace.style.left = '40px';
  clockFace.style.top = '60px';
  clockFace.style.zIndex = '10';
  const clockHitAt = (degrees, ratio) => {
    const point = clockPoint(degrees, ratio);
    return clockRoot.elementFromPoint(point.x, point.y);
  };
  check(getComputedStyle(clockSecondHand).pointerEvents === 'auto' &&
    getComputedStyle(clockMinuteHand).pointerEvents === 'auto' &&
    getComputedStyle(clockHourHand).pointerEvents === 'auto' &&
    Number(getComputedStyle(clockHourHand).zIndex) > Number(getComputedStyle(clockMinuteHand).zIndex) &&
    Number(getComputedStyle(clockMinuteHand).zIndex) > Number(getComputedStyle(clockSecondHand).zIndex) &&
    clockHitAt(0, 0.2).closest('.clock-hand--minute') === clockMinuteHand &&
    clockHitAt(0, 0.33).closest('.clock-hand--second') === clockSecondHand,
    '三根指针整根可拖，重合时针身内段归分针、外段归秒针');
  clockFace.style.removeProperty('position');
  clockFace.style.removeProperty('left');
  clockFace.style.removeProperty('top');
  clockFace.style.removeProperty('z-index');

  // 拖分针：时针跟随，秒针不动；磁吸只作用于预览，继续拖能离开磁吸。
  let clockId = nextClockPointer();
  fireClockPointer(clockMinuteHand, 'pointerdown', clockPoint(0, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(90, 0.2), clockId);
  check(clockReadoutRaw() === '太阳 · 早上 7 时 15 分 · 吃早饭' && Math.abs(clockAngle(clockMinuteHand) - 90) < 0.01 &&
    Math.abs(clockAngle(clockHourHand) - 217.5) < 0.01 && clockAngle(clockSecondHand) === 0 &&
    Math.abs(clockDotAngle(clockMinuteDot) - 90) < 0.01 && Math.abs(clockDotAngle(clockHourDot) - 217.5) < 0.01 &&
    Math.abs(clockBandCursorAngle() - 18.75) < 0.01 &&
    clockLiveRaw() === '早上，吃早饭', '拖分针时针跟随、读数与环盘游标实时预览');
  fireClockPointer(window, 'pointermove', clockPoint(180, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(270, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(355, 0.2), clockId);
  check(clockReadoutRaw() === '太阳 · 早上 8 时 · 上学' && clockAngle(clockMinuteHand) === 0 && Math.abs(clockAngle(clockHourHand) - 240) < 0.01 && clockPressed('school') === 'school',
    '分针靠近 12 磁吸整时并进入上学场景');
  fireClockPointer(window, 'pointermove', clockPoint(370, 0.2), clockId);
  check(/^太阳 · 早上 8 时 1 分 40 秒 · 上学$/.test(clockReadoutRaw()), '继续拨离开磁吸不丢累计角度');
  fireClockPointer(window, 'pointerup', clockPoint(370, 0.2), clockId);
  check(/^太阳 · 早上 8 时 1 分 .* · 上学$/.test(clockReadoutRaw()) && clockPressed('school') === 'school', '分针松手确认');
  clockEvent('breakfast').click();

  // 拖时针：7:00 顺拨一格到 8:00；顺拨一整圈到晚上 7 时，再逆拨一整圈回早上 7 时。
  clockId = nextClockPointer();
  fireClockPointer(clockHourHand, 'pointerdown', clockPoint(210, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(225, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(240, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(240, 0.2), clockId);
  check(clockReadoutRaw() === '太阳 · 早上 8 时 · 上学' && clockPressed('school') === 'school' &&
    Math.abs(clockAngle(clockHourHand) - 240) < 0.01 && clockAngle(clockMinuteHand) === 0 && clockAngle(clockSecondHand) === 0 &&
    Math.abs(clockBandCursorAngle() - 30) < 0.01, '时针顺拨一格到早上 8 时并归零分秒，环盘游标同步且显示上学');
  clockEvent('breakfast').click();
  clockId = nextClockPointer();
  fireClockPointer(clockHourHand, 'pointerdown', clockPoint(210, 0.2), clockId);
  for (const degrees of [240, 270, 300, 330, 0, 30, 60, 90, 120, 150, 180, 210]) {
    fireClockPointer(window, 'pointermove', clockPoint(degrees, 0.2), clockId);
  }
  fireClockPointer(window, 'pointerup', clockPoint(210, 0.2), clockId);
  check(clockReadoutRaw() === '月亮 · 晚上 7 时 · 吃晚饭' && clockPressed('dinner') === 'dinner' &&
    Math.abs(clockAngle(clockHourHand) - 210) < 0.01 && clockAngle(clockMinuteHand) === 0, '时针顺拨一整圈到晚上 7 时');
  clockId = nextClockPointer();
  fireClockPointer(clockHourHand, 'pointerdown', clockPoint(210, 0.2), clockId);
  for (const degrees of [180, 150, 120, 90, 60, 30, 0, 330, 300, 270, 240, 210]) {
    fireClockPointer(window, 'pointermove', clockPoint(degrees, 0.2), clockId);
  }
  fireClockPointer(window, 'pointerup', clockPoint(210, 0.2), clockId);
  check(clockReadoutRaw() === '太阳 · 早上 7 时 · 吃早饭' && Math.abs(clockAngle(clockHourHand) - 210) < 0.01,
    '从晚上 7 时逆拨一整圈回早上 7 时');

  // 6:30 拖到 8 的位置，分针秒针按动效收拢到 12，并立即确认 8:00:00。
  clockId = nextClockPointer();
  fireClockPointer(clockMinuteHand, 'pointerdown', clockPoint(0, 0.2), clockId);
  for (const degrees of [330, 270, 180]) fireClockPointer(window, 'pointermove', clockPoint(degrees, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(180, 0.2), clockId);
  check(clockReadoutRaw() === '太阳 · 早上 6 时 30 分' && clockAngle(clockMinuteHand) === 180 && Math.abs(clockAngle(clockHourHand) - 195) < 0.01,
    '分针逆拨半圈到 6:30');
  clockId = nextClockPointer();
  fireClockPointer(clockHourHand, 'pointerdown', clockPoint(195, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(225, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(225, 0.2), clockId);
  check(clockReadoutRaw() === '太阳 · 早上 8 时 · 上学' && Math.abs(clockAngle(clockHourHand) - 240) < 0.01 &&
    clockAngle(clockMinuteHand) === 0 && clockAngle(clockSecondHand) === 0, '6:30 拖时针到 8：立即显示 8:00:00 且分秒归零');
  clockEvent('breakfast').click();
  clockId = nextClockPointer();
  fireClockPointer(clockMinuteHand, 'pointerdown', clockPoint(0, 0.2), clockId);
  for (const degrees of [330, 270, 180]) fireClockPointer(window, 'pointermove', clockPoint(degrees, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(180, 0.2), clockId);
  clockId = nextClockPointer();
  fireClockPointer(clockHourHand, 'pointerdown', clockPoint(195, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(215, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(215, 0.2), clockId);
  check(clockReadoutRaw() === '太阳 · 早上 7 时 · 吃早饭' && Math.abs(clockAngle(clockHourHand) - 210) < 0.01 && clockPressed('breakfast') === 'breakfast', '6:30 顺拨小角度落到 7:00');
  clockEvent('breakfast').click();
  clockId = nextClockPointer();
  fireClockPointer(clockMinuteHand, 'pointerdown', clockPoint(0, 0.2), clockId);
  for (const degrees of [330, 270, 180]) fireClockPointer(window, 'pointermove', clockPoint(degrees, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(180, 0.2), clockId);
  check(clockReadoutRaw() === '太阳 · 早上 6 时 30 分', '回到 6:30 准备逆拨小角度');
  clockId = nextClockPointer();
  fireClockPointer(clockHourHand, 'pointerdown', clockPoint(195, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(175, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(175, 0.2), clockId);
  check(clockReadoutRaw() === '太阳 · 早上 6 时 · 日出' && clockPressed('sunrise') === 'sunrise' && Math.abs(clockAngle(clockHourHand) - 180) < 0.01, '6:30 逆拨小角度落到 6:00 并显示日出');
  clockEvent('breakfast').click();

  // 拖秒针：分针时针都跟随；满一圈进 1 分钟，松手吸附整秒。
  clockId = nextClockPointer();
  fireClockPointer(clockSecondHand, 'pointerdown', clockPoint(0, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(60, 0.2), clockId);
  check(/^太阳 · 早上 7 时 10 秒 · 吃早饭$/.test(clockReadoutRaw()) && Math.abs(clockAngle(clockSecondHand) - 60) < 0.01 &&
    Math.abs(clockAngle(clockMinuteHand) - 1) < 0.01 && Math.abs(clockAngle(clockHourHand) - (210 + 10 / 120)) < 0.01,
    '拖秒针分针时针都跟随');
  for (const degrees of [150, 240, 330, 420]) fireClockPointer(window, 'pointermove', clockPoint(degrees, 0.2), clockId);
  check(/^太阳 · 早上 7 时 1 分 10 秒 · 吃早饭$/.test(clockReadoutRaw()) && Math.abs(clockAngle(clockSecondHand) - 60) < 0.01,
    '拖秒针满一圈分针进 1 分钟');
  fireClockPointer(window, 'pointerup', clockPoint(420, 0.2), clockId);
  check(/^太阳 · 早上 7 时 1 分 10 秒 · 吃早饭$/.test(clockReadoutRaw()) && Math.abs(clockAngle(clockSecondHand) - 60) < 0.01,
    '秒针松手停在整秒');
  clockKey(clockMinuteHand, 'ArrowRight');
  check(/^太阳 · 早上 7 时 6 分 10 秒 · 吃早饭$/.test(clockReadoutRaw()), '方向键每次转分针 30 度');
  clockKey(clockMinuteHand, 'ArrowLeft');
  check(/^太阳 · 早上 7 时 1 分 10 秒 · 吃早饭$/.test(clockReadoutRaw()), '方向键可反向拨回');

  // 时间带：点按吸附整点；拖动中自动走秒不改预览；取消恢复起点；键盘步进。
  clockEvent('breakfast').click();
  let clockBandId = nextClockPointer();
  fireClockPointer(clockBand, 'pointerdown', clockBandPoint(12 * 3600), clockBandId);
  fireClockPointer(window, 'pointerup', clockBandPoint(12 * 3600), clockBandId);
  check(clockReadoutRaw() === '太阳 · 中午 12 时 · 吃午饭' && clockPressed('lunch') === 'lunch' &&
    Math.abs(clockAngle(clockHourHand)) < 0.01 && clockAngle(clockMinuteHand) === 0 &&
    clockBand.getAttribute('aria-valuenow') === '360' && clockBand.getAttribute('aria-valuetext') === '中午 12 时',
    '点时间带 12 时吸附整点并显示午饭');
  clockEvent('breakfast').click();
  clockGet('clock-auto').click();
  check(clockGet('clock-auto').getAttribute('aria-checked') === 'true', '开关可开启');
  clockBandId = nextClockPointer();
  const clockPreviewAt = clockBandPoint(19 * 3600 + 12 * 60);
  fireClockPointer(clockBand, 'pointerdown', clockBandPoint(19 * 3600), clockBandId);
  fireClockPointer(window, 'pointermove', clockPreviewAt, clockBandId);
  const previewReadout = clockReadoutRaw();
  await delay(1250);
  check(clockReadoutRaw() === previewReadout && previewReadout === '月亮 · 晚上 7 时 12 分 · 吃晚饭' &&
    clockBand.getAttribute('aria-valuenow') === '792', '时间带拖动期间自动走秒不改预览');
  fireClockPointer(window, 'pointerup', clockPreviewAt, clockBandId);
  check(clockReadoutRaw() === '月亮 · 晚上 7 时 · 吃晚饭' && clockBand.getAttribute('aria-valuenow') === '780' &&
    Math.abs(clockAngle(clockHourHand) - 210) < 0.01 && clockAngle(clockMinuteHand) === 0, '松手先解除回写限制再吸附整点并同步钟面');
  await delay(1150);
  check(/^月亮 · 晚上 7 时 1 秒 · 吃晚饭$/.test(clockReadoutRaw()), '时间带松手后自动走秒恢复');
  clockGet('clock-auto').click();
  check(clockGet('clock-auto').getAttribute('aria-checked') === 'false', '开关可关闭');

  clockEvent('breakfast').click();
  clockBandId = nextClockPointer();
  fireClockPointer(clockBand, 'pointerdown', clockBandPoint(12 * 3600), clockBandId);
  fireClockPointer(window, 'pointermove', clockBandPoint(19 * 3600 + 12 * 60), clockBandId);
  check(clockReadoutRaw() === '月亮 · 晚上 7 时 12 分 · 吃晚饭', '时间带拖动预览实时联动');
  fireClockPointer(window, 'pointercancel', clockBandPoint(19 * 3600 + 12 * 60), clockBandId);
  check(clockReadoutRaw() === '太阳 · 早上 7 时 · 吃早饭' && clockPressed('breakfast') === 'breakfast' &&
    clockBand.getAttribute('aria-valuenow') === '60' && Math.abs(clockAngle(clockHourHand) - 210) < 0.01, '时间带取消恢复起点');

  // 拖动事件环期间方向键、Home、End 被忽略；取消后读数与事件环统一按钟面正式时刻恢复。
  clockEvent('breakfast').click();
  clockBandId = nextClockPointer();
  fireClockPointer(clockBand, 'pointerdown', clockBandPoint(7 * 3600), clockBandId);
  fireClockPointer(window, 'pointermove', clockBandPoint(10 * 3600), clockBandId);
  check(clockReadoutRaw() === '太阳 · 上午 10 时 · 上学' && clockBand.getAttribute('aria-valuetext') === '上午 10 时',
    '事件环拖动预览 10 时');
  clockKey(clockBand, 'ArrowRight');
  clockKey(clockBand, 'Home');
  clockKey(clockBand, 'End');
  check(clockReadoutRaw() === '太阳 · 上午 10 时 · 上学' && clockBand.getAttribute('aria-valuetext') === '上午 10 时',
    '拖动期间方向键与 Home/End 不改变预览与正式时刻');
  fireClockPointer(window, 'pointercancel', clockBandPoint(10 * 3600), clockBandId);
  check(clockReadoutRaw() === '太阳 · 早上 7 时 · 吃早饭' && clockBand.getAttribute('aria-valuenow') === '60' &&
    clockBand.getAttribute('aria-valuetext') === '早上 7 时' && Math.abs(clockBandCursorAngle() - 15) < 0.01,
    '拖动中按方向键后取消：读数与事件环统一恢复早上 7 时');
  clockKey(clockBand, 'ArrowRight');
  check(clockReadoutRaw() === '太阳 · 早上 8 时 · 上学' && clockBand.getAttribute('aria-valuenow') === '120', '时间带方向键每次移动一小时');
  clockKey(clockBand, 'Home');
  check(clockReadoutRaw() === '太阳 · 早上 6 时 · 日出' && clockPressed('sunrise') === 'sunrise', '时间带 Home 到起点 6 时并显示日出');
  clockKey(clockBand, 'End');
  check(clockReadoutRaw() === '月亮 · 凌晨 5 时 · 睡觉啦' && clockPressed('sleep') === 'sleep', '时间带 End 到次日 5 时并处于睡觉场景');

  // 睡觉区间跨午夜与 6 时退出。
  clockKey(clockBand, 'Home');
  check(clockReadoutRaw() === '太阳 · 早上 6 时 · 日出', '回到早上 6 时');
  clockId = nextClockPointer();
  fireClockPointer(clockMinuteHand, 'pointerdown', clockPoint(0, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(340, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(348, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(348, 0.2), clockId);
  check(clockReadoutRaw() === '月亮 · 凌晨 5 时 58 分 · 睡觉啦' && clockPressed('sleep') === 'sleep' && clockLiveRaw() === '凌晨，睡觉啦',
    '05:58 处于跨午夜的睡觉场景');
  clockId = nextClockPointer();
  fireClockPointer(clockMinuteHand, 'pointerdown', clockPoint(348, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(20, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(0, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(0, 0.2), clockId);
  check(clockReadoutRaw() === '太阳 · 早上 6 时 · 日出' && clockPressed('sunrise') === 'sunrise' && clockLiveRaw() === '早上，日出', '早上 6 时退出睡觉场景并进入日出');
  clockEvent('sleep').click();
  check(clockReadoutRaw() === '月亮 · 晚上 9 时 · 睡觉啦' && clockPressed('sleep') === 'sleep', '点睡觉定位到晚上 9 时');
  clockId = nextClockPointer();
  fireClockPointer(clockMinuteHand, 'pointerdown', clockPoint(0, 0.2), clockId);
  for (const degrees of [90, 180, 270, 0, 90, 180, 270, 0, 90, 180, 270, 0]) {
    fireClockPointer(window, 'pointermove', clockPoint(degrees, 0.2), clockId);
  }
  fireClockPointer(window, 'pointerup', clockPoint(0, 0.2), clockId);
  check(clockReadoutRaw() === '月亮 · 午夜 12 时 · 睡觉啦' && clockPressed('sleep') === 'sleep' && clockLiveRaw() === '午夜，睡觉啦' &&
    Math.abs(clockAngle(clockHourHand)) < 0.01 && clockAngle(clockMinuteHand) === 0, '午夜 12 时读数与睡觉场景连续');

  // 显示秒针开关：隐藏时秒针与刻度圆点不可见、不可拖，自动走秒关闭并禁用；恢复后再次可用。
  clockEvent('breakfast').click();
  check(clockGet('clock-show-seconds').getAttribute('aria-checked') === 'true' &&
    getComputedStyle(clockSecondHand).display !== 'none' && getComputedStyle(clockSecondDot).display !== 'none',
    '显示秒针时秒针与刻度圆点可见');
  clockGet('clock-auto').click();
  check(clockGet('clock-auto').getAttribute('aria-checked') === 'true', '显示秒针时可开启自动走');
  clockGet('clock-show-seconds').click();
  check(clockGet('clock-show-seconds').getAttribute('aria-checked') === 'false' &&
    getComputedStyle(clockSecondHand).display === 'none' &&
    getComputedStyle(clockSecondDot).display === 'none' &&
    clockGet('clock-auto').disabled && clockGet('clock-auto').getAttribute('aria-checked') === 'false',
    '隐藏秒针同时关闭并禁用自动走，秒针与刻度圆点不可见');
  const clockHiddenReadout = clockReadoutRaw();
  await delay(1100);
  check(clockReadoutRaw() === clockHiddenReadout, '隐藏秒针后自动走秒停止');
  clockId = nextClockPointer();
  fireClockPointer(clockSecondHand, 'pointerdown', clockPoint(0, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(60, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(60, 0.2), clockId);
  check(clockReadoutRaw() === clockHiddenReadout, '隐藏秒针时秒针不可拖');
  clockGet('clock-show-seconds').click();
  check(clockGet('clock-show-seconds').getAttribute('aria-checked') === 'true' &&
    getComputedStyle(clockSecondHand).display !== 'none' && getComputedStyle(clockSecondDot).display !== 'none' &&
    !clockGet('clock-auto').disabled && clockGet('clock-auto').getAttribute('aria-checked') === 'false',
    '重新显示秒针并恢复自动走开关');
  clockId = nextClockPointer();
  fireClockPointer(clockSecondHand, 'pointerdown', clockPoint(0, 0.2), clockId);
  fireClockPointer(window, 'pointermove', clockPoint(60, 0.2), clockId);
  fireClockPointer(window, 'pointerup', clockPoint(60, 0.2), clockId);
  check(/^太阳 · 早上 7 时 10 秒 · 吃早饭$/.test(clockReadoutRaw()), '重新显示后秒针可再次拨动');
  clockEvent('breakfast').click();

  // 显示事件环开关：关闭后圆环隐藏、钟面居中放大，钟表仍可正常操作；再次打开恢复。
  clockEvent('breakfast').click();
  clockGet('clock-show-ring').click();
  check(clockGet('clock-show-ring').getAttribute('aria-checked') === 'false' && clockRingWrap.hidden &&
    getComputedStyle(clockRingWrap).display === 'none' && clockGet('clock-page').classList.contains('clock-page--no-ring') &&
    clockReadoutRaw() === '太阳 · 早上 7 时 · 吃早饭', '关闭后事件环隐藏，钟面与读数保留');
  clockGet('clock-show-ring').click();
  check(clockGet('clock-show-ring').getAttribute('aria-checked') === 'true' && !clockRingWrap.hidden &&
    !clockGet('clock-page').classList.contains('clock-page--no-ring') &&
    clockBand.getAttribute('aria-valuenow') === '60' && Math.abs(clockBandCursorAngle() - 15) < 0.01,
    '重新打开事件环后恢复显示并与当前时刻同步');

  // 切页暂停、回来续走。
  clockEvent('breakfast').click();
  clockGet('clock-auto').click();
  await delay(1100);
  const beforeLeave = clockReadoutRaw();
  check(/^太阳 · 早上 7 时 1 秒 · 吃早饭$/.test(beforeLeave), '自动走秒从早上 7 时走 1 秒');
  await visit('addsub');
  await delay(2200);
  await visit('clockIntro');
  check(clockReadoutRaw() === beforeLeave && clockGet('clock-auto').getAttribute('aria-checked') === 'true', '切页期间秒针暂停，返回停在离开时的时刻');
  await delay(1100);
  check(/^太阳 · 早上 7 时 2 秒 · 吃早饭$/.test(clockReadoutRaw()), '切回后秒针继续走');
  clockGet('clock-auto').click();
  check(clockGet('clock-auto').getAttribute('aria-checked') === 'false', '测试后关闭自动走');

  cells.lastStepTest = pageTypes['ten-frame']({title: '末步'}, {
    examples: () => [{inside: 7, outside: 3}],
    steps: () => [{message: '第一步', equation: '7 + 3', action: '看答案'},
      {message: '完成', equation: '10', action: '多余按钮', move: 1}]
  });
  addItem('讲台', {id: 'lastStepTest', title: '末步'});
  const lesson = await visit('lastStepTest');
  lesson.getElementById('ten-result').click();
  check(lesson.getElementById('ten-move').hidden && lesson.getElementById('ten-result').hidden &&
    lesson.getElementById('ten-step').textContent === '完成', '末步忽略多余动作');
  lesson.getElementById('ten-reset').click();
  check(!lesson.getElementById('ten-result').hidden, '重置恢复首步操作');

  // 认识图形：纯几何、四课交互、共享拖放扩展与平板规则。
  const boxFaces = SolidGeometry.boxFaces({w: 68, d: 44, h: 46});
  const cubeFaces = SolidGeometry.cubeFaces({side: 52});
  const cylFaces = SolidGeometry.cylinderFaces({r: 27, h: 62});
  const sphereData = SolidGeometry.sphere({r: 32});
  const prismFaces = SolidGeometry.prismFaces({side: 52, h: 56});
  check(boxFaces.length === 3 && boxFaces.every(f => f.planeShape === 'rectangle' && f.realSize.w && f.realSize.h),
    '长方体三个可见面保留真实边长');
  check(cubeFaces.length === 3 && cubeFaces.every(f => f.planeShape === 'square' && f.realSize.side === 52),
    '正方体三个可见面都是正方形');
  const ellipse = SolidGeometry.cylinderEllipse({r: 27, h: 62});
  check(cylFaces[0].planeShape === 'circle' && cylFaces[0].realSize.r === 27 &&
    Math.abs(ellipse.ry / ellipse.rx - 1 / Math.sqrt(3)) < 1e-6 &&
    cylFaces[0].path.includes('A ') && cylFaces[1].kind === 'curved',
    '圆柱顶面为精确等轴测椭圆且侧面为曲面');
  check(sphereData.faces.length === 0 && SolidGeometry.printableFaces(SolidGeometry.makeSolid('sphere')).length === 0,
    '球没有可拓印面');
  check(prismFaces.some(f => f.planeShape === 'triangle') && prismFaces.some(f => f.planeShape === 'rectangle'),
    '三棱柱有三角形和长方形面');
  const allFaces = ['box', 'cube', 'cylinder', 'sphere', 'prism'].flatMap(id => SolidGeometry.makeSolid(id).faces);
  check(new Set(allFaces.map(f => f.faceKey)).size === allFaces.length, 'faceKey 跨立体唯一');
  const shape = await visit('shapeIntro');
  const seeded = seed => {
    let state = seed;
    return () => {
      state = (state * 9301 + 49297) % 233280;
      return state / 233280;
    };
  };
  check(ShapeLessons.SORT_SHAPES.every(shapeId => ShapeLessons.REAL_OBJECTS[shapeId].length >= 8),
    '分一分实物池每种立体至少 8 件');
  const sortRoundA = ShapeLessons.makeSortRound({random: seeded(11)});
  const sortRoundB = ShapeLessons.makeSortRound({random: seeded(29)});
  const sortRoundNext = ShapeLessons.makeSortRound({random: seeded(11), previousIds: sortRoundA.map(card => card.id)});
  check(sortRoundA.length === 8 &&
    ShapeLessons.SORT_SHAPES.every(shapeId => sortRoundA.filter(card => card.shape === shapeId).length === 2) &&
    new Set(sortRoundA.map(card => card.id)).size === 8 &&
    sortRoundA.map(card => card.id).join() !== sortRoundB.map(card => card.id).join() &&
    sortRoundNext.every(card => !sortRoundA.some(previous => previous.id === card.id)),
    '分一分每轮随机抽 8 张（每种 2 张），换题不重复上一轮实物');
  check(ShapeLessons.PUZZLE_LEVELS.length >= 10 &&
    ShapeLessons.PUZZLE_LEVELS.every(level => level.slots.length === level.pieces.length &&
      ShapeLessons.solvePuzzleLevel(level)),
    '拼一拼题库至少 10 关，每关拼片数等于槽位数且可按 90 度步进同时落入不同空槽');
  const tangramLevel = ShapeLessons.PUZZLE_LEVELS.find(level => level.id === 'tangram-square');
  check(tangramLevel && tangramLevel.pieces.length === 7 &&
    tangramLevel.pieces.filter(piece => piece.shape === 'rightTriangle').length === 5 &&
    tangramLevel.pieces.filter(piece => piece.shape === 'square').length === 1 &&
    tangramLevel.pieces.filter(piece => piece.shape === 'parallelogram').length === 1 &&
    ShapeLessons.solvePuzzleLevel(tangramLevel),
    '七巧板关卡为 5 三角形 + 1 正方形 + 1 平行四边形且可解');
  const puzzleSeeds = [3, 17, 41, 73, 109];
  check(ShapeLessons.PUZZLE_LEVELS.every(level => puzzleSeeds.every(seed =>
    ShapeLessons.solvePuzzleLevel(ShapeLessons.makePuzzleRound(level, seeded(seed))))) &&
    new Set(ShapeLessons.makePuzzleDeck(seeded(9)).map(level => level.id)).size === ShapeLessons.PUZZLE_LEVELS.length &&
    ShapeLessons.PUZZLE_STARTERS.includes(ShapeLessons.makePuzzleDeck(seeded(9))[0].id),
    '每关随机初始朝向与拼片顺序后仍可解，随机关卡排序不重不漏且首关为入门关');
  check(ShapeLessons.PUZZLE_LEVELS.every(level =>
    ShapeLessons.puzzleDemoPairs(ShapeLessons.makePuzzleRound(level, seeded(5))).length === 2),
    '每关演示都能按当前随机拼片找到 2 组可放置组合');
  const feelCandidates = ShapeLessons.LESSON_CANDIDATES.map(id => SolidGeometry.makeSolid(id));
  const challenges = ShapeLessons.makeFeatureChallenges(feelCandidates);
  check(challenges.length >= 35 && challenges.every(f => ShapeLessons.uniqueCandidates(feelCandidates, f).length === 1),
    '摸一摸特征题库至少 35 题且每题恰好唯一匹配一个立体');
  const featureDeckA = ShapeLessons.makeFeatureDeck(feelCandidates, seeded(13));
  const featureDeckB = ShapeLessons.makeFeatureDeck(feelCandidates, seeded(31));
  check(featureDeckA.length === challenges.length &&
    Object.keys(featureDeckA[0]).length <= 2 &&
    featureDeckA.every((features, index) => index === 0 ||
      ShapeLessons.uniqueCandidates(feelCandidates, features)[0].id !==
        ShapeLessons.uniqueCandidates(feelCandidates, featureDeckA[index - 1])[0].id) &&
    featureDeckA.map(item => JSON.stringify(item)).join() !== featureDeckB.map(item => JSON.stringify(item)).join(),
    '摸一摸随机洗牌、首题优先简单题且相邻两题答案不同');
  const traceRoundA = ShapeLessons.makeTraceRound(seeded(7));
  const traceRoundB = ShapeLessons.makeTraceRound(seeded(19));
  check(traceRoundA.order.length === 5 && new Set(traceRoundA.order).size === 5 &&
    traceRoundA.order.join() !== traceRoundB.order.join() &&
    traceRoundA.params.box.w !== traceRoundA.params.box.h &&
    traceRoundA.params.box.h !== traceRoundA.params.box.d &&
    traceRoundA.params.box.w !== traceRoundA.params.box.d &&
    ShapeLessons.TRACE_SOLID_IDS.every(id => {
      const spec = SolidGeometry.makeSolid(id, {}, traceRoundA.params[id]);
      return id === 'sphere' ? spec.sphere !== null : spec.faces.length > 0;
    }),
    '描一描换题随机立体顺序与尺寸，长方体三边互不相等');
  check(ShapeLessons.uniqueCandidates(feelCandidates, {rolls: 'any', flatFaces: false})[0].id === 'sphere' &&
    ShapeLessons.uniqueCandidates(feelCandidates, {rolls: 'one-way', sameTopBottom: true})[0].id === 'cylinder' &&
    ShapeLessons.uniqueCandidates(feelCandidates, {allFacesEqualSquare: true})[0].id === 'cube' &&
    ShapeLessons.uniqueCandidates(feelCandidates, {slideWhenPushed: true}).length === 2,
    '四面滚只匹配球、单向滚只匹配圆柱、六面等大方只匹配正方体、滑动不等于推不动');

  // 无头虚拟时间下不产生真实帧，递增时间戳驱动 rectifyOutline 的 requestAnimationFrame。
  const shapeOriginalRaf = window.requestAnimationFrame;
  let shapeFrameTime = 0;
  window.requestAnimationFrame = callback => window.setTimeout(() => {
    shapeFrameTime += 2000;
    callback(shapeFrameTime);
  }, 0);
  async function flushShape(predicate, label = '等待 shapeIntro 动画', timeout = 12000) {
    const start = Date.now();
    while (!predicate()) {
      if (Date.now() - start > timeout) throw new Error('等待超时：' + label);
      for (const animation of shape.getAnimations({subtree: true})) {
        try { animation.finish(); } catch (error) {}
      }
      await delay(10);
    }
  }
  const shapePart = selector => shape.querySelector(selector);
  const shapeAll = selector => [...shape.querySelectorAll(selector)];
  const shapeDrag = (source, x, y) => {
    const box = source.getBoundingClientRect();
    const fire = (type, node, px, py) => node.dispatchEvent(new PointerEvent(type, {
      bubbles: true, composed: true, pointerType: 'touch', isPrimary: true, button: 0, clientX: px, clientY: py
    }));
    fire('pointerdown', source, box.left + box.width / 2, box.top + box.height / 2);
    fire('pointermove', shape, x, y);
    fire('pointerup', shape, x, y);
  };
  const dragTo = (source, target) => {
    const box = target.getBoundingClientRect();
    shapeDrag(source, box.left + box.width / 2, box.top + box.height / 2);
  };
  const svgClick = node => node.dispatchEvent(new MouseEvent('click', {bubbles: true, composed: true, detail: 0}));
  check(shapeAll('.shape-step').length === 4 && shapeAll('[data-shape-action]').length === 3 &&
    shape.getElementById('shape-feedback').getAttribute('role') === 'status',
    'shapeIntro 有四个进度点和三个固定图标按钮');
  check(shapeAll('.sort-card').length === 8 && shapeAll('.sort-basket').length === 4 &&
    shapeAll('.sort-card').filter(card => card.querySelector('[data-drag]') || card.hasAttribute('data-drag')).length === 8,
    '第 1 课 8 张实物卡与 4 个分类筐');

  // 第 1 课：演示 2 张后仍有 6 张可操作，孩子进度与演示进度分离。
  const demoButtons = shapePart('[data-shape-action="demo"]');
  await delay(80);
  const actionBoxBefore = demoButtons.getBoundingClientRect();
  const sortGridHeight = shapePart('.sort-cards').offsetHeight;
  demoButtons.click();
  check(shape.getElementById('shape-stage').classList.contains('is-demo-locked'), '演示期间操作区锁定');
  await flushShape(() => !shape.getElementById('shape-stage').classList.contains('is-demo-locked'), '第 1 课演示');
  check(shapeAll('.sort-card-placed.is-demo').length === 2 &&
    shapeAll('.sort-cards .sort-card:not([hidden])').length === 6,
    '第 1 课演示仅放 2 张，留 6 张给孩子');
  check(Math.abs(demoButtons.getBoundingClientRect().top - actionBoxBefore.top) < 2 &&
    shapePart('.sort-cards').offsetHeight === sortGridHeight &&
    shapeAll('.sort-card[hidden]').every(card => card.offsetHeight > 0 && getComputedStyle(card).visibility === 'hidden'),
    '演示卡隐藏后保留原格，网格高度与图标按钮行位置不变');

  const firstCard = shapePart('.sort-card:not([hidden])');
  const cardShape = firstCard.dataset.card;
  const correctBasket = shapePart('[data-basket="' + ShapeLessons.findRealObject(cardShape).shape + '"]');
  const wrongBasket = shapeAll('.sort-basket').find(b => b !== correctBasket);
  dragTo(firstCard, wrongBasket);
  check(wrongBasket.hasAttribute('data-answer-shake') && shapeAll('.sort-card-placed.is-placed').length === 0,
    '第 1 课拖错筐抖动且不推进');
  dragTo(firstCard, correctBasket);
  check(shapeAll('.sort-card-placed.is-placed').length === 1 && firstCard.hidden,
    '第 1 课拖对锁定并计数');
  // 再点选与键盘各分好一张，共 3 张孩子进度。
  const secondCard = shapePart('.sort-card:not([hidden])');
  const secondShape = ShapeLessons.findRealObject(secondCard.dataset.card).shape;
  secondCard.click();
  shapePart('[data-basket="' + secondShape + '"]').click();
  const thirdCard = shapePart('.sort-card:not([hidden])');
  const thirdShape = ShapeLessons.findRealObject(thirdCard.dataset.card).shape;
  thirdCard.focus();
  thirdCard.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, composed: true}));
  shapePart('[data-basket="' + thirdShape + '"]').dispatchEvent(
    new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, composed: true}));
  await delay(220);
  check(shapeAll('.sort-card-placed.is-placed').length === 3 &&
    shapeAll('.sort-cards .sort-card:not([hidden])').length === 3 &&
    shapeAll('.study-drag-ghost').length === 0,
    '第 1 课点选与键盘路径判定等价');
  shapePart('[data-shape-action="replay"]').click();
  await flushShape(() => !shape.getElementById('shape-stage').classList.contains('is-demo-locked'), '第 1 课演示');
  check(shapeAll('.sort-card-placed.is-demo').length === 2 &&
    shapeAll('.sort-card-placed.is-placed').length === 3 &&
    shapeAll('.sort-cards .sort-card:not([hidden])').length === 3,
    '分好 3 张再重播，仍剩 8−2−3=3 张可操作');
  shapePart('[data-shape-action="next"]').click();
  check(shapeAll('.sort-card').length === 8 && shapeAll('.sort-card-placed').length === 0,
    '第 1 课换一题清空演示与孩子进度');

  // 第 2 课：只点按，无拖放元素；特征唯一解。
  shapePart('.shape-step[data-lesson="2"]').click();
  check(shapeAll('.feel-item').length === 4 && shapeAll('[data-drag]').length === 0 &&
    shapeAll('.shape-icon-btn').every(btn => btn.getBoundingClientRect().width >= 44 && btn.getBoundingClientRect().height >= 44),
    '第 2 课四候选只点按且图标按钮触控区达标');
  const currentFeatures = shapePart('.feature-chips').dataset.features;
  const answerId = ShapeLessons.uniqueCandidates(feelCandidates, JSON.parse(shapePart('.feature-chips + .visually-hidden').textContent))[0].id;
  shapePart('[data-solid="' + (answerId === 'sphere' ? 'box' : 'sphere') + '"]').click();
  check(shapeAll('[data-answer-shake]').length > 0, '第 2 课点错抖动');
  shapePart('[data-solid="' + answerId + '"]').click();
  await delay(750);
  check(shapePart('.feature-chips').dataset.features === currentFeatures &&
    shapePart('.feel-item.is-matched'), '答对后保持本题，等待老师手动换题');
  shapePart('[data-shape-action="next"]').click();
  check(!shapePart('.feel-item.is-matched') && shapePart('.feature-chips').dataset.features !== currentFeatures,
    '主动换题后清除上题高亮');
  const cylinderBody = shapePart('[data-solid="cylinder"] .solid-body');
  shapePart('[data-feel="roll"]').click();
  await flushShape(() => cylinderBody.classList.contains('solid-view--lying') &&
    cylinderBody.getAnimations().length, '圆柱横放后开始直线运动');
  const rollFrames = cylinderBody.getAnimations()[0].effect.getKeyframes();
  check(rollFrames.some(frame => frame.transform.includes('translateX(-')) &&
    rollFrames.some(frame => /translateX\([1-9]/.test(frame.transform)), '圆柱横放后沿直线往返');
  shapePart('[data-feel="faces"]').click();
  const outlines = id => shapeAll('[data-solid="' + id + '"] .face-comparison').map(path => path.getAttribute('d'));
  await flushShape(() => outlines('cube').length === 3 && new Set(outlines('cube')).size === 1 &&
    outlines('box').length === 3, '正方体三个轮廓完全重合');
  check(new Set(outlines('box')).size === 3, '普通长方体三个面大小不同');
  check(getComputedStyle(shapePart('.feel-item')).touchAction === 'manipulation',
    '只点按的面使用 touch-action: manipulation');

  // 第 3 课：点击分流、固定四槽、演示清空。
  shapePart('.shape-step[data-lesson="3"]').click();
  check(shapeAll('.trace-slot').length === 4 && shapePart('#shape-arrow').textContent === '→',
    '第 3 课固定四槽与一个箭头');
  const hitPaths = shapeAll('[data-hit-face]');
  check(hitPaths.length === 11 && hitPaths.every(path => {
    const rect = path.getBoundingClientRect();
    return rect.width >= 44 && rect.height >= 44;
  }), '描一描每个面的透明补区至少 44×44');
  svgClick(shapePart('[data-face-key="cube:top"]'));
  await flushShape(() => shapePart('.shape-flight'), '第一个图形飞向槽位');
  svgClick(shapePart('[data-hit-face="cylinder:top"]'));
  check(shapePart('[data-solid="cylinder"] .solid-trace'), '点透明补区可触发对应面的拓印');
  shapePart('[data-shape-action="next"]').click();
  await flushShape(() => !shapePart('.shape-flight'), '快速拓印后换题清理飞行副本');
  check(!shapePart('.trace-slot[data-drag], .solid-trace, .solid-rectify'), '前一题不能填入新题槽位');
  const cylinderSide = shapePart('[data-solid="cylinder"] [data-face-key="cylinder:side"]');
  svgClick(cylinderSide);
  check(shape.getElementById('shape-feedback').textContent === '曲面不能拓印' &&
    shapeAll('.slot-preview[d]:not([d=""])').length === 0,
    '未选中结果图点圆柱侧面只提示曲面不能拓印');
  svgClick(shapePart('[data-solid="sphere"] .solid-face'));
  check(shape.getElementById('shape-feedback').textContent === '曲面不能拓印',
    '未选中结果图点球只提示不能拓印');
  // 拓印圆柱顶面得到圆，再选中圆 → 点球配对错但保留选中；点圆柱侧面（含曲面）走配对判对。
  svgClick(shapePart('[data-solid="cylinder"] [data-face-key="cylinder:top"]'));
  await flushShape(() => shapePart('.trace-slot[data-slot="circle"]')?.getAttribute('data-drag') !== null,
    '拓印圆柱顶面');
  const circleSlot = shapePart('.trace-slot[data-slot="circle"]');
  check(getComputedStyle(circleSlot).touchAction === 'none' &&
    getComputedStyle(shapePart('[data-slot="square"]')).touchAction === 'manipulation',
    '只有可拖动的结果槽接管手势');
  check(circleSlot.querySelector('.slot-preview').getAttribute('d') !== '', '圆柱顶面转正为圆并落入圆槽');
  const cubeTop = shapePart('[data-face-key="cube:top"]');
  svgClick(cubeTop);
  const mixedSquare = shapePart('.trace-slot[data-slot="square"]');
  await flushShape(() => mixedSquare.hasAttribute('data-drag'), '混合点选与拖放前拓印正方形');
  circleSlot.click();
  dragTo(mixedSquare, cubeTop);
  check(mixedSquare.classList.contains('is-matched') && !circleSlot.classList.contains('is-matched') &&
    !circleSlot.classList.contains('is-selected'), '先点圆再拖正方形，以实际拖动的图形配对');
  circleSlot.click();
  svgClick(shapePart('[data-solid="sphere"] .solid-face'));
  check(shapePart('[data-solid="sphere"] .solid-view').hasAttribute('data-answer-shake') &&
    shape.getElementById('shape-feedback').textContent !== '曲面不能拓印' &&
    circleSlot.classList.contains('is-selected'),
    '选中圆点球只触发一次配对错误反馈且保留选中');
  svgClick(shapePart('[data-solid="cylinder"] [data-face-key="cylinder:side"]'));
  check(circleSlot.classList.contains('is-matched') && !circleSlot.classList.contains('is-selected') &&
    shapePart('[data-solid="cylinder"] [data-face-key="cylinder:top"]').classList.contains('is-matched'),
    '选中圆点圆柱侧面（含曲面）走配对分支并亮起圆形顶面');
  shapePart('[data-shape-action="demo"]').click();
  check(shape.getElementById('shape-stage').classList.contains('is-demo-locked'), '第 3 课演示锁定操作区');
  await flushShape(() => !shape.getElementById('shape-stage').classList.contains('is-demo-locked'), '第 3 课完整演示');
  check(shapeAll('.trace-slot.is-matched').length === 0 &&
    shapeAll('.slot-preview[d]:not([d=""])').length === 0 &&
    shape.getElementById('shape-feedback').textContent === '轮到你啦',
    '第 3 课演示结束后清空示范图并恢复四个虚线槽');
  // 拓印正方体上面 → 正方形槽预览，再配对到正方体。
  svgClick(shapePart('[data-solid="cube"] [data-face-key="cube:top"]'));
  await flushShape(() => shapePart('.trace-slot[data-slot="square"]')?.getAttribute('data-drag') !== null, '拓印正方体上面');
  const squareSlot = shapePart('.trace-slot[data-slot="square"]');
  check(squareSlot.getAttribute('data-drag') !== null &&
    squareSlot.querySelector('.slot-preview').getAttribute('d') !== '' &&
    shapePart('[data-solid="cube"] .solid-outline-ghost') !== null,
    '拓印后原处保留淡轮廓且预览落入正方形槽');
  squareSlot.click();
  svgClick(shapePart('[data-solid="cube"] [data-face-key="cube:front"]'));
  check(squareSlot.classList.contains('is-matched') &&
    shapePart('[data-solid="cube"] [data-face-key="cube:top"]').classList.contains('is-matched'),
    '按形状类别配对判对并高亮同类面');

  shapePart('[data-shape-action="replay"]').click();
  await visit('addsub');
  await visit('shapeIntro');
  check(!shapePart('.is-demo-locked, .solid-trace, .solid-rectify, .solid-outline-ghost') &&
    !shapePart('.trace-slot.is-demo'), '描一描重播中切页，返回后没有演示残影或操作锁');

  // 第 4 课：题库随机、轮廓命中、旋转适配、七巧板与键盘分工。
  shapePart('.shape-step[data-lesson="4"]').click();
  const puzzleId = () => shapePart('.puzzle-board')?.dataset.puzzle ?? '';
  const levelDef = (id = puzzleId()) => ShapeLessons.PUZZLE_LEVELS.find(level => level.id === id);
  const goPuzzle = id => {
    for (let step = 0; step <= ShapeLessons.PUZZLE_LEVELS.length; step++) {
      if (puzzleId() === id) return;
      shapePart('[data-shape-action="next"]').click();
    }
    throw new Error('未切换到拼图关卡 ' + id);
  };
  const rotorAngle = pieceId => Number(shapePart('[data-unit="' + pieceId + '"] .piece-rotor').dataset.angle);
  const fitsSlot = (pieceId, slotId) => {
    const level = levelDef();
    const piece = level.pieces.find(item => item.id === pieceId);
    const slot = level.slots.find(item => item.id === slotId);
    return ShapeLessons.piecePredicate({...piece, angle: rotorAngle(pieceId)}, slot);
  };
  const rotateUntil = async (pieceId, predicate, label) => {
    for (let step = 0; step < 4 && !predicate(); step++) {
      const before = rotorAngle(pieceId);
      shapePart('[data-rotate="' + pieceId + '"]').click();
      await flushShape(() => rotorAngle(pieceId) !== before, label);
    }
    if (!predicate()) throw new Error('旋转后仍不满足条件：' + label);
  };
  const svgPoint = (x, y) => {
    const board = shapePart('.puzzle-board');
    const point = board.createSVGPoint();
    point.x = x;
    point.y = y;
    return point.matrixTransform(board.getScreenCTM());
  };
  check(ShapeLessons.PUZZLE_STARTERS.includes(puzzleId()) &&
    shapeAll('.puzzle-slot').length === levelDef().slots.length &&
    shapeAll('.puzzle-piece').length === levelDef().pieces.length &&
    shapeAll('.piece-rotate').every(btn => btn.getBoundingClientRect().width >= 44 && btn.getBoundingClientRect().height >= 44),
    '第 4 课首关从入门关随机抽取，槽位拼片与题库一致且旋转按钮触控区达标');
  goPuzzle('two-triangles-square');
  check(shapeAll('.puzzle-slot').length === 2 && shapeAll('.puzzle-piece').length === 2,
    '两块三角形拼正方形关卡两片两槽');
  shapePart('[data-shape-action="demo"]').click();
  check(shapePart('.puzzle-flight')?.getAnimations()[0].effect.getKeyframes().length > 2,
    '拼片演示沿曲线飞入');
  await flushShape(() => shapePart('.puzzle-flight')?.getAnimations()[0]?.effect.getTiming().direction === 'reverse',
    '拼片沿原路径拆回');
  await flushShape(() => !shapePart('.is-demo-locked'), '拼片演示结束');
  check(!shapePart('.puzzle-flight, .placed-shape, .puzzle-piece.is-demo'), '拆开后拼片归位');
  const firstSlot = shapePart('.puzzle-slot[data-slot="s0"]');
  const secondSlot = shapePart('.puzzle-slot[data-slot="s1"]');
  const firstBox = firstSlot.getBoundingClientRect();
  const secondBox = secondSlot.getBoundingClientRect();
  check(Math.abs(firstBox.width - secondBox.width) < 1 && Math.abs(firstBox.height - secondBox.height) < 1,
    '两个三角形槽外接矩形完全相同，须按轮廓命中');
  // 交换槽位 DOM 顺序后，轮廓命中仍按几何位置而非 DOM 顺序。
  const boardSlots = shapePart('.puzzle-board');
  boardSlots.insertBefore(secondSlot, firstSlot);
  // p1 先转到两个槽都不接受的角度，再验证拖错；随后转到允许角度判对。
  for (let step = 0; step < 4 && (fitsSlot('p1', 's0') || fitsSlot('p1', 's1')); step++) {
    const before = rotorAngle('p1');
    shapePart('[data-rotate="p1"]').click();
    await flushShape(() => rotorAngle('p1') !== before, '旋转拼片 p1 到不匹配角度');
  }
  check(!fitsSlot('p1', 's0') && !fitsSlot('p1', 's1'), '拼片 p1 已转到不匹配角度');
  shapeDrag(shapePart('[data-piece="p1"]'), secondBox.left + secondBox.width * 0.25, secondBox.top + secondBox.height * 0.75);
  check(shapePart('[data-placed="p1"]') === null && secondSlot.hasAttribute('data-answer-shake'),
    '角度不符时拖错并提示一次');
  await rotateUntil('p0', () => fitsSlot('p0', 's0'), '旋转拼片 p0 适配 s0');
  shapeDrag(shapePart('[data-piece="p0"]'), firstBox.left + firstBox.width * 0.75, firstBox.top + firstBox.height * 0.25);
  check(shapePart('[data-placed="p0"]') !== null, '交换槽位 DOM 顺序后仍从上方轮廓命中 s0');
  await rotateUntil('p1', () => fitsSlot('p1', 's1'), '旋转拼片 p1 适配 s1');
  shapeDrag(shapePart('[data-piece="p1"]'), secondBox.left + secondBox.width * 0.48, secondBox.top + secondBox.height * 0.52);
  check(shapePart('[data-placed="p1"]') !== null && shapeAll('.puzzle-slot.is-locked').length === 2,
    '下三角靠近公共边仍能落位，不受上一手势影响');
  // 长方形按允许角度、正方形任意 90 度朝向均判对。
  goPuzzle('two-rectangles-square');
  await rotateUntil('p1', () => fitsSlot('p1', 's1'), '旋转长方形拼片 p1');
  dragTo(shapePart('[data-piece="p1"]'), shapePart('.puzzle-slot[data-slot="s1"]'));
  check(shapePart('[data-placed="p1"]') !== null, '长方形按允许角度判对');
  goPuzzle('four-squares-square');
  check(shapeAll('.puzzle-slot').length === 4 && shapeAll('.puzzle-piece').length === 4,
    '四块正方形拼大正方形关卡四片四槽');
  dragTo(shapePart('[data-piece="p1"]'), shapePart('.puzzle-slot[data-slot="s0"]'));
  check(shapePart('[data-placed="p1"]') !== null, '正方形任意 90 度朝向判对');
  const resizingPiece = shapePart('[data-piece="p0"]');
  const resizeStart = resizingPiece.getBoundingClientRect();
  const resizePointer = (type, offset) => resizingPiece.dispatchEvent(new PointerEvent(type, {
    bubbles: true, composed: true, pointerType: 'touch', isPrimary: true, pointerId: 11,
    button: 0, clientX: resizeStart.left + offset, clientY: resizeStart.top + 12
  }));
  resizePointer('pointerdown', 12);
  resizePointer('pointermove', 36);
  check(shapePart('[data-drag-origin]'), '转屏前拼片处于拖动中');
  window.dispatchEvent(new Event('resize'));
  resizePointer('pointerup', 36);
  check(!shapePart('[data-drag-origin], .study-drag-ghost') && shapeAll('.placed-shape').length === 1,
    '视口变化时取消拖动，保留先前落位');
  shapePart('[data-shape-action="demo"]').click();
  check(shapePart('.placed-shape[data-demo]'), '切页前演示已开始');
  await visit('addsub');
  await visit('shapeIntro');
  check(shapePart('#shape-stage').getAttribute('aria-busy') === 'false' &&
    !shapePart('.is-demo-locked, .placed-shape[data-demo], .puzzle-piece.is-demo') &&
    shapePart('[data-placed="p1"]'), '演示中切页再返回，保留已拼图形并解除锁定');
  const activateSlot = (slotId, key) => {
    const slot = shapePart('.puzzle-slot[data-slot="' + slotId + '"]');
    slot.focus();
    slot.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}));
  };
  shapePart('[data-piece="p0"]').click();
  activateSlot('s0', 'Enter');
  check(shapeAll('.placed-shape').length === 1, '已占用槽不可重复放置');
  activateSlot('s1', 'Enter');
  shapePart('[data-piece="p2"]').click();
  activateSlot('s2', ' ');
  check(shapeAll('.puzzle-slot.is-locked').length === 3 && shapeAll('.placed-shape').length === 3,
    '返回后可用 Enter 和空格确认空槽');
  // 新增教辅题型：两块三角形拼大三角形；七巧板平行四边形可旋转配对。
  goPuzzle('two-triangles-big-triangle');
  await rotateUntil('p0', () => fitsSlot('p0', 's0'), '旋转拼片 p0 适配大三角关卡');
  const bigFirstBox = shapePart('.puzzle-slot[data-slot="s0"]').getBoundingClientRect();
  shapeDrag(shapePart('[data-piece="p0"]'), bigFirstBox.left + bigFirstBox.width * 0.75, bigFirstBox.top + bigFirstBox.height * 0.25);
  check(shapePart('[data-placed="p0"]') !== null, '两块三角形拼大三角形关卡 p0 可落入轮廓');
  goPuzzle('tangram-square');
  check(shapeAll('.puzzle-slot').length === 7 && shapeAll('.puzzle-piece').length === 7 &&
    shapeAll('.puzzle-slot .slot-shape').every(node => node.getAttribute('d') !== ''),
    '七巧板关卡 7 槽 7 片且全部有轮廓');
  await rotateUntil('p4', () => fitsSlot('p4', 's4'), '旋转七巧板平行四边形');
  const paraPoint = svgPoint(67, 91);
  shapeDrag(shapePart('[data-piece="p4"]'), paraPoint.x, paraPoint.y);
  check(shapePart('[data-placed="p4"]') !== null, '七巧板平行四边形按轮廓命中并判对');
  // 多指与拖动中旋转无效：非主指针与拖动期间的旋转按钮点击不改变拼片角度。
  const rotateBtn = shapePart('[data-rotate="p0"]');
  const angleBeforeMulti = rotorAngle('p0');
  const primaryPiece = shapePart('[data-piece="p0"]');
  const multiStart = primaryPiece.getBoundingClientRect();
  const touchEvent = (type, primary, dx) => new PointerEvent(type, {
    bubbles: true, composed: true, cancelable: true, isPrimary: primary, button: 0,
    pointerType: 'touch', pointerId: primary ? 21 : 22,
    clientX: multiStart.left + dx, clientY: multiStart.top + 12
  });
  primaryPiece.dispatchEvent(touchEvent('pointerdown', true, 8));
  primaryPiece.dispatchEvent(touchEvent('pointermove', true, 28));
  const nonPrimary = touchEvent('pointerdown', false, 8);
  rotateBtn.dispatchEvent(nonPrimary);
  rotateBtn.dispatchEvent(touchEvent('pointerup', false, 8));
  rotateBtn.dispatchEvent(touchEvent('click', false, 8));
  check(nonPrimary.defaultPrevented && primaryPiece.hasAttribute('data-drag-origin') &&
    !primaryPiece.querySelector('.piece-rotor').getAnimations().length &&
    rotorAngle('p0') === angleBeforeMulti, '第一指拖动时第二指点击旋转不改变拼片');
  primaryPiece.dispatchEvent(touchEvent('pointercancel', true, 28));
  check(!shapePart('.study-drag-ghost, [data-drag-origin]'), '系统取消后无拖影');
  // 键盘：拼片 Enter 选中、R 旋转；旋转按钮 Enter 旋转。
  shapePart('[data-piece="p0"]').focus();
  shapePart('[data-piece="p0"]').dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, composed: true}));
  check(shapePart('[data-piece="p0"]').classList.contains('is-selected'), '拼片 Enter 只做选中');
  const beforeAngle = rotorAngle('p0');
  shapePart('[data-piece="p0"]').dispatchEvent(new KeyboardEvent('keydown', {key: 'r', bubbles: true, composed: true}));
  await flushShape(() => rotorAngle('p0') !== beforeAngle, '键盘 R 旋转');
  check(rotorAngle('p0') === (beforeAngle + 90) % 360, '拼片上 R 旋转 90 度');
  const beforeDouble = rotorAngle('p0');
  rotateBtn.click();
  rotateBtn.click();
  await flushShape(() => rotorAngle('p0') === (beforeDouble + 180) % 360, '连点两次累计转动 180 度');

  // 共享拖放扩展：onDrop 返回 false 时拖影回原位（而非错目标中心）。
  cells.dragRejectTest = {
    styles: ['shared/drag-move.css'],
    template: '<div class="drag-box"><button type="button" data-drag="1" id="src" aria-label="源">A</button>' +
      '<button type="button" data-drop="1" id="dst" aria-label="目标">B</button></div>',
    mount(cellRoot) {
      const src = cellRoot.getElementById('src');
      const dst = cellRoot.getElementById('dst');
      mountDragMove(cellRoot, {
        canDrop: () => true,
        onDrop: () => false
      });
      return {};
    }
  };
  addItem('练习', {id: 'dragRejectTest', title: '拖放回退测试'});
  const rejectRoot = await visit('dragRejectTest');
  const rSrc = rejectRoot.getElementById('src');
  const rDst = rejectRoot.getElementById('dst');
  const rSrcBox = rSrc.getBoundingClientRect();
  const rDstBox = rDst.getBoundingClientRect();
  const fireReject = (type, node, x, y) => node.dispatchEvent(new PointerEvent(type, {
    bubbles: true, composed: true, isPrimary: true, button: 0, clientX: x, clientY: y
  }));
  fireReject('pointerdown', rSrc, rSrcBox.left + rSrcBox.width / 2, rSrcBox.top + rSrcBox.height / 2);
  fireReject('pointermove', rejectRoot, rDstBox.left + rDstBox.width / 2, rDstBox.top + rDstBox.height / 2);
  fireReject('pointerup', rejectRoot, rDstBox.left + rDstBox.width / 2, rDstBox.top + rDstBox.height / 2);
  const rejectedGhost = rejectRoot.querySelector('.study-drag-ghost');
  check(rejectedGhost !== null && rejectedGhost.classList.contains('study-drag-settling'),
    'onDrop 返回 false 时拖影进入回退动画');
  const probe = rejectRoot.ownerDocument.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;';
  rejectRoot.append(probe);
  const origin = probe.getBoundingClientRect();
  probe.remove();
  const ghostOffset = rejectedGhost.style.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/);
  check(ghostOffset && Math.abs(Number(ghostOffset[1]) - (rSrcBox.left - origin.left)) < 2 &&
    Math.abs(Number(ghostOffset[2]) - (rSrcBox.top - origin.top)) < 2,
    '拖错时拖影朝原位收拢而非错目标中心');

  window.requestAnimationFrame = shapeOriginalRaf;

  const previous = currentId;
  let attempts = 0;
  cells.retryTest = {
    styles: [], template: '<div></div>',
    mount() {
      if (++attempts === 1) throw new Error('模拟首次挂载失败');
    }
  };
  addItem('练习', {id: 'retryTest', title: '重试测试'});
  await openItem(findItem('retryTest'));
  check(!pageError.hidden && currentId === previous && !document.querySelector('[data-page="retryTest"]'), '挂载失败回滚');
  check(localStorage.getItem('study-center-current') === previous, '失败页不写入存储');
  pageError.querySelector('button').click();
  while (stageBody.hasAttribute('aria-busy')) await delay(10);
  check(attempts === 2 && currentId === 'retryTest', '挂载失败可重试');

  for (const id of Object.keys(CELL_CONFIG)) await visit(id);
  {
    let media, synthesized = 0;
    const states = [];
    const player = createSpeechPlayer({
      setTimeout:window.setTimeout.bind(window), clearTimeout:window.clearTimeout.bind(window),
      Audio:class {
        constructor() { media = this; }
        play() { this.onplaying(); }
        pause() {}
      },
      speechSynthesis:{getVoices:() => [], speak() { synthesized++; }},
      SpeechSynthesisUtterance:class {}
    }, {onState:state => states.push(state)});
    player.play({text:'山'});
    check(media?.src === 'shared/audio/tts/zh-CN/5c71.mp3' && states.at(-1) === 'playing',
      '默认播放器优先使用共享录音');
    media.onended();
    player.play({text:'无此录音！'});
    check(states.at(-1) === 'unsupported' && !synthesized, '缺录音不隐式切换到系统朗读');
    player.play({text:'moon',lang:'en-US'});
    media.onerror();
    check(states.at(-1) === 'error' && !synthesized, '录音异常不隐式切换到系统朗读');
  }
  {
    const navIds = [...document.querySelectorAll('#nav .item')].map(item => item.dataset.id);
    check(navIds.includes('addsub') && !navIds.includes('makeTenPractice') && !navIds.includes('commutativePractice'),
      '隐藏页卡不出现在目录');
  }
  {
    const game = await visit('eggGuard');
    // iPad 媒体会话只在游戏中持有，系统中断后让下一次交互恢复音频。
    {
      const root = new EventTarget();
      root.host = new EventTarget();
      const audioSession = {type:'auto'};
      const ctx = {state:'interrupted', resume() { this.state = 'running'; return Promise.resolve(); }};
      const session = createGameAudioSession({navigator:{audioSession}},root,() => ctx);
      check(audioSession.type === 'auto', '注册时不抢占媒体会话');
      session.activate();
      session.activate();
      root.dispatchEvent(new Event('click'));
      check(audioSession.type === 'playback' && ctx.state === 'running', '点击恢复中断的游戏音频');
      root.host.dispatchEvent(new Event('study-cell-hide'));
      ctx.state = 'suspended';
      root.dispatchEvent(new Event('click'));
      check(audioSession.type === 'auto' && ctx.state === 'suspended', '切页归还会话且不再恢复声音');
      audioSession.type = 'play-and-record';
      session.activate();
      session.release();
      check(audioSession.type === 'play-and-record', '不覆盖其他用途的音频会话');
    }
    // iPad 桌面模式即使没有可用的 Web Audio，也能直接播放音乐和命中声。
    {
      const tracks = [];
      const root = {ownerDocument:{createElement() {
        const track = new EventTarget();
        Object.assign(track,{paused:true, currentTime:0, getAttribute:() => track.src,
          play(){ this.paused = false; return Promise.resolve(); }, pause(){ this.paused = true; }});
        tracks.push(track);
        return track;
      }}, getElementById:() => document.createElement('button')};
      const env = {navigator:{platform:'MacIntel',maxTouchPoints:5},location:{protocol:'https:'}};
      check(usePadMedia({navigator:{userAgent:'iPad'}}) && !usePadMedia({navigator:{platform:'MacIntel',maxTouchPoints:0}}), '识别 iPad 和普通桌面 Mac');
      const sound = createEggSound(env,root);
      sound.start(true);
      sound.play('hit',2);
      const [music,fx] = tracks;
      check(!music.paused && music.src.endsWith('valley.mp3') && !fx.paused && fx.src.endsWith('hit2.wav'), 'iPad 原生播放音乐和命中声');
      music.currentTime = 7;
      sound.stop();
      check(music.paused && fx.paused, 'iPad 暂停两路声音');
      sound.start();
      check(music.currentTime === 7 && !music.paused, '继续保留位置');
      sound.stop();
      sound.start(true);
      check(!music.currentTime, '新局从头播放');
      sound.stop();
      const bgm = createGuardMusic(env,music,document.createElement('button'),()=>null);
      bgm.sync(true);
      check(!music.paused, '星球保卫战手势内启动原生音乐');
      bgm.sync(false);
      check(music.paused, '星球保卫战暂停原生音乐');
    }
    // vivo 可以让 play() 成功但静音，必须验证实际走了循环缓冲源。
    {
      const starts = [], levels = [];
      let decode, stopped = 0, native = 0, timeout, loads = 0;
      const track = {paused:true, play() { native++; return Promise.resolve(); }, pause() {}};
      const context = {
        state:'suspended', currentTime:1,
        resume() { this.state = 'running'; return Promise.resolve(); },
        createGain() { return {connect(){}, gain:{setTargetAtTime(v) { levels.push(v); }}}; },
        decodeAudioData(bytes, done) { decode = done; },
        createBufferSource() {
          return {connect(){}, disconnect(){}, stop(){ stopped++; },
            start(t, offset) { starts.push([this.loop, offset]); }};
        }
      };
      const env = {
        navigator:{userAgent:'Android VivoBrowser/19'}, location:{protocol:'https:'},
        AudioContext:function(){ return context; },
        setTimeout(fn) { timeout = fn; }, clearTimeout(){},
        async fetch(path) {
          loads++;
          return {ok:path === 'cells/eggGuard/assets/valley.mp3', arrayBuffer:async () => new ArrayBuffer(2)};
        }
      };
      const sound = createEggSound(env, {ownerDocument:{createElement:()=>track},
        getElementById:()=>document.createElement('button')});
      sound.start(true);
      check(context.state === 'running', '开始手势内解锁音频');
      await delay(0);
      sound.stop();
      decode({duration:40});
      await delay(0);
      check(!starts.length && !native, '暂停后迟到的音乐解码不会出声');
      sound.start();
      await delay(0);
      timeout();
      decode({duration:40});
      await delay(0);
      check(native === 1 && !starts.length, '音乐超时仅回退一次，无双播');
      sound.start(true);
      await delay(0);
      decode({duration:40});
      await delay(0);
      sound.speech(true);
      check(levels.at(-2) === .085, '朗读时降低背景音乐音量');
      context.currentTime += 43;
      sound.stop();
      sound.start();
      await delay(0);
      sound.start(true);
      await delay(0);
      sound.stop();
      check(native === 1 && loads === 3 && stopped === 3 &&
        JSON.stringify(starts) === '[[true,0],[true,3],[true,0]]', 'vivo 直接循环播放、缓存续播、新局归零');
      env.location.protocol = 'file:';
      sound.start(true);
      sound.stop();
      check(native === 2 && loads === 3, '本地直开音乐不依赖 fetch');
    }
    // 记录语音元素：蛋保卫战只播放已有录音，不调用系统朗读。
    const NativeAudio = window.Audio;
    const voicePlays = [];
    let holdWord = false, wordAudio;
    window.Audio = class extends NativeAudio {
      play() {
        voicePlays.push(String(this.src));
        if (holdWord && this.src.endsWith('/zh-CN/6708-4eae.mp3')) {
          wordAudio = this;
          this.onplaying();
          return Promise.resolve();
        }
        return super.play();
      }
    };
    const synth = window.speechSynthesis;
    const nativeSpeak = synth && synth.speak;
    let synthSpoken = 0;
    if (synth) synth.speak = () => { synthSpoken += 1; };
    const starKeys = () => JSON.stringify(Object.keys(localStorage).filter(name => name.startsWith('star-guard-')).sort());
    const starBefore = starKeys();
    const q = id => game.getElementById(id);
    const slot = () => game.querySelector('.egg-slot');
    const eggKeys = () => [...game.querySelectorAll('.egg-pad .egg-key')];
    const tapDigit = digit => eggKeys().find(button => button.dataset.digit === digit).click();
    const hpLeft = () => [...q('enemyHp').children].filter(cell => cell.dataset.empty === 'true').length;
    const charged = () => [...q('charge').children].filter(cell => cell.dataset.on === 'true').length;
    check(game.querySelectorAll('.egg-mode').length === 4 &&
      game.querySelector('.egg-mode[aria-pressed="true"]').dataset.mode === 'math' &&
      !q('ready').hidden && q('dock').hidden, '恐龙蛋保卫战准备页默认口算');
    game.querySelector('[data-mode="english"]').click();
    check(!q('englishOptions').hidden && !q('chineseOptions') && game.querySelectorAll('.egg-chip').length === 4,
      '英语显示题型第二层');
    game.querySelector('.egg-chip[data-focus="spelling"]').click();
    game.querySelector('[data-mode="chinese"]').click();
    check(!q('chineseOptions') && q('englishOptions').hidden && !q('topic'), '语文无需选择主题');
    const savedEgg = JSON.parse(GuardProgress.open(window).getItem('egg-guard-progress-v1'));
    check(savedEgg.settings.mode === 'chinese' && savedEgg.settings.englishFocus === 'spelling', '记住上次选择');
    game.querySelector('[data-mode="math"]').click();
    check(savedEgg.version === 1 && starKeys() === starBefore, '恐龙蛋存档独立保存且不触碰星球保卫战');
    const eggImmersive = matchMedia('(min-width:821px) and (min-height:481px) and (orientation:landscape) and (any-pointer:coarse)').matches;
    const sidebarVisible = () => getComputedStyle(document.querySelector('.sidebar')).visibility === 'visible';
    q('startBtn').click();
    check(game.host.hasAttribute('data-battle') && sidebarVisible() === !eggImmersive &&
      (!eggImmersive || game.querySelector('.egg-page').offsetWidth === innerWidth), '恐龙蛋仅触屏横向双栏开战时铺满网页');
    checkDigitPad(game);
    check(!q('dock').hidden && q('prompt').classList.contains('egg-eq') && eggKeys().length === 11 &&
      eggKeys().map(button => button.textContent).join('') === '1234567890⌫' &&
      !game.querySelector('.egg-key--ok'), '开始后出数学题与十一键且无确认键');
    check(q('timer').textContent === '02:00', '开局显示两分钟局时');
    const readMath = () => {
      const m = q('prompt').textContent.match(/^(\d+)\s*([+−-])\s*(\d+)=/);
      return m ? {a: Number(m[1]), op: m[2], b: Number(m[3]), text: q('prompt').textContent} : null;
    };
    const firstMath = readMath();
    check(Boolean(firstMath), '口算题面显示算式');
    const answerMath = card => card.op === '+' ? card.a + card.b : card.a - card.b;
    const tapNumber = value => { for (const digit of String(value)) tapDigit(digit); };
    const firstAnswer = String(answerMath(firstMath));
    if (firstAnswer.length === 2) {
      tapDigit(firstAnswer[0]);
      check(slot().dataset.state === 'filled' && slot().textContent === firstAnswer[0], '两位数答案输一位时等待下一位');
    }
    tapDigit(firstAnswer[firstAnswer.length - 1]);
    check(slot().dataset.state === 'right' && slot().textContent === firstAnswer &&
      q('status').textContent === '答对了', '输满答案位数即自动判对');
    check(hpLeft() === 1 && charged() === 1 && slot().textContent === String(answerMath(firstMath)), '答对扣一格体力并充一格盾能');
    check([...game.querySelectorAll('.egg-pad .egg-key')].every(button => button.disabled), '结算后键区锁定');
    await delay(700);
    const secondMath = readMath();
    check(secondMath && secondMath.text !== firstMath.text && slot().dataset.state === 'empty', '答对后换下一题');
    const secondAnswer = String(answerMath(secondMath));
    const wrongValue = secondAnswer.length === 1 ? (secondAnswer === '9' ? '8' : '9') : (secondAnswer === '10' ? '11' : '10');
    tapNumber(wrongValue);
    check(q('hintBar').dataset.show === 'true' && q('hintText').textContent.length > 0, '首次错答显示提示条');
    check(slot().dataset.state === 'empty' && hpLeft() === 1, '口算错答自动判定后清空输入且不扣体力');
    tapNumber(wrongValue);
    check(Boolean(game.querySelector('.egg-practice-btn')) && slot().dataset.state === 'right' &&
      slot().textContent === String(answerMath(secondMath)) && hpLeft() === 1, '再次错答显示解法并保留体力');
    key('Enter');
    await delay(60);
    check(!game.querySelector('.egg-practice-btn') && q('hintBar').dataset.show === 'false' && Boolean(readMath()), '讲解后练一题进入下一道口算');
    q('hintBtn').click();
    check(q('hintBar').dataset.show === 'true', '灯泡按钮随时给出提示');
    tapNumber(answerMath(readMath()));
    await delay(900);
    check(q('hintBar').dataset.show === 'true' && slot().dataset.state === 'right','订正后保留提示和正确答案');
    await delay(650);
    check(q('hintBar').dataset.show === 'false' && slot().dataset.state === 'empty','换题清除旧提示');
    key('Escape');
    check(!q('paused').hidden && q('pause').disabled, 'Esc 暂停对局');
    for (const key of ['music','effects']) {
      const toggle = q(key + 'Toggle');
      const other = q(key === 'music' ? 'effectsToggle' : 'musicToggle');
      const before = other.getAttribute('aria-pressed');
      toggle.click();
      check(toggle.getAttribute('aria-pressed') === 'false' && other.getAttribute('aria-pressed') === before &&
        localStorage.getItem('egg-guard-' + key) === 'off', '暂停页独立关闭并保存 ' + key);
      toggle.click();
      check(toggle.getAttribute('aria-pressed') === 'true' &&
        localStorage.getItem('egg-guard-' + key) === 'on', '暂停页恢复 ' + key);
    }
    const pausedClock = q('timer').textContent;
    await delay(1200);
    check(q('timer').textContent === pausedClock, '暂停期间局时不变');
    key('Escape');
    check(q('paused').hidden && !q('pause').disabled, 'Esc 继续对局');
    await visit('sudoku');
    check(sidebarVisible(), '离开恐龙蛋后其他页可见目录');
    await visit('eggGuard');
    check(!q('paused').hidden, '切页自动暂停恐龙蛋保卫战');
    q('resumeBtn').click();
    check(q('paused').hidden, '回来后可继续原局');
    const nativeNow = performance.now.bind(performance);
    try {
      const beforeTheft = nativeNow();
      performance.now = () => beforeTheft + 57000;
      await delay(120);
      check(!q('danger').hidden && q('eg-hold').getAttribute('display')==='inline' &&
        q('art-nest').getAttribute('display')==='none','入险抱蛋并露出空巢');
      const toFinalTwo = (Number(q('dangerNum').textContent) - 2) * 1000;
      performance.now = () => beforeTheft + 57000 + toFinalTwo;
      await delay(120);
      check(q('eg-turn').getAttribute('display')==='inline','最后三秒转身准备跑');
      performance.now = () => nativeNow() + 121000;
      await delay(1200);
    } finally {
      delete performance.now;
    }
    check(!q('result').hidden && q('resultTitle').textContent === '蛋被抱走了！' && /^01:0\d$/.test(q('statTime').textContent),
      '长时间不作答被抢蛋并按实际守时结算');
    check(Number(q('statDone').textContent) >= 1, '结算统计独立完成数');
    q('recordBtn').click();
    check(!q('record').hidden && q('recordRows').textContent.includes('口算'), '结算后可查看本局记录');
    q('recordBack').click();
    check(q('result').hidden === false && q('record').hidden, '从记录返回结算');
    q('againBtn').click();
    check(q('result').hidden && !q('dock').hidden && q('timer').textContent === '02:00' && q('enemyHp').getAttribute('aria-valuenow') === '8', '再来一局重置体力与局时');
    key('Escape');
    q('abortBtn').click();
    check(!q('ready').hidden && q('paused').hidden && q('dock').hidden, '单击结束练习直接回到准备页');
    check(!game.host.hasAttribute('data-battle') && sidebarVisible(), '结束练习后恢复目录');
    const originalInitial = EggGuardBattle.initial;
    // 缩短测试局时，核实结算按钮与实际战斗参数一致。
    try {
      let travel, lose = false;
      EggGuardBattle.initial = options => {
        travel = options.travelMs;
        const state = originalInitial({...options, durationMs: 100});
        if (lose) {
          state.distance = state.params.totalUnits;
          state.dangerMs = 40;
        }
        return state;
      };
      q('startBtn').click();
      for (const [level, ms] of [[2,52000],[3,49000],[4,46000],[4,46000]]) {
        await delay(300);
        check(!q('result').hidden && q('againBtn').textContent.endsWith('第 ' + level + ' 档'), '护蛋胜利预告下一档');
        q('againBtn').click();
        check(travel === ms, '护蛋连玩按档调节全程时间');
      }
      await delay(300);
      lose = true;
      q('againBtn').click();
      await delay(1200);
      check(q('againBtn').textContent.endsWith('第 3 档'), '护蛋失败降一档');
      lose = false;
      q('againBtn').click();
      check(travel === 49000, '失败重试按降档后的节奏开局');
      await delay(300);
      q('changeBtn').click();
      q('startBtn').click();
      check(travel === 55000, '换练习恢复首档');
      key('Escape');
      q('abortBtn').click();
    } finally {
      EggGuardBattle.initial = originalInitial;
    }
    // 距巢 100ms，持盾抵达后检查中间帧及恢复行走。
    try {
      let now = nativeNow();
      performance.now = () => now;
      EggGuardBattle.initial = options => {
        const s = originalInitial(options);
        return {...s, shield:true, distance:s.params.totalUnits * (1-100/s.params.travelMs)};
      };
      q('startBtn').click();
      const x = () => q('art-hit').transform.baseVal.getItem(0).matrix.e;
      const hpX = () => q('enemyHp').getBoundingClientRect().left;
      const before = x(), beforeHp = hpX();
      now += 190;
      await delay(180);
      const early = x();
      now += 220;
      await delay(120);
      const mid = x();
      now += 360;
      await delay(120);
      const landed = x();
      check(hpX() > beforeHp + 10, '头盾击退时血条跟随窃蛋龙向右移动');
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        check(before < early && early < mid && mid < landed, '头盾分帧击退，避免瞬移');
      }
      now += 800;
      await delay(120);
      check(x() < landed && q('barrier').getAttribute('display') === 'none', '击退后恢复前进');
      key('Escape');
      q('abortBtn').click();
    } finally {
      EggGuardBattle.initial = originalInitial;
      delete performance.now;
    }
    // 从末格体力启动，冻结测试时钟以覆盖换波与提前接招。
    try {
      let now = nativeNow();
      performance.now = () => now;
      EggGuardBattle.initial = options => ({...originalInitial(options), hp:1});
      q('startBtn').click();
      tapNumber(answerMath(readMath()));
      now += 300;
      await delay(110);
      check(hpLeft() === 8, '击败后旧龙血条清空');
      now += 420;
      await delay(110);
      check(slot().dataset.state === 'empty', '换波时下一题按时开放');
      tapNumber(answerMath(readMath()));
      check(hpLeft() >= 1 && hpLeft() <= 2 && q('egChange').getAttribute('display') === 'none',
        '提前答对直接命中新龙');
      key('Escape');
      q('abortBtn').click();
    } finally {
      EggGuardBattle.initial = originalInitial;
      delete performance.now;
    }
    // 让处理时钟跨过截止点，输入仍使用原始时间戳。口算按键和键盘都要覆盖。
    try {
      let now = nativeNow();
      performance.now = () => now;
      EggGuardBattle.initial = options => {
        const b = originalInitial(options);
        return {...b, distance:b.params.totalUnits, dangerMs:1000};
      };
      for (const offset of [-1,0,1]) {
        const origin = now;
        q('startBtn').click();
        now += 999.5;
        await delay(100); // 先渲染到比第一条输入还晚的时间。
        now = origin + 1150;
        for (const digit of String(answerMath(readMath()))) {
          const keyboard = offset === 0;
          const event = keyboard ? new KeyboardEvent('keydown',{key:digit}) : new MouseEvent('click');
          Object.defineProperty(event,'timeStamp',{value:origin+1000+offset});
          const target = keyboard ? window : eggKeys().find(b=>b.dataset.digit===digit);
          target.dispatchEvent(event);
        }
        if (offset<=0) {
          check(q('danger').hidden && hpLeft()>=1,'迟处理仍按原时刻解围 '+offset);
          key('Escape'); q('abortBtn').click();
        } else {
          now += 900;
          await delay(120);
          check(!q('result').hidden && q('statDone').textContent==='0','超时一毫秒不奖励');
          q('changeBtn').click();
        }
      }
      // 先排入一次错误，再在同一轮消息内订正，两次操作发生在截止之前。
      const start = now;
      q('startBtn').click();
      now += 1150;
      const expected = answerMath(readMath());
      const submitQueued = (answer, ms) => {
        for (const digit of String(answer)) {
          const event = new KeyboardEvent('keydown',{key:digit});
          Object.defineProperty(event,'timeStamp',{value:start+ms});
          window.dispatchEvent(event);
        }
      };
      submitQueued(expected<10 ? (expected+1)%10 : expected===10 ? 11 : 10, 850);
      check(q('dangerHint').textContent==='先改对，再抢蛋','排队错答显示订正提示');
      submitQueued(expected, 990);
      check(q('dangerHint').textContent==='下一题抢回！' && hpLeft()===0,'排队订正可完成但不能解围');
      now += 100;
      await delay(150);
      now += 900;
      await delay(110);
      check(!q('result').hidden,'订正不延长原截止时刻');
      q('changeBtn').click();
      q('startBtn').click();
      q('hintBtn').click();
      check(q('dangerHint').textContent==='先改对，再抢蛋','抢蛋时求助后改提示');
      tapNumber(answerMath(readMath()));
      now += 100; await delay(100);
      check(!q('danger').hidden && q('dangerHint').textContent==='下一题抢回！','订正不解围');
      now += 500; await delay(100);
      check(q('dangerHint').textContent==='答对抢回来！','换题恢复解围提示');
      key('Escape'); q('abortBtn').click();
    } finally {
      EggGuardBattle.initial = originalInitial;
      delete performance.now;
    }
    // 英语问答：两选一，首次错答给出提示，改选另一项订正。
    game.querySelector('[data-mode="english"]').click();
    game.querySelector('.egg-chip[data-focus="qa"]').click();
    // 重放三类缺图实例，同时检查数字按键与实际的答案值一致。
    const originalCreate = EggGuardDeck.create;
    try {
      for (const id of ['prepBeside01', 'prepAcross01', 'prepAcross02', 'num207', 'num208']) {
        const skill = id.startsWith('prep') ? 'en.qa.prep' : 'en.qa.num';
        const bank = originalCreate({rng:()=>0.99});
        EggGuardDeck.create = () => ({...bank,draw:()=>bank.draw({skill,level:0,key:'en.qa/'+id},{})});
        q('startBtn').click();
        const row = game.querySelector('.picrow');
        if (id.startsWith('prep')) {
          const svg = row.querySelector('.egg-diagram');
          check(svg && svg.childElementCount > 1 && svg.getBoundingClientRect().height>0,'介词题完整绘制 '+id);
          if (id.startsWith('prepAcross')) {
            const route = svg.querySelector('[data-route]').getAttribute('d');
            check(route === (id.endsWith('01')?'M52 79H220':'M54 85L212 29'), '沿岸和横渡使用不同路线 '+id);
          }
        } else {
          const count = id==='num208'?3:1;
          check(row.children.length===count && row.textContent==='🎈'.repeat(count),'气球数和题面一致 '+id);
          key(String(count));
          check(q('status').textContent.startsWith('答对'), '数字按答案值作答 '+id);
        }
        key('Escape'); q('abortBtn').click();
      }
    } finally { EggGuardDeck.create = originalCreate; }
    q('startBtn').click();
    await delay(40);
    const qaOptions = [...game.querySelectorAll('.egg-options--qa .egg-option')];
    check(qaOptions.length === 2 && q('prompt').textContent.trim().length > 2, '英语问答显示图景与两个短答');
    check(qaOptions.every(option => !option.querySelector('.pic')), '问答选项不重复题干图景或色块');
    check(voicePlays.some(src => /\/cells\/starGuard\/audio\/qa\/qa\d+\.mp3$/.test(src)),
      '问答首读使用已有问答录音');
    qaOptions[0].click();
    await delay(30);
    if (!q('status').textContent.startsWith('答对')) {
      game.querySelectorAll('.egg-options--qa .egg-option')[1].click();
      await delay(30);
    }
    check(q('status').textContent.startsWith('答对') || q('status').textContent.startsWith('订正正确'), '问答选对即提交');
    key('Escape');
    q('abortBtn').click();
    await delay(40);
    // 语文：看图选字两项；题面静音，提示按钮播放已有字词录音。
    game.querySelector('[data-mode="chinese"]').click();
    // 固定月字题，验证独立答对和提示后订正，正确录音不得被常规换题截断。
    try {
      const bank = originalCreate({rng:()=>0.99});
      EggGuardDeck.create = () => ({...bank,draw:()=>bank.draw({skill:'zh.all',level:-1,key:'zh/自然/月'},{})});
      for (const help of [false,true]) {
        q('startBtn').click();
        const icon = q('prompt').querySelector('.egg-bigicon');
        check(icon && q('prompt').textContent === '🌙' && icon.getAttribute('aria-label').includes('看图选字'),
          '语文题面只显示图，读屏保留操作说明');
        if (help) q('hintBtn').click();
        const before = voicePlays.length;
        const moon = [...game.querySelectorAll('.egg-option')].find(b => b.textContent.trim() === '月');
        moon.click();
        check(voicePlays.length === before + 1 && voicePlays[before].endsWith('/cells/starGuard/audio/examples/6708.mp3'),
          help ? '订正后朗读月、月亮' : '答对后朗读月、月亮');
        key('Escape'); q('abortBtn').click();
      }
      EggGuardDeck.create = () => ({...bank,draw:()=>bank.draw({skill:'zh.all',level:1,key:'zh/自然/月亮'},{})});
      holdWord = true;
      for (const correctFirst of [true,false]) {
        q('startBtn').click();
        const options = [...game.querySelectorAll('.egg-option')];
        const word = options.find(b => b.textContent.trim() === '月亮');
        const before = voicePlays.length;
        if (!correctFirst) options.find(b => b !== word).click();
        word.click();
        const plays = voicePlays.slice(before);
        check(plays.length === (correctFirst ? 1 : 2) &&
          plays.every(src => src.endsWith('/shared/audio/tts/zh-CN/6708-4eae.mp3')),
          '月亮答对后读整词，先点错则提示也读一次');
        await delay(correctFirst ? 700 : 1600);
        check(word.isConnected && word.disabled, '朗读期间保留已选词');
        wordAudio.onended();
        await delay(150);
        check(!word.isConnected, '整词读完后换题');
        key('Escape'); q('abortBtn').click();
      }
    } finally { holdWord = false; EggGuardDeck.create = originalCreate; }
    const zhPlaysBefore = voicePlays.length;
    q('startBtn').click();
    await delay(40);
    check(game.querySelectorAll('.egg-options--zh .egg-option').length === 2 && Boolean(game.querySelector('.egg-bigicon')),
      '语文看图选字两项');
    check(q('voice').disabled === true, '看图题题面静音不提供重听');
    q('hintBtn').click();
    await delay(10);
    check(voicePlays.slice(zhPlaysBefore).some(src => /\/shared\/audio\/tts\/zh-CN\/[0-9a-f-]+\.mp3$/.test(src)),
      '看图题提示使用已有字词录音');
    key('Escape');
    q('abortBtn').click();
    await delay(40);
    // 拼写：图、读音提示、带空单词与字母键；按错字母只抖动并清空当前空。
    game.querySelector('[data-mode="english"]').click();
    game.querySelector('.egg-chip[data-focus="spelling"]').click();
    const spellPlaysBefore = voicePlays.length;
    q('startBtn').click();
    await delay(40);
    const letters = [...game.querySelectorAll('.egg-letter')];
    check(Boolean(game.querySelector('.egg-mask [data-hole]')) && letters.length >= 3 && q('voice').disabled === false,
      '拼写显示字母空位、字母键与重听');
    check(voicePlays.slice(spellPlaysBefore).some(src => /\/shared\/audio\/tts\/en-US\/[a-z]+\.mp3$/.test(src)),
      '拼写首读使用已有单词录音');
    letters[0].click();
    await delay(30);
    const slot0 = game.querySelector('.egg-mask [data-order="0"]');
    check(slot0.dataset.filled === 'true' || q('hintBar').dataset.show === 'true', '拼写点字母判一格或给出提示');
    key('Escape');
    q('abortBtn').click();
    check(!q('ready').hidden, '拼写中止回到准备页');
    await visit('sudoku');
    window.Audio = NativeAudio;
    if (synth && nativeSpeak) synth.speak = nativeSpeak;
    check(synthSpoken === 0, '恐龙蛋语音全程不触发系统朗读');
  }
  {
    const game = await visit('starGuard');
    const readyMenu = () => {
      const menu = game.querySelector('.guard.ready');
      return menu && menu.querySelector('#settings #start') && menu.querySelector('#panel').hidden &&
        menu.querySelector('.mission-badge').getBoundingClientRect().width > 0 &&
        menu.querySelector('#battlefield').clientWidth === menu.clientWidth;
    };
    check(readyMenu(), '星球选关铺满内容区，徽章和开始按钮分区显示');
    game.querySelector('#mathOptions button').click();
    check(game.querySelector('#partner').style.display === 'none', '单题选关只预览一艘飞碟');
    game.querySelector('#double').click();
    check(game.querySelector('#partner').style.display === '', '双题选关恢复两艘飞碟');
    {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.style.cssText = 'position:fixed;left:0;top:0;height:500px;visibility:hidden';
      document.body.append(svg);
      const scene = mountDefenseScene(svg);
      for (const width of [320, 390, 820, 1280]) {
        svg.style.width = width + 'px';
        scene.resize();
        const field = svg.getBoundingClientRect();
        for (const paired of [false, true]) for (const lane of [-1, 1]) {
          scene.draw({prompt:'5', partner:paired ? '6' : '', lane, paired, fall:0, progress:0});
          const ship = svg.querySelector('#ship').getBoundingClientRect();
          check(Math.min(ship.left - field.left, field.right - ship.right) >= width * .06,
            '最外侧飞碟距画幅边缘至少 6%');
          if (paired) {
            const other = svg.querySelector('#partner').getBoundingClientRect();
            check(ship.right < other.left || other.right < ship.left, '双题飞碟互不遮挡');
          }
        }
      }
      const picture = document.createElementNS(svg.namespaceURI,'svg');
      picture.style.cssText = 'position:fixed;visibility:hidden';
      document.body.append(picture);
      for (const [w,h] of [[320,386],[390,662],[568,210],[844,278],[820,950],[1280,562]]) {
        svg.style.width = w+'px';
        svg.style.height = h+'px';
        scene.resize();
        for (const lane of [-1,1]) for (const view of ['20 0 240 116','0 0 280 116']) {
          picture.setAttribute('viewBox',view);
          const bar = h < 300 ? 44 : 54;
          scene.positionPicture(picture,lane,bar);
          const rect = picture.getBoundingClientRect();
          check(rect.width>150 && rect.top>=bar && rect.bottom<h && rect.left>0 && rect.right<w,
            '题图在战场内且避开顶栏');
          for (let step=0;step<=100;step++) {
            scene.draw({prompt:'?',sidePicture:true,lane,fall:step/100,progress:0});
            const ship = svg.querySelector('#ship').getBoundingClientRect();
            check(ship.top>rect.bottom || (lane<0 ? ship.right<rect.left : ship.left>rect.right),
              '左右轨道全程避开对侧题图');
          }
        }
      }
      picture.remove();
      svg.remove();
    }
    // 独立时钟模拟超时、迟到事件和取消，不依赖测试机的音频设备。
    {
      const request = {text:'山',lang:'zh-CN',rate:.9};
      function scenario(pitch, fallback) {
        const log = [], controller = new AbortController();
        let audio, timeout, reject;
        class Media {
          constructor() { audio = this; if (pitch) this[pitch] = false; }
          play() { return new Promise((_,fail) => { reject = fail; }); }
          pause() { log.push('pause'); }
          removeAttribute(name) { log.push(name); }
          load() { log.push('load'); }
        }
        const engine = createGuardVoiceEngine({
          Audio:Media, setTimeout(fn) { timeout=fn; }, clearTimeout(){}
        }, (req,e) => { log.push('fallback'); return fallback(e); });
        engine(request, {signal:controller.signal, started:()=>log.push('started'),
          done:()=>log.push('done'),fail:()=>log.push('error')});
        return {audio,timeout,controller,log,reject};
      }
      // 手机品牌与浏览器分开判断，只有 vivo 自带浏览器的单字连读走缓冲源。
      {
        const example = {text:'山',lang:'zh-CN',clip:'chineseExample',rate:.9};
        const expected = 'cells/starGuard/audio/examples/5c71.mp3';
        async function route(ua, req=example, protocol='https:', fail=false) {
          const log = [], ctrl = new AbortController();
          class Media {
            play() { log.push('media:'+this.src); this.onplaying(); }
            pause() {}
          }
          const env = {navigator:{userAgent:ua},location:{protocol},Audio:Media,setTimeout:setTimeout.bind(window),clearTimeout:clearTimeout.bind(window),
            async fetch(src) {log.push(src); return {ok:!fail,arrayBuffer:async()=>new ArrayBuffer(1)};}};
          const ctx = {state:'running',currentTime:0,decodeAudioData(bytes,ready){ready({});},
            createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},
              start(){log.push('buffer:'+this.playbackRate.value);},stop(){log.push('stop');}};}};
          const engine = VoiceAssets.createEngine(env,{exampleContext:()=>ctx});
          await engine(req,{signal:ctrl.signal,started(){log.push('start');}});
          ctrl.abort();
          return log.join();
        }
        const vivo = 'Android 12; vivo X80 Chrome/100 Mobile VivoBrowser/19';
        check(await route(vivo) === expected+',buffer:0.9,start,stop','vivo 单字连读可播放和取消');
        check(await route('Android 12; vivo X80 Chrome/100 Mobile') === 'media:'+expected+',start' &&
          await route(vivo,example,'file:') === 'media:'+expected+',start','安卓 Chrome 和本地直开沿用媒体元素');
        check(await route(vivo,{...example,clip:undefined}) === 'media:shared/audio/tts/zh-CN/5c71.mp3,start',
          'vivo 普通朗读不改通道');
        check(await route(vivo,example,'https:',true) === expected+',media:'+expected+',start',
          'vivo 连读请求失败只回退一次');
      }
      // 模拟 vivo 自动换题时不能播放新媒体元素，且系统没有朗读服务。
      {
        const log = [];
        let source, decode, timeout;
        const context = {
          state:'running', currentTime:2,
          decodeAudioData(bytes, ready) { decode = ready; },
          createBufferSource() {
            return source = {playbackRate:{}, connect(){}, disconnect(){},
              start(time) { log.push(time); }, stop() { log.push('stop'); }};
          }
        };
        const env = {
          navigator:{userAgent:'Android VivoBrowser/19'},
          setTimeout(fn) { timeout = fn; }, clearTimeout(){},
          async fetch(path) { log.push(path); return {ok:true, arrayBuffer:async () => new ArrayBuffer(1)}; }
        };
        const engine = createGuardVoiceEngine(env, () => log.push('fallback'), {context:()=>context});
        const controller = new AbortController();
        const events = {signal:controller.signal, started:()=>log.push('start'), done:()=>log.push('end')};
        const first = engine(request, events);
        await delay(0);
        decode({duration:1});
        await first;
        check(source.playbackRate.value === .9 && log.join() === 'shared/audio/tts/zh-CN/5c71.mp3,2,start',
          'vivo 使用游戏音频通道朗读中文');
        controller.abort();
        check(source.onended === null && log.at(-1) === 'stop', '暂停立即中止朗读');
        const second = engine({text:'apple',lang:'en-US',rate:.86},
          {...events, signal:new AbortController().signal});
        await delay(0);
        timeout();
        await second;
        decode({duration:1});
        await delay(0);
        check(log.slice(-2).join() === 'shared/audio/tts/en-US/apple.mp3,fallback' &&
          log.filter(x=>x==='start').length===1, '解码超时只回退一次，迟到结果不串音');
      }
      const late = scenario('preservesPitch', e=>e.done());
      const stale = late.audio.onplaying;
      check(late.audio.src==='shared/audio/tts/zh-CN/5c71.mp3' && late.audio.preservesPitch &&
        late.audio.playbackRate===.9, '中文录音路径、音调与倍率');
      late.timeout();
      stale();
      late.reject();
      await Promise.resolve();
      check(late.log.join()==='pause,src,load,fallback,done', '超时先释放媒体，迟到开始不能重播');
      const ok = scenario('webkitPreservesPitch', e=>e.fail());
      ok.audio.onplaying();
      ok.timeout();
      ok.audio.onended();
      check(ok.audio.webkitPreservesPitch && ok.log.join()==='started,pause,src,load,done',
        '先开始后超时仍正常结束，兼容前缀音调');
      for (const fail of [()=>{throw Error('offline');},()=>Promise.reject(Error('offline'))]) {
        const bad = scenario(null,fail);
        bad.audio.onerror();
        await Promise.resolve();
        check(bad.log.join()==='pause,src,load,fallback,error','回退异常只失败一次');
      }
      const cut = scenario(null,e=>e.done());
      const {onerror,onended,onplaying} = cut.audio;
      onplaying();
      cut.controller.abort();
      onerror();
      onended();
      cut.reject();
      await Promise.resolve();
      check(cut.log.join()==='started,pause,src,load','中文切题停止后忽略旧回调');
    }
    const el = id => game.getElementById(id);
    {
      const button = document.createElement('button');
      const media = new EventTarget();
      let ready, starts = 0, stops = 0, native = 0, offset;
      media.pause = () => {};
      media.play = () => { native++; };
      const gain = {gain:{},connect(){}};
      const ctx = {
        state:'running', currentTime:0, createGain:() => gain,
        decodeAudioData:() => Promise.resolve({duration:24}),
        createBufferSource:() => ({
          context:ctx, connect(){}, disconnect(){},
          start(_,at){ starts++; offset = at; }, stop(){ stops++; }
        })
      };
      const env = {location:{protocol:'https:'},console,
        fetch:() => new Promise(resolve => { ready = resolve; })};
      const bgm = createGuardMusic(env,media,button,() => ctx);
      bgm.sync(true);
      bgm.sync(false);
      ready({ok:true,arrayBuffer:async () => new ArrayBuffer(1)});
      await delay(1);
      check(!starts && !native, '音乐加载中切页不会迟到播放');
      bgm.sync(true);
      bgm.duck(true);
      check(starts === 1 && gain.gain.value === .055, '背景音乐使用音效通道并为朗读降低音量');
      ctx.currentTime = 26;
      bgm.sync(false);
      bgm.duck(false);
      bgm.sync(true);
      check(starts === 2 && stops === 1 && offset === 2 && gain.gain.value === .22, '循环播放暂停后从原位置继续');
      button.click();
      check(stops === 2 && !native && button.textContent === '音乐关', '关闭音乐停止播放');
      let resume;
      ctx.state = 'interrupted';
      ctx.resume = () => new Promise(resolve => { resume = resolve; });
      button.click();
      check(!native && starts === 2, '缓存命中也等待中断恢复');
      bgm.sync(false);
      ctx.state = 'running';
      resume();
      await delay(0);
      check(!native && starts === 2, '中断恢复前已暂停，不迟到播放');
      ctx.state = 'suspended';
      bgm.sync(true);
      ctx.state = 'running';
      resume();
      await delay(0);
      check(!native && starts === 3, '异步恢复后只续播一次');
      bgm.sync(false);
    }
    el('sound').click();
    const answer = text => {
      const [a, op, b] = text.split(' ');
      return op === '+' ? Number(a) + Number(b) : a - b;
    };
    const vocabulary = new Set(), meaningDb=new Map();
    const progressStorage={getItem:k=>meaningDb.get(k),setItem:(k,v)=>meaningDb.set(k,v)};
    for (let i = 0; i < 26; i++) {
      const draw = guardDecks[1].create({focus:'meaning',progressStorage});
      for (let j = 0; j < 17; j++) {
        const [card] = draw();
        check(card.kind === '单词含义' && new Set(card.pictures).size === 4 &&
          new Set(card.labels).size === 4 && card.symbols.filter(k => card.judge(k) === 'hit').length === 1 &&
          card.describe(card.prompt) === card.solution, '含义四选一图文唯一');
        vocabulary.add(card.prompt);
        card.settle(true);
      }
    }
    check(vocabulary.size === 442, '跨局覆盖全部含义题');
    const retryMeaning = guardDecks[1].create({focus:'meaning',review:['拼写 🍎 苹果','apple']});
    check(retryMeaning()[0].prompt === 'apple', '复习含义时排除拼写题');
    const practice = guardDecks[1].create({focus:'spelling',win:{localStorage:{getItem:()=>null,setItem(){}}}});
    const prompts = new Set();
    const seen = new Map();
    for (let i = 0; i < 2800; i++) {
      const [card] = practice();
      check(card.kind === '拼写' && /^[a-z]{3,5}$/.test(card.solution) && card.meaning && card.icon, '英语只有图文拼写');
      prompts.add(card.prompt);
      if (i < 350) check(!seen.has(card.solution), '全对时轮遍全部拼写新词再重复');
      if (i === 2) check(new Set([...seen.keys(),card.solution].map(name => name.length)).size === 3,
        '开局前三个新词覆盖三、四、五字母');
      const n = seen.get(card.solution) || 0;
      check(card.holes.length === card.level && card.level === Math.min(card.solution.length,1 + Math.floor(n/2)),
        '每个新词从一格开始，连续两次无误后只增加一格');
      seen.set(card.solution, n+1);
      const answer = card.holes.map(j => card.solution[j]).join('');
      check([...answer].every(c => card.symbols.includes(c)) && card.judge(answer) === 'hit' &&
        card.symbols.some(c => !answer.includes(c)) && card.slots(answer).replaceAll(' ','') === card.solution, '拼写键完整且有干扰项');
      card.complete(true,answer);
    }
    check(seen.size === 350 && prompts.size === 350 && [...seen].every(([name,n]) => n >= 2*name.length-1), '拼写词库覆盖全库且题面不重复');
    const savedWords = new Map();
    const restartSpelling = () => guardDecks[1].create({focus:'spelling',win:{localStorage:{
      getItem:key => savedWords.get(key), setItem:(key,value) => savedWords.set(key,value)
    }}});
    const [firstWord] = restartSpelling()();
    firstWord.complete(true,firstWord.solution[firstWord.holes[0]]);
    const resumed = restartSpelling();
    const [missed] = resumed();
    check(missed.solution !== firstWord.solution, '跨局优先练新词');
    missed.complete(false,'');
    for (let i = 0; i < 5; i++) {
      const [next] = resumed();
      check(next.solution !== missed.solution, '错词间隔复习');
      next.complete(true,next.solution[next.holes[0]]);
    }
    const [retry] = resumed();
    check(retry.repair && retry.solution === missed.solution, '新词轮换中仍能复习错位');
    const spellingKey = 'star-guard-spelling-v1';
    const seedApple = () => localStorage.setItem(spellingKey, JSON.stringify([{name:'apple',level:2,clean:0,error:-1}]));
    seedApple();
    const [apple] = guardDecks[1].create({focus:'spelling',win:window})();
    check(apple.extraTime === 4000 && apple.judge('ap') === 'pending' && apple.judge('apl') === 'retry', '全拼逐字判定和加时');
    apple.complete(false,'ap');
    const [repair] = guardDecks[1].create({focus:'spelling',win:window})();
    check(repair.slots('') === 'a p _ l e' && repair.judge('p') === 'hit', '超时跨局复习未填位置');
    const v2 = 'star-guard-spelling-v2';
    check(repair.repair && repair.level === 4, '全拼超时只退一级，并先补错位');
    repair.complete(true,'p');
    const [afterRepair] = guardDecks[1].create({focus:'spelling',win:window})();
    check(!afterRepair.repair && afterRepair.holes.length === 4 && afterRepair.extraTime === 2000, '跨局复习后恢复四级');
    afterRepair.mistake('!');
    afterRepair.complete(true,'');
    const [again] = guardDecks[1].create({focus:'spelling',win:window})();
    check(again.repair && again.level === 4 && again.holes.length === 1, '补答不升级');
    localStorage.removeItem(v2);
    localStorage.removeItem(spellingKey);
    check(guardDecks.map(d => d.name).join() === '数学,英语练习,语文,混合','混合入口排最后');
    const mixed = guardDecks[3].create({double:true,focus:'meaning',topic:'自然'});
    let live, mathCount = 0, previousKind;
    const cycle = new Set();
    for (let i = 0; i < 500; i++) {
      const pair = mixed(live);
      const kind = pair[0].kind || '数学';
      check(kind !== previousKind && !cycle.has(kind),'混合每轮题型不重复');
      previousKind = kind;
      cycle.add(kind);
      if (cycle.size === 4) {
        check(['数学','单词含义','拼写','看图识字词'].every(k => cycle.has(k)), '混合覆盖全部题型');
        cycle.clear();
      }
      if (pair.length === 1) {
        pair[0].settle?.(true);
        pair[0].complete?.(true,pair[0].solution);
        live = null;
        continue;
      }
      for (const item of pair) {
        const [a, op, b] = item.prompt.split(' ');
        const result = answer(item.prompt);
        check(!live?.conflicts(String(result)) && item.judge(String(result)) === 'hit', '长局补题与判分');
        if (mathCount < 4) check(Math.max(+a,+b,result) > 5 && Math.max(+a,+b,result) <= 10, '十以内起步，排除五以内');
        if (mathCount === 4 || mathCount === 5) check(item.crossing && item.challenge, '加减分别两连对后挑战进退位');
        if (Math.max(+a,+b,result) > 20) {
          check(mathCount >= 15 && (op === '+' ? a%10 + b%10 < 10 : a%10 >= b%10), '两位数不进退位');
        }
        item.settle(true);
        mathCount++;
      }
      check(!pair[0].conflicts(String(answer(pair[1].prompt))), '同屏答案不会提前开炮');
      live = pair[1];
    }
    check(mathCount === 250, '混合题库循环不耗尽');
    el('start').click();
    const rect = id => el(id).getBoundingClientRect();
    const fieldHeight = rect('space').height;
    const belowField = () => rect('space').height === fieldHeight &&
      rect('keys').top >= rect('space').bottom && rect('keys').bottom <= innerHeight + 1;
    const digits = [...game.querySelectorAll('#keys .keypad-grid .key:not(.key-clear)')];
    checkDigitPad(game);
    check(digits.map(button => button.textContent).join('') === '1234567890', '星球保卫战数字键 0 排在最后');
    check(belowField() && digits.length === 10 &&
      new Set(digits.map(button => button.getBoundingClientRect().top)).size === 2, '战场下方两排数字键');
    if (innerWidth > innerHeight) {
      check(rect('mathInput').right <= rect('keys').left && rect('erase').left >= rect('keys').right,
        '横屏输入在键盘左边，退格在右边');
    }
    check(el('gameTime').textContent === '2:00','整局时限两分钟');
    const firstIncoming = el('prompt').textContent;
    check(!firstIncoming.includes('，'), '双题先出现一艘');
    await delay(1100);
    check(el('prompt').textContent === firstIncoming, '第二艘延迟入场');
    check(!el('speeds') && el('pace').textContent === '新题 15 秒', '自动慢速开局');
    await delay(2000);
    check(el('prompt').textContent.startsWith(firstIncoming + '，'), '第一艘继续下落时第二艘出现');
    const result = answer(el('prompt').textContent.split('，')[1]);
    const other = answer(el('prompt').textContent.split('，')[0]);
    const press = value => {
      for (const digit of String(value)) game.querySelector('[aria-label="输入 ' + digit + '"]').click();
    };
    const wrongDigit = ['9','8','7'].find(d => el('prompt').textContent.split('，').every(q => !String(answer(q)).startsWith(d)));
    press(wrongDigit);
    check(el('feedback').hasAttribute('data-wrong') && el('life').getAttribute('aria-valuenow') === '4', '错答可补救');
    for (const digit of String(result)) key(digit);
    check(el('score').textContent === '★ 击落 1', '自动开炮');
    await delay(220);
    check(el('keys').inert && answer(el('prompt').textContent.split('，')[1]) === result, '命中动画完成前不补题');
    await delay(250);
    const afterRight = el('prompt').textContent.split('，');
    check(afterRight.length === 2 && answer(afterRight[0]) === other &&
      answer(afterRight[1]) !== other && !el('keys').inert, '动画结束后右侧补题并保留左题');
    press(other);
    check(el('score').textContent === '★ 击落 2' &&
      el('prompt').textContent.split('，')[1] === afterRight[1], '命中另一题时保留右题');
    for (let i = 2; i < 48; i++) {
      await delay(470);
      if (i === 5) check(el('pace').textContent === '新题 15 秒', '四连击不加速');
      if (i === 6) check(el('pace').textContent === '新题 14 秒', '五连击提速');
      if (i === 3) check(el('pace').textContent === '新题 15 秒' && el('combo').textContent.includes('2连击') &&
        !el('keys').inert && getComputedStyle(el('combo')).pointerEvents === 'none', '连击奖励不阻断下一题');
      const prompts = el('prompt').textContent.split('，');
      check(prompts.length === 1 || prompts.length === 2, '允许下一题等候入场');
      press(answer(prompts[i % prompts.length]));
    }
    await delay(800);
    check(el('pace').textContent === '新题 6 秒', '连击提速封顶');
    check(el('score').textContent === '★ 击落 48' && el('panel').hidden, '超过原题量后仍继续');
    const leaveBattle = () => {
      el('pause').click();
      check(!el('panel').hidden && el('panel').contains(el('audioOptions')) &&
        el('play').inert && el('panel').contains(el('restart')), '暂停后才显示声音设置与选关');
      el('restart').click();
      check(readyMenu() && !el('settings').hidden && !game.querySelector('.in-battle'), '退出战斗恢复全宽选关布局');
    };
    leaveBattle();
    check(!el('report').hidden && el('reportRows').textContent.includes('已补对') &&
      el('reportRows').textContent.includes(wrongDigit) && !el('pairNote').hidden, '报告保留双题补答记录');
    const reportAtBottom = () => game.querySelector('.guard').lastElementChild === el('report') &&
      el('report').getBoundingClientRect().top >= el('settings').getBoundingClientRect().bottom;
    check(reportAtBottom(), '返回选关时错题报告位于设置下方');
    const retryMath = guardDecks[0].create({double:true,review:['2 + 3','8 + 2','13 − 6']});
    const reviewed = retryMath();
    check(reviewed.some(item => item.prompt === '8 + 2') && reviewed.every(item => item.level === 1),
      '数学优先复习本档错题，排除五以内和未解锁的进退位');
    el('decks').children[1].click();
    check(!el('englishOptions').hidden && el('englishOptions').children.length === 4 &&
      el('task').textContent === 'sun', '英语题型菜单与飞碟预览');
    game.querySelector('[data-focus="spelling"]').click();
    el('start').click();
    check(game.querySelectorAll('.op-key').length === 3 && game.querySelector('.spell-line') &&
      el('feedback').textContent.includes('点字母'), '选择单词拼写');
    const word = el('prompt').textContent;
    await visit('sudoku');
    await visit('starGuard');
    check(el('headline').textContent === '已暂停' && el('keys').inert, '切页暂停保卫战');
    el('start').click();
    check(el('prompt').textContent === word && !el('keys').inert, '继续同一题');
    leaveBattle();
    el('start').click();
    check(el('pace').textContent === '新题 15 秒', '重新开始恢复慢速');
    await delay(15300);
    check(el('life').querySelectorAll('.filled').length === 3 && el('lifeText').textContent === '生命 3/4', '落地损失一格血');
    await delay(52500);
    check(!el('report').hidden && el('reportRows').children.length === 4 &&
      el('reportSummary').textContent.includes('未击落 4 次'), '耗尽血量自动显示本局错题');
    check(reportAtBottom(), '自动结算时错题报告位于内容区底部');
    const retryWord = el('reportRows').querySelector('td').textContent.split(' · ')[1];
    el('start').click();
    check(el('report').hidden, '新一局隐藏旧报告');
    check(el('prompt').textContent === retryWord, '拼写开局复习错题');
    leaveBattle();
    // 切换到独立的全拼样本，先完成上一用例的共享错位。
    const sharedSpelling = GuardReviewStore.open(window);
    for (const [name,index] of sharedSpelling.spellingErrors())
      sharedSpelling.record('en.spelling/' + name,true,null,[index]);
    localStorage.removeItem(v2);
    seedApple();
    el('start').click();
    const spell = c => game.querySelector('#keys [aria-label="' + c + '"]').click();
    check(belowField(), '拼写键盘在战场下方且高度稳定');
    check(el('round').textContent.includes('拼写 5 级') && el('clock').textContent === '剩余 19 秒', '五格全拼延长四秒');
    spell('a'); spell('p');
    el('pause').click();
    el('start').click();
    check(el('cue').textContent === 'ap___' && !el('play').inert, '暂停继续保留拼写');
    el('erase').click();
    check(el('cue').textContent === 'a____', '拼写退格使用原键盘通道');
    spell('p'); spell('l');
    check(el('cue').textContent === 'ap___' && game.querySelector('.current[data-answer-shake]') &&
      el('lifeText').textContent === '生命 4/4', '拼错保留正确前缀且不扣血');
    spell('p'); spell('l'); spell('e'); spell('e');
    check(el('score').textContent === '★ 击落 1' && el('cue').textContent === 'apple' &&
      el('hp').textContent === '连击 0', '重复字母可补答且只击落一次');
    leaveBattle();
    check(el('reportRows').textContent.includes('第3格选了 l'), '复盘记录拼错的位置和字母');
    el('start').click();
    check(el('round').textContent.includes('错位复习') && el('cue').textContent === 'ap_le', '下局只补错位');
    leaveBattle();
    // 只替换媒体设备，通过真实页面、播放器和适配器检查请求与清理。
    async function withGuardAudio(run) {
      const original = window.Audio, clips = [];
      window.Audio = class {
        play() { clips.push(this); this.onplaying(); return Promise.resolve(); }
        pause() { this.paused = true; }
        removeAttribute(name) { if (name === 'src') delete this.src; }
        load() { this.released = this.paused && !this.src; }
      };
      el('sound').click();
      try { await run(clips); }
      finally { window.Audio = original; el('sound').click(); }
    }
    // 首读和路线演示有独立时钟，手动送入动画帧，避免依赖测试机帧率。
    {
      const card = {speech:'Does the ball roll into the box?',solution:'Yes, it rolls into the box.'};
      function demoCase(sound, reduced = false) {
        let now = 0, frame, clip, drops = 0, fraction, restarts = 0;
        const env = {
          performance:{now:()=>now}, matchMedia:()=>({matches:reduced}),
          requestAnimationFrame(fn) { frame=fn; return 1; },
          cancelAnimationFrame() { frame=null; },
          setTimeout:window.setTimeout.bind(window),clearTimeout:window.clearTimeout.bind(window),
          Audio:class {
            play() { clip=this; this.onplaying(); }
            pause() {}
            removeAttribute() {}
            load() {}
          }
        };
        const turn = createQaTurn(env,card,{
          demo:t=>fraction=t, beginDrop:()=>drops++, advance:()=>{}, syncVoice:()=>{}, duck:()=>{}
        });
        turn.start(sound);
        return {
          turn, end:()=>clip.onended(), resume:()=>turn.resume(sound,()=>restarts++),
          tick(ms) { now+=ms; frame?.(); },
          get state() { return [drops,restarts,fraction].join(); },
          get late() { return frame; }
        };
      }
      let d = demoCase(false);
      d.tick(1199);
      check(d.state==='0,0,1','静音保留完整路径至少 1200ms');
      d.tick(1);
      check(d.state==='1,0,1','静音演示完成后仅放行一次');
      d.turn.close();
      d = demoCase(true);
      d.tick(900);
      d.end();
      d.turn.pause();
      d.tick(2000);
      d.resume();
      check(d.state==='0,0,0.5','语音先结束，暂停不消耗演示时间');
      d.tick(900);
      check(d.state==='1,0,1','恢复后完成演示再下落');
      d.turn.replay();
      d.tick(500);
      d.turn.mute();
      check(d.state==='1,0,1','下落重听中静音不重启下落');
      d.turn.close();
      d = demoCase(true,true);
      d.tick(1200);
      check(d.state==='0,0,1','减少动态效果时分步图仍等语音');
      d.end();
      check(d.state==='1,0,1','先展示分步图再完成首读');
      d.turn.close();
      d = demoCase(true);
      d.tick(600);
      const late = d.late;
      d.turn.mute();
      d.tick(1199);
      check(d.state==='0,0,1','中途静音重新计算分步图停留');
      d.turn.settle(false,true);
      late();
      d.tick(2000);
      check(d.state==='0,0,1','提前命中不被迟到的演示回调放行');
      d.turn.close();
    }
    // 本用例固定首题为运动演示，先清掉前面守蛋局随机留下的问答错题。
    const sharedQa = GuardReviewStore.open(window);
    for (const [prompt] of sharedQa.starQueue()) {
      const key = GuardReviewStore.keyFor(prompt);
      if (key.startsWith('en.qa/')) sharedQa.record(key,true);
    }
    game.querySelector('[data-focus="qa"]').click();
    await withGuardAudio(async clips => {
      const create = GuardQa.create;
      GuardQa.create = (...args) => {
        const engine=create(...args);
        let first=true;
        return {...engine,next(profile) {
          if (!first) return engine.next(profile);
          first=false;
          AdaptivePractice.skillState(profile,'en.qa.prep');
          return 'en.qa.prep';
        },plan(profile,skill) {
          if (skill==='en.qa.prep') return {skill,level:0,purpose:'regular',key:'en.qa/prepInto01'};
          return engine.plan(profile,skill);
        }};
      };
      try { el('start').click(); }
      finally { GuardQa.create=create; }
      check(el('prepScene').querySelector('[data-actor]'), '动作题显示路径和运动对象');
      const sky = el('battlefield').getBoundingClientRect();
      const field = el('space').getBoundingClientRect();
      const diagramRect = el('prepScene').getBoundingClientRect();
      const shipRect = el('ship').getBoundingClientRect();
      check(sky.x===field.x && sky.y===field.y && sky.width===field.width && sky.height===field.height,
        '介词题不缩小或平移战场');
      check(diagramRect.right<shipRect.left || diagramRect.left>shipRect.right,'图示与飞碟分列两侧');
      const qaOptions = () => [...game.querySelectorAll('.op-key')];
      const q = el('prompt').textContent;
      const row = guardQaRows.find(r=>r[0]===el('space').dataset.qaId && r[3]===q);
      check(row?.[0]==='prepInto01','星球问答使用共享题卡');
      check(qaOptions().length === 2 && !el('keys').inert && el('voice').disabled &&
        clips[0].playbackRate === 1 && clips[0].src.includes('/audio/qa/'), '整句首读原速、允许抢答');
      check(qaOptions().every(b=>b.textContent===b.dataset.symbol && b.getAttribute('aria-label')===b.dataset.symbol),
        '问答按钮及朗读标签只显示答案文字');
      qaOptions().find(b=>b.dataset.symbol===row[5]).click();
      check(el('feedback').hasAttribute('data-wrong') && !el('keys').inert, '问答错键可重试');
      qaOptions().find(b=>b.dataset.symbol===row[4]).click();
      check(clips[0].released && clips.length===2 && el('round').textContent===row[6] &&
        el('keys').inert && el('voice').disabled, '抢答取消首读并播完整答句');
      await delay(720);
      check(!clips[1].released && clips.length===2, '动画结束不截断答句');
      el('pause').click();
      el('start').click();
      check(clips[1].released && clips.length===3, '只恢复未完答句');
      clips[2].onended();
      check(!el('voice').disabled, '答句重听窗口');
      el('voice').click();
      check(el('voice').disabled && clips.length===4, '仅一次重听');
      clips[3].onended();
      check(clips.length===5 && !el('keys').inert && !game.querySelector('[data-result]'), '重听结束只补一题');
      clips[4].onended();
      el('pause').click();
      el('start').click();
      await delay(1900);
      check(!el('voice').disabled && clips.length===5, '下落恢复不重播');
      leaveBattle();
      check(!game.querySelector('.qa') && el('reportRows').textContent.includes(row[6]), '问答错题记录完整句并清除布局');
    });
    check(!game.querySelector('[data-focus="challenge"]') &&
      game.querySelector('[data-focus="qa"]').textContent === '问答' &&
      el('intro').textContent.includes('214'), '问答统一入口');
    el('start').click();
    check(game.querySelector('.qa') && !el('keys').inert, '问答统一开局');
    const hud = game.querySelector('.hud');
    const diagram = el('prepScene').cloneNode(false);
    diagram.removeAttribute('id');
    diagram.removeAttribute('hidden');
    game.querySelector('.guard').append(diagram);
    let routes = 0;
    for (const key of Object.keys(guardPrepScenes)) {
      const move = drawGuardPrep(diagram,key);
      check(diagram.childElementCount>0,'场景可绘制 '+key);
      if (!move) continue;
      routes++;
      const actor = diagram.querySelector('[data-actor]');
      move(0);
      const start = actor.getAttribute('transform');
      move(1);
      check(actor.getAttribute('transform')!==start,'动作路线有明确起终点 '+key);
    }
    diagram.remove();
    check(routes===8,'八条运动路线');
    for (const width of ['320px','700px','100%']) {
      hud.style.width=width;
      for (const row of guardQaRows) for (const text of [row[3],row[6]]) {
        layoutQaHud(game.querySelector('.guard'),el,text,0,4);
        const label = el('round');
        check(label.textContent===text && label.scrollWidth<=label.clientWidth &&
          label.scrollHeight<=label.clientHeight, '问答完整显示 '+row[0]+' '+width);
      }
    }
    hud.style.removeProperty('width');
    leaveBattle();
    check(!game.querySelector('.qa') && !game.querySelector('#qaPicture'), '退出清理问答图示');
    game.querySelector('[data-focus="all"]').click();
    await withGuardAudio(async clips => {
      // 固定本用例的首组顺序，专门覆盖含义 → 拼写 → 问答 → 含义的界面切换。
      const shuffle = shuffleExerciseItems;
      shuffleExerciseItems = items => typeof items[0] === 'function' ? items : shuffle(items);
      try { el('start').click(); }
      finally { shuffleExerciseItems = shuffle; }
      const path = 'shared/audio/tts/en-US/' + el('prompt').textContent + '.mp3';
      check(clips.length === 1 && clips[0].src === path && clips[0].playbackRate === .86 &&
        el('keys').inert, '英文出题自动请求对应 MP3 并等待朗读');
      clips[0].onended();
      check(!el('keys').inert && clips[0].released, '完成朗读恢复作答');
      el('voice').click();
      check(clips.length === 2 && clips[1].src === path, '英文重听使用相同录音');
      clips[1].onended();
    });
    check(belowField(), '含义选项在战场下方且高度稳定');
    const meaningWord = el('prompt').textContent;
    const choices = [...game.querySelectorAll('.op-key')];
    check(choices.length === 4 && el('cue').hidden && el('task').textContent === meaningWord && choices.every(b => b.querySelector('span')), '综合含义题看词选图');
    for (const button of choices) {
      button.click();
      if (el('keys').inert) break;
    }
    check(el('score').textContent === '★ 击落 1' && el('cue').textContent.includes(meaningWord), '选对含义只开炮一次');
    await delay(750);
    check(el('cue').textContent === 'ap_le', '含义题不覆盖拼写错位复习');
    game.querySelector('[aria-label="p"]').click();
    await delay(750);
    check(el('play').dataset.type === 'qa' && game.querySelectorAll('.op-key').length === 2,
      '综合从拼写切换至问答');
    for (const button of game.querySelectorAll('.op-key')) {
      button.click();
      if (el('keys').inert) break;
    }
    await delay(1600);
    check(el('play').dataset.type === 'meaning' && !el('score').hidden &&
      !game.querySelector('.qa, #qaPicture') && game.querySelectorAll('.op-key').length === 4,
      '问答结束后恢复单词含义和计分栏');
    el('pause').click();
    el('start').click();
    check(!el('keys').inert && el('play').dataset.type === 'meaning','轮换后仍能正常暂停和恢复');
    leaveBattle();
    {
      const chinese = guardDecks.find(deck => deck.topics);
      const answers = new Map(), reviewKeys = new Set();
      const easy = chinese.create({});
      for (let i = 0; i < 30; i++) {
        const [card] = easy();
        check(card.symbols.every(w => w.length === 1 && '山月口手马牛鸟虫书尺弓车风'.includes(w)), '未掌握时不提前出现难字或词');
        card.settle(false);
      }
      for (const topic of chinese.topics) {
        const draw = chinese.create({topic});
        const progress = new Map();
        for (let i = 0; i < 100; i++) {
          const [item] = draw();
          if (i < 4) check(item.solution.length === 1,'主题先练四个单字');
          const count = progress.get(item.solution) || 0;
          check(item.symbols.length === (count >= 2 && !guardZhByAnswer.get(item.solution).contrastId ? 4 : 2) &&
            new Set(item.symbols).size === item.symbols.length &&
            item.symbols.every(w => w.length === item.solution.length) &&
            !guardChineseConflicts.some(pair => pair.includes(item.solution) && pair.every(w => item.symbols.includes(w))) &&
            item.symbols.filter(w => item.judge(w) === 'hit').length === 1, '语文选项等长、分级且答案唯一');
          if (item.reverse) check(!item.speech && !item.illustrated &&
            item.icon === item.solution && item.instruction.endsWith('选图'), '反向题只出文字，不先读答案');
          progress.set(item.solution,count+1);
          answers.set(item.reportPrompt,item.solution);
          reviewKeys.add(item.prompt);
          item.settle(true);
        }
        check(progress.size === GuardZhData.stats.topics[guardChineseTopics[topic]],'主题内单字和双字词均可抽到');
      }
      check([...answers.keys()].some(prompt => prompt.startsWith('选图 ')), '穿插看字选图');
      check(reviewKeys.size === GuardZhData.stats.items,'字词复习标识不能冲突');
      el('decks').children[2].click();
      check(!el('topic') && el('englishOptions').hidden && el('mathOptions').hidden,'语文无需选择主题');
      el('start').click();
      // 抽样时某个起步字可能只出过一个方向。按实际题面核对，避免依赖随机样本。
      const currentWord = () => {
        const prompt = el('prompt').textContent;
        const item = guardChinesePool.find(w => w.starter &&
          (prompt === '选图 '+w.answer || prompt === GuardReviewStore.promptFor(w)));
        check(item, '新档题面能定位唯一入门字 '+prompt);
        return item.answer;
      };
      const answer = currentWord();
      const choice = b => b.getAttribute('aria-label') || b.textContent;
      const keys = [...game.querySelectorAll('.op-key')];
      check(keys.length === 2 && el('voice').hidden && el('erase').hidden && el('mathInput').hidden,'识字入门二选一');
      const wrong = keys.find(b => choice(b) !== answer);
      wrong.click();
      check(el('feedback').textContent === '再试试','认错可补答');
      await withGuardAudio(async clips => {
        // 虚拟时钟推进时浏览器不一定绘制中间帧，手动送入一次命中后的重绘。
        const request = window.requestAnimationFrame, frames = [];
        window.requestAnimationFrame = callback => frames.push(callback);
        try { keys.find(b => choice(b) === answer).click(); }
        finally { window.requestAnimationFrame = request; }
        check(el('score').textContent === '★ 击落 1' && el('cue').textContent.includes(answer),'语文击毁显示图文');
        const example = guardChineseExamples[answer];
        const path = 'cells/starGuard/audio/examples/' + answer.codePointAt(0).toString(16) + '.mp3';
        check(el('cue').textContent.endsWith(answer + ' · ' + example.word) &&
          clips.length === 1 && clips[0].src === path && clips[0].playbackRate === .9,
          '中文单字结算显示例词并请求连读 MP3');
        await delay(350);
        frames.forEach(callback => callback(performance.now()));
        check(el('ship').style.display === 'none' && el('ray').style.display === 'none' &&
          el('keys').inert, '中文连读期间光束已命中，仍保留本题');
        await delay(1300);
        check(!clips[0].released && el('keys').inert, '单字组词不会被原换题时间截断');
        await delay(Math.ceil(example.ms / .9) + 500 - 1650);
        check(clips[0].released && !el('keys').inert, '切题停止未结束的中文录音并恢复答题');
      });
      leaveBattle();
      check(reportAtBottom() && el('reportRows').textContent.includes(choice(wrong)),'语文错题报告保留误选');
      el('start').click();
      check(currentWord() !== answer,'语文重开局不能立即重复上局错题');
      leaveBattle();
    }
    game.querySelector('[data-focus="meaning"]').click();
    el('decks').lastChild.click();
    check(!el('mathOptions').hidden && el('englishOptions').hidden && !el('chineseOptions'),
      '混合模式不受英语专项和语文主题限制');
    el('decks').firstChild.click();
    el('mathOptions').firstElementChild.click();
    el('start').click();
    press(answer(el('prompt').textContent));
    await delay(1150);
    check(el('gameTime').textContent === '1:59','命中换题不重置整局时钟');
    el('pause').click();
    await delay(1100);
    el('start').click();
    check(el('gameTime').textContent === '1:59','暂停不计入时限');
    const lastWrong = answer(el('prompt').textContent) === 9 ? '8' : '9';
    press(lastWrong);
    // 快进到截止点，等待整局时钟自动结算，无需再答一道题。
    const now = performance.now.bind(performance);
    try {
      performance.now = () => now() + 119000;
      await delay(1050);
    } finally {
      delete performance.now;
    }
    check(el('headline').textContent === '2 分钟到！' && el('detail').textContent.includes('击落 1 艘') &&
      reportAtBottom() && el('reportRows').textContent.includes(lastWrong), '时间到保留本局成绩和末题错误');
    el('start').click();
    check(el('gameTime').textContent === '2:00' && el('score').textContent === '★ 击落 0', '再来一局重新计时');
    check(el('pace').textContent === '新题 14 秒', '守住星球后再来一局加快一档');
    el('pause').click();
    el('start').click();
    check(el('pace').textContent === '新题 14 秒', '暂停继续不升档');
    try {
      performance.now = () => now() + 120000;
      await delay(1050);
    } finally {
      delete performance.now;
    }
    check(el('start').textContent.endsWith('第 3 档'), '星球连胜预告第三档');
    el('double').click();
    check(el('start').textContent.endsWith('第 1 档'), '切换双题重置连玩档位');
    el('start').click();
    check(el('pace').textContent === '新题 15 秒', '双题按首档开始');
    leaveBattle();
  }
  {
    const game = await visit('soundMemory');
    const get = id => game.getElementById(id);
    const Original = window.AudioContext;
    const music = get('trainTrack');
    let musicRunning = false;
    music.play = () => { musicRunning = true; return Promise.resolve(); };
    music.pause = () => { musicRunning = false; };
    const tracks = [];
    let context, decodeCount = 0, stall = false;
    const libraryCalls = [];
    const decodeDigit = VoiceAssets.decodeDigit;
    VoiceAssets.decodeDigit = (ctx, text, lang) => {
      libraryCalls.push(text);
      return decodeDigit(ctx, text, lang);
    };
    // 可控音频时钟，避免自动播放策略和机器速度影响判题。
    window.AudioContext = class {
      state = 'running';
      sampleRate = 1000;
      currentTime = 0;
      constructor() { context = this; }
      async resume() { this.state = 'running'; }
      interrupt() { this.state = 'suspended'; this.onstatechange(); }
      decodeAudioData() {
        const id = decodeCount++ % 9;
        if (stall && id === 0) return new Promise(() => {});
        return {length:300, getChannelData:() => new Float32Array([id])};
      }
      createBuffer(channels, length) {
        return {length, offsets:[], ids:[], copyToChannel(data, channel, offset) {
          this.offsets.push(offset);
          this.ids.push(data[0]);
        }};
      }
      createBufferSource() {
        return {playbackRate:{}, connect() {}, disconnect() {}, stop() {}, start() { tracks.push(this); }};
      }
      async close() {}
    };
    try {
      const toggleMusic = get('trainMusic');
      if (toggleMusic.getAttribute('aria-pressed') === 'false') toggleMusic.click();
      get('speed').value = '1000';
      for (let i = 0; i < 5; i++) get('pads').firstChild.click();
      get('start').click();
      await delay(10);
      check(decodeCount === 9 && libraryCalls.join('') === '123456789',
        '连续试听和开局只从共享音频库解码一批数字');
      check(tracks.length === 1 && tracks[0].buffer.offsets.join() === '0,1000,2000' &&
        !get('slots').textContent && get('pads').firstChild.disabled, '慢速整题排程，听题时不泄露数字');
      check(music.muted, '第一题朗读期间背景音乐静音');
      tracks[0].onended();
      check(!music.muted && musicRunning, '播完题干才放音乐');
      toggleMusic.click();
      check(music.muted && !musicRunning, '关闭音乐停止播放');
      toggleMusic.click();
      check(!music.muted, '作答期间可以重新开启配乐');
      const pad = get('pads').firstChild;
      const wideTrain = matchMedia('(orientation:landscape)').matches && game.host.clientWidth >= 490;
      const bounds = id => get(id).getBoundingClientRect();
      function checkEmptyCoach() {
        const slots = get('slots');
        check(slots.firstElementChild.offsetWidth >= 44 && slots.scrollWidth <= slots.clientWidth + 1,
          '三位题的空车窗应同时完整可见');
      }
      checkEmptyCoach();
      check(!get('confirm') && (wideTrain ?
        bounds('replay').bottom <= bounds('pads').top && bounds('replay').top === bounds('preview').top &&
        bounds('scene').right <= bounds('pads').left && get('pads').children[3].offsetTop > pad.offsetTop :
        bounds('replay').top >= bounds('pads').bottom), '横屏双栏功能键在九宫格上方，窄屏保留底部重听');
      pad.click();
      get('replay').click();
      get('replay').click();
      check(music.muted && tracks.length === 2, '重听期间静音，连续点击只播放一次');
      tracks[1].onended();
      check(get('slots').firstChild.textContent === '1' && get('replay').disabled, '重听保留答案且不能重复');
      pad.click();
      pad.click();
      get('reveal').click();
      check(game.querySelectorAll('.wrong').length >= 2 && !get('review').hidden, '答错逐位对照');
      get('review').click();
      check(music.muted && !musicRunning, '结算听正确顺序时配乐保持停止');
      tracks[2].onended();
      game.querySelector('.hard input').click();
      get('start').click();
      await delay(10);
      check(!get('countdown').textContent && tracks[3].buffer.offsets.join() === '0,735,1470', '限时题标准节奏，播完才计时');
      tracks[3].onended();
      check(get('countdown').textContent && game.querySelector('.skipped:disabled') &&
        game.querySelector('.wagon.selected:enabled'), '困难模式锁定已给数字');
      const blank = game.querySelector('.wagon.selected');
      const position = [...get('slots').children].indexOf(blank);
      const wrongId = (tracks[3].buffer.ids[position] + 1) % 9;
      get('pads').children[wrongId].click();
      await delay(1100);
      context.interrupt();
      check(!get('resume').hidden && !get('countdown').textContent, '中断时暂停计时');
      await delay(1000);
      get('resume').click();
      await delay(10);
      check(blank.textContent === String(wrongId + 1) && get('countdown').textContent === '剩余 4 秒' &&
        tracks.length === 4, '恢复保留答案和剩余时间，不重播限时题');
      for (const [i, wagon] of [...get('slots').children].entries()) {
        if (wagon.disabled) continue;
        wagon.click();
        get('pads').children[tracks[3].buffer.ids[i]].click();
      }
      check(!get('countdown').textContent && !game.querySelector('.skipped.is-correct') &&
        game.querySelector('.wagon.is-correct') && game.querySelector('main').dataset.phase === 'correct',
        '困难模式自动判对，停表且只绿显作答格');
      await delay(1100);
      tracks.at(-1).onended();
      get('overview').click();
      check(game.querySelector('dialog[open]') && !get('countdown').textContent, '看全车时暂停限时作答');
      await delay(1100);
      get('back').click();
      check(get('countdown').textContent === '剩余 5 秒', '查看结束后恢复原剩余时间');
      await visit('addsub');
      await visit('soundMemory');
      stall = true;
      get('start').click();
      await delay(5100);
      check(!get('start').hidden && !get('audio-error').hidden, '解码超时可重新开始');
      stall = false;
      get('start').click();
      await delay(10);
      const interrupted = tracks.at(-1);
      const lateEnd = interrupted.onended;
      context.interrupt();
      get('resume').click();
      await delay(10);
      lateEnd();
      check(tracks.at(-1) !== interrupted && tracks.at(-1).buffer.ids.join() === interrupted.buffer.ids.join() &&
        pad.disabled, '中断后重播原题，旧回调不能提前开放作答');
      const firstCar = tracks.at(-1).buffer.ids.map(id => id + 1).join(' ');
      for (let round = 1; round <= 3; round++) {
        const track = tracks.at(-1);
        track.onended();
        for (const [i, id] of track.buffer.ids.entries()) {
          get('pads').children[id].click();
          check(get('slots').children[i].classList.contains('is-correct'), '填对的车厢立即变绿');
        }
        pad.click();
        check(pad.disabled && get('scoreboard').textContent.includes('本局 ' + round + ' 分'), '自动计分且防止重复输入 ' + round);
        await delay(1100);
        if (round === 1) checkEmptyCoach();
        check(get('train').querySelectorAll('.car').length === round && get('mini').children.length === round,
          '一题只接一节车厢，缩略图同步增长');
        check(music.muted && tracks.at(-1) !== track && !game.querySelector('.wagon.is-correct'), '自动换题并清除上一题颜色');
      }
      check(tracks.at(-1).buffer.ids.length === 4, '连续三题正确后增加一个车窗');
      tracks.at(-1).onended();
      pad.click();
      get('overview').click();
      get('map').querySelector('[data-number="1"]').click();
      check(get('history-digits').textContent === firstCar, '第一节车保留整题数字');
      get('back').click();
      check(get('slots').firstChild.textContent === '1' && get('slots').children[1].classList.contains('selected'),
        '看全车不丢答案或当前车窗');
      for (let i = 1; i < 4; i++) pad.click();
      get('reveal').click();
      check(get('scoreboard').textContent.includes('最高 3 分'), '结算保留最高分');
      get('start').click();
      await delay(10);
      check(!get('mini').children.length, '再出发清空上局车厢');
      for (let round = 0; round < 36; round++) {
        const track = tracks.at(-1);
        track.onended();
        for (const id of track.buffer.ids) get('pads').children[id].click();
        await delay(1050);
      }
      const longTrack = tracks.at(-1);
      longTrack.onended();
      check(get('mini').children.length === 36 && get('train').querySelectorAll('.car').length === 8 &&
        longTrack.buffer.ids.length === 15, '长列车只展示车尾，缩略图保留全车');
      if (wideTrain) {
        get('later').click();
        check(get('slots').scrollLeft > 0 && get('position').textContent === '1 / 15', '翻看后面车窗不改变选中位置');
        get('earlier').click();
        check(get('slots').scrollLeft === 0, '返回第一组车窗');
      }
      get('overview').click();
      check(get('map').querySelectorAll('.car').length === 36, '全车图可查看所有车厢');
      get('back').click();
      for (const [index, id] of longTrack.buffer.ids.entries()) {
        get('pads').children[index === 0 ? (id + 1) % 9 : id].click();
        if (index === 13) check(get('slots').scrollLeft > 0, '长题自动跟随末尾车窗');
      }
      check(get('slots').scrollLeft === 0 && get('position').textContent === '1 / 15', '自动定位开头的错位');
      get('slots').firstChild.click();
      get('pads').children[longTrack.buffer.ids[0]].click();
      check(get('total').textContent === '已拼 37 节', '长题改对只接一节');
      await visit('addsub');
    } finally {
      delete music.play;
      delete music.pause;
      VoiceAssets.decodeDigit = decodeDigit;
      window.AudioContext = Original;
    }
  }
  await visit('soundMemory');
  check(Array.from('123456789').every(text => VoiceAssets.path({text, clip:'digit'})?.startsWith('data:audio/mpeg;base64,//Nk')) &&
    !VoiceAssets.path({text:'0', clip:'digit'}) && !VoiceAssets.path({text:'1'}) &&
    document.querySelectorAll('script[src$="audio/digits/zh-CN.js"]').length === 1, '音频只加载一次');
}

window.addEventListener('load', async () => {
  try {
    await testPages();
    document.body.dataset.tests = 'passed';
  } catch (error) {
    document.body.textContent = error.stack;
  }
});
