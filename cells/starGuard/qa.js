const guardQaRows = PracticeBank.qaRows;

// 方位图和纯色圆形固定绘制，避免系统表情更换配色或物体位置。
function drawQaPicture(svg, picture) {
  const task = svg.querySelector('#task');
  svg.querySelector('#qaPicture')?.remove();
  task.style.display = '';
  if (!picture) return;
  task.style.display = 'none';
  const group = svg.ownerDocument.createElementNS(svg.namespaceURI,'g');
  group.id = 'qaPicture';
  const shape = (tag, attrs) => {
    const node = svg.ownerDocument.createElementNS(svg.namespaceURI,tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    group.append(node);
  };
  const color = {red:'--red-500',green:'--green-600',blue:'--blue-500'}[picture];
  if (color) shape('circle',{r:17,fill:'var('+color+')',stroke:'none'});
  else {
    const y = {inside:0,on:7,under:-7}[picture];
    const height = picture === 'inside' ? 34 : 22;
    shape('rect',{x:-24,y:y-height/2,width:48,height,rx:3,fill:'var(--orange-100)','stroke-width':2});
    shape('circle',{cy:{inside:0,on:-12,under:12}[picture],r:7,fill:'var(--red-500)','stroke-width':1.5});
  }
  task.after(group);
}

function guardQaDeck(words, review = []) {
  const icons = new Map(words.map(([name,pic]) => [name,pic]));
  const positions = {inside:'球在盒内',on:'球在盒上',under:'球在盒下'};
  // 两组旧错题都使用“听问答”前缀。显示名称改变时保留原存档键。
  const pool = new Map(guardQaRows.map(row => {
    const [id,word,count,question] = row;
    return ['听问答 ' + id + ' · ' + count + ' × ' + word + ' · ' + question,row];
  }));
  const priority = review.filter(key => pool.has(key));
  let previous, bag = [], turn = 0;
  return () => {
    if (!bag.length) {
      bag = shuffleExerciseItems([...pool.keys()]);
      if (bag[0] === previous) bag.push(bag.shift());
    }
    const urgent = turn++ % 3 === 0 && priority.find(key => bag.includes(key) && key !== previous);
    const prompt = urgent || bag[0];
    bag.splice(bag.indexOf(prompt),1);
    if (priority.includes(prompt)) priority.splice(priority.indexOf(prompt),1);
    previous = prompt;
    const [id,word,count,speech,correctKey,other,solution] = pool.get(prompt);
    const symbols = shuffleExerciseItems([correctKey,other]);
    const picture = id.startsWith('pos') || id.startsWith('col') ? word : null;
    const prep = id.startsWith('prep') ? word : null;
    if (prep && !Object.hasOwn(guardPrepScenes,prep)) throw new Error('未知介词场景 ' + prep);
    // @ 后是独立的主题图标，不加入词义、拼写题库。
    const form = id.startsWith('form') || id.startsWith('same');
    const icon = word.startsWith('@') ? word.slice(1).repeat(count)
      : prep ? guardPrepScenes[prep] : positions[word] || word.split(' ').map(key => icons.get(key)).join('').repeat(count);
    return [{qa:true, picture, prep, id, kind:'问答', prompt, icon,
      reportPrompt:icon + ' · ' + speech,
      speech, solution, correctKey, symbols,
      // 图示只出现在题干，避免按图配对猜中答案。
      labels:symbols.slice(), describe:String,
      instruction:form ? (speech.endsWith('Is or are?') ? '选 is 或 are' : '听问题，选词形') : id.startsWith('noun') ? '看数量，选词形' : '听问题，选答案', hint:'看看正确答案',
      judge:key => key === correctKey ? 'hit' : 'retry'}];
  };
}

// 每题独立持有播放器和延时任务。旧任务取消后不能再放行下落或结算。
function createQaTurn(win, card, {duck, syncVoice, beginDrop, advance, voiceOptions, demo}) {
  const clips = new Map(guardQaAudio.map(row => [row.text,row]));
  const path = text => VoiceAssets.qaPath(clips.get(text).id);
  let preload, pending, timer, timeout, suspended = false, closed = false;
  let stage = 'first', resumeStage, remaining, deadline, answerAt, pauseAt;
  let animDone = false, answered = false;
  // 演示独立于命中/撞击动画。首读与首演均结束后才放行一次。
  let dropped = false, demoDone = !demo, frame, demoTimer, demoStart, demoElapsed = 0;
  let still = false, generation = 0;
  function dropWhenReady() {
    if (stage !== 'fall' || !demoDone || suspended || closed || answered || dropped) return;
    dropped = true;
    beginDrop();
    syncVoice();
  }
  function stopDemo() {
    generation++;
    if (frame != null) win.cancelAnimationFrame(frame);
    win.clearTimeout(demoTimer);
    frame = null;
  }
  function runDemo() {
    stopDemo();
    const token = generation;
    demoStart = win.performance.now();
    const duration = still ? 1200 : 1800;
    function current() {
      return token === generation && !closed && !suspended && !answered;
    }
    function finishDemo() {
      if (!current()) return;
      stopDemo();
      demo(1);
      demoDone = true;
      dropWhenReady();
    }
    function tick() {
      if (!current()) return;
      const ms = demoElapsed + win.performance.now() - demoStart;
      if (ms >= duration) return finishDemo();
      demo(still ? 1 : Math.max(0,Math.min(1,(ms-300)/1200)));
      frame = win.requestAnimationFrame(tick);
    }
    // 浏览器可能合并或推迟帧回调，保留独立的结束定时器。
    demoTimer = win.setTimeout(finishDemo, Math.ceil(duration-demoElapsed));
    tick();
  }
  function showSteps() {
    if (!demo || answered) return;
    if (dropped) {
      stopDemo();
      demo(1);
    } else if (!still) {
      still = true;
      demoDone = false;
      demoElapsed = 0;
      runDemo();
    }
  }
  const engine = createGuardVoiceEngine(win, undefined, {
    ...voiceOptions, startTimeout:2000, path,
    take(src) {
      if (src !== path(card.solution)) return;
      const audio = preload;
      preload = null;
      return audio;
    }
  });
  const player = createSpeechPlayer(win,{engine,onState(state) {
    if (state === 'idle' || !pending) return;
    if (state === 'loading' || state === 'playing') return duck(true);
    complete(state === 'done');
  }});
  function cancel() {
    pending = null;
    win.clearTimeout(timeout);
    win.clearTimeout(timer);
    player.stop();
    duck(false);
  }
  function close() {
    closed = true;
    stopDemo();
    cancel();
    if (preload) {
      preload.removeAttribute('src');
      preload.load();
      preload = null;
    }
  }
  function play(mode) {
    stage = mode;
    const text = answered ? card.solution : card.speech;
    const job = pending = {};
    syncVoice();
    timeout = win.setTimeout(() => {
      if (pending === job) complete(false);
    }, clips.get(text).ms + 3000);
    player.play({text,lang:'en-US',rate:1});
  }
  function check() {
    syncVoice();
    if (closed || suspended || !animDone || stage !== 'done') return;
    close();
    advance();
  }
  function wait(mode, ms) {
    stage = mode;
    deadline = performance.now() + ms;
    timer = win.setTimeout(() => {
      if (closed || suspended || stage !== mode) return;
      stage = 'done';
      check();
    }, ms);
    syncVoice();
  }
  function silentAnswer() {
    wait('minimum',Math.max(0,1500 - (performance.now() - answerAt)));
  }
  function complete(ok) {
    cancel();
    if (!answered) {
      if (!ok) showSteps();
      stage = 'fall';
      dropWhenReady();
      syncVoice();
    } else if (!ok) silentAnswer();
    else if (stage === 'answer') wait('window',800);
    else { stage = 'done'; check(); }
  }
  return {
    start(sound) {
      if (demo) {
        still = !sound || win.matchMedia('(prefers-reduced-motion: reduce)').matches;
        runDemo();
      }
      if (!sound) return complete(false);
      if (win.Audio) {
        try { preload = new win.Audio(path(card.solution)); } catch { /* 播放时再加载 */ }
      }
      play('first');
    },
    get available() { return !closed && !suspended && ((stage === 'fall' && dropped) || stage === 'window'); },
    replay() {
      if (!this.available) return;
      win.clearTimeout(timer);
      if (!answered && demo && !still) {
        demoElapsed = 0;
        runDemo();
      }
      play(answered ? 'repeat-answer' : 'repeat-question');
    },
    settle(sound, alive) {
      cancel();
      answered = true;
      stopDemo();
      demo?.(1);
      answerAt = performance.now();
      if (!alive) { stage = 'done'; syncVoice(); }
      else if (sound) play('answer');
      else silentAnswer();
    },
    animationEnd() { animDone = true; check(); },
    pause() {
      suspended = true;
      pauseAt = performance.now();
      if (frame != null) {
        demoElapsed += win.performance.now() - demoStart;
        stopDemo();
        if (dropped) demo(1);
      }
      if (stage === 'minimum') remaining = deadline - pauseAt;
      resumeStage = stage;
      cancel();
      syncVoice();
    },
    resume(sound, restart) {
      suspended = false;
      if (answered) answerAt += performance.now() - pauseAt;
      if (!answered && !dropped) {
        if (!sound) showSteps();
        if (!demoDone && frame == null) runDemo();
        if (resumeStage === 'first' && sound) play('first');
        else { stage = 'fall'; dropWhenReady(); syncVoice(); }
        return;
      }
      if (!animDone) restart();
      if (resumeStage === 'window' || resumeStage === 'done') {
        stage = 'done';
        return check();
      }
      if (resumeStage === 'minimum') return wait('minimum', Math.max(0,remaining));
      if (resumeStage === 'fall' || resumeStage === 'repeat-question') {
        stage = 'fall';
        return syncVoice();
      }
      if (sound) play(resumeStage);
      else complete(false);
    },
    mute() {
      if (suspended || closed) return;
      if (pending || stage === 'window') complete(false);
      else showSteps();
      syncVoice();
    },
    close
  };
}

// 统一按可用宽度切换问答布局，避免相邻题目因句长不同发生跳动。
function layoutQaHud(guard, get, text, hits, hp) {
  const hud = guard.querySelector('.hud');
  const css = getComputedStyle(hud);
  const width = hud.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
  // 长短题共用同一布局，避免切题时计分栏反复出现和消失。
  const compact = width < 460;
  guard.classList.toggle('qa-compact',compact);
  get('life').dataset.count = '♥ ' + hp;
  get('score').hidden = compact;
  get('score').textContent = (compact ? '★ ' : '★ 击落 ') + hits;
  guard.classList.toggle('qa-narrow', width < 380);
  const label = get('round');
  label.setAttribute('aria-label',text);
  label.textContent = text;
}
