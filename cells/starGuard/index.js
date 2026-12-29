cells.starGuard = {
  styles: ['shared/exercise-keypad.css', 'cells/starGuard/style.css'],
  template: cellTemplates.starGuard,
  mount(root, win) {
    const get = id => root.getElementById(id);
    const scene = mountDefenseScene(get('space'));
    const combo = mountComboBadge(get('combo'));
    const music = get('bgm');
    let musicEnabled = true;
    try { musicEnabled = win.localStorage.getItem('guard-music') !== 'off'; } catch {}
    music.volume = .22;
    function syncMusic() {
      get('music').textContent = musicEnabled ? '音乐开' : '音乐关';
      get('music').setAttribute('aria-pressed', musicEnabled);
      if (!musicEnabled || paused || !running()) music.pause();
      else music.play().catch(() => {
        if (musicEnabled && running() && !paused && music.paused) {
          get('music').textContent = '重试音乐';
          get('music').setAttribute('aria-pressed', false);
        }
      });
    }
    get('music').onclick = () => {
      musicEnabled = get('music').getAttribute('aria-pressed') !== 'true';
      try { win.localStorage.setItem('guard-music', musicEnabled ? 'on' : 'off'); } catch {}
      syncMusic();
    };
    const speaker = createGuardSpeaker(win, state => {
      music.volume = state === 'loading' || state === 'playing' ? .055 : .22;
      if (state === 'error' || state === 'unsupported') feedback('暂时无法朗读');
    });
    const {source, target} = createExerciseInputChannel();
    const keypad = mountExerciseKeypad(get('keys'), {
      source, symbolLabel: (_, i) => card?.labels?.[i]
    });
    // 在倒计时组件清理之前保存已用时间。
    root.host.addEventListener('study-cell-hide', pause);
    const clock = mountCountdown(root, get('clock'), {onExpire: () => resolve(false)});
    const maxHp = Number(get('life').getAttribute('aria-valuemax'));
    for (let i = 0; i < maxHp; i++) get('life').append(win.document.createElement('i'));
    // 每艘飞碟在入场时锁定自己的下落时长，连击仅影响后续新题。
    const slowest = 10000, fastest = 4000;
    let pace = slowest, duration = slowest, otherDuration = slowest;
    let deck = guardDecks[0], nextWave, card, partner, paired, value;
    // 以当前计时段起点为基准记录两条轨道各自已下落的毫秒数。
    let age = 0, otherAge = 0, reserve, pending;
    const settings = {double: true};
    let phase = 'menu', paused = false, audio, sound = true;
    let hp, hits, wave, streak, best, lane, wrong, offset, length;
    const running = () => phase === 'fall' || phase === 'hit' || phase === 'crash';

    function tone(from, to) {
      if (!audio || !sound) return;
      const osc = audio.createOscillator(), gain = audio.createGain();
      const t = audio.currentTime;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + .18);
      gain.gain.setValueAtTime(.09, t);
      gain.gain.exponentialRampToValueAtTime(.001, t + .22);
      osc.connect(gain).connect(audio.destination);
      osc.start(); osc.stop(t + .23);
    }
    function enableSound() {
      if (!sound || !win.AudioContext) return;
      try {
        audio ??= new win.AudioContext();
        audio.resume().catch(() => {});
      } catch { audio = null; }
    }
    function feedback(text, retry = false) {
      get('feedback').toggleAttribute('data-wrong', retry);
      get('feedback').textContent = text;
    }
    function draw() {
      const delta = offset + clock.elapsed;
      const underway = phase === 'fall' ? delta : 0;
      const moving = underway || (phase === 'hit' ? delta : 0);
      scene.draw({prompt: running() ? card.prompt : '', lane, hp, maxHp, paired,
        partner: running() && partner && otherAge >= 0 ? partner.prompt : '',
        fall: (age + underway) / duration, partnerFall: Math.min(1, (otherAge + moving) / otherDuration),
        effect: phase, progress: delta / length});
    }
    function freeze() {
      scene.stop();
      clock.stop();
      speaker.stop();
    }
    function hud(change = 0) {
      get('pace').hidden = !running();
      get('pace').textContent = '新题 ' + pace / 1000 + ' 秒';
      get('life').setAttribute('aria-valuenow', hp);
      get('lifeText').textContent = '生命 ' + hp + '/' + maxHp;
      [...get('life').children].slice(1).forEach((bar, i) => bar.classList.toggle('filled', i < hp));
      get('repair').textContent = change > 0 ? '回血 +1' : !hp ? '炮台损坏'
        : change < 0 ? '受损 −' + Math.abs(change) : hp === maxHp ? '满血' : '回血进度 ' + streak % 3 + '/3';
      get('hp').textContent = '连击 ' + streak;
      get('hp').setAttribute('aria-label', '连续答对 ' + streak + ' 题');
      get('round').textContent = wave ? '第 ' + wave + ' 波' : '无尽模式';
      get('score').textContent = '★ 击落 ' + hits;
    }
    function panel(title, detail, button) {
      get('panel').hidden = false;
      get('headline').textContent = title;
      get('detail').textContent = detail;
      get('start').textContent = button;
      get('home').hidden = phase === 'menu';
    }
    function menu() {
      combo.clear();
      freeze();
      phase = 'menu';
      syncMusic();
      paused = false;
      hp = maxHp; hits = wave = streak = best = 0;
      reserve = pending = null;
      lane = age = otherAge = offset = 0; length = 1;
      get('play').hidden = true;
      get('settings').hidden = false;
      get('pause').disabled = true;
      get('prompt').textContent = '';
      panel('守住星球！', '守住炮台，看看能击落多少艘飞碟', '▶ 开始游戏');
      hud(); draw();
    }
    function finish() {
      combo.clear();
      freeze();
      phase = 'end';
      syncMusic();
      hud();
      get('pause').disabled = true;
      get('play').hidden = true;
      get('settings').hidden = false;
      panel('炮台需要维修', '击落 ' + hits + ' 艘 · 最长连击 ' + best + ' 次', '再来一局');
      draw();
    }
    function startClock() {
      clock.start(Math.max(1, length-offset));
      scene.run(draw);
    }
    function spawn() {
      if (!hp) return finish();
      wave++;
      [card, partner] = pending || nextWave();
      pending = null;
      paired = !!partner;
      lane = paired ? -1 : shuffleExerciseItems([-1,-.5,0,.5,1])[0];
      duration = otherDuration = pace;
      age = otherAge = 0;
      beginFall();
    }
    // 成对取题，先投放一艘，另一艘留给下一次空位。换题型前先清场。
    function replacement(live) {
      if (reserve) {
        const item = reserve;
        reserve = null;
        return item;
      }
      if (pending) return null;
      const batch = nextWave(live);
      if (batch.length !== 2) {
        pending = batch;
        return null;
      }
      wave++;
      reserve = batch[1];
      return batch[0];
    }
    function switchSides() {
      [card, partner] = [partner, card];
      [age, otherAge] = [otherAge, age];
      [duration, otherDuration] = [otherDuration, duration];
      lane = -lane;
    }
    function updatePrompt() {
      get('prompt').textContent = partner && otherAge >= 0
        ? (lane < 0 ? [card, partner] : [partner, card]).map(item => item.prompt).join('，')
        : card.prompt;
    }
    function beginFall() {
      phase = 'fall';
      wrong = false; value = '';
      offset = 0;
      // 负数表示还在等候入场。让较早出现的目标始终在前，补位也保留最小间隔。
      age = Math.max(0, age);
      if (partner) {
        if (otherAge > age) switchSides();
        // 加速后的飞碟也应错开到达，避免两题同时落地。
        const gap = Math.max(duration / 5, duration - otherDuration + otherDuration / 5);
        otherAge = Math.min(otherAge, age - gap);
      }
      length = partner && otherAge < 0 ? -otherAge : duration - age;
      updatePrompt();
      target.publish({symbols: card.symbols});
      get('keys').inert = false;
      get('voice').disabled = !card.speech || !sound;
      get('voice').textContent = card.speech ? '🔊 听' : '⌫';
      feedback(card.symbols.length ? '选图片' : partner && otherAge >= 0 ? '先答哪题都行' : '输入答案');
      hud();
      startClock();
      if (sound && card.speech) speaker.play(card.speech, .86);
    }
    // 先播完旧目标的动画，再取新题。只有空出的轨道从顶部重新计时。
    function afterEffect() {
      if (!paired || !hp) return spawn();
      if (partner && otherAge < 0) otherDuration = pace;
      if (partner && phase === 'hit') {
        // 首题提前击落时，先让排队的目标从顶部入场，补题在它之后。
        otherAge = otherAge < 0 ? 0 : Math.min(otherDuration, otherAge + length);
      }
      const fresh = replacement(partner);
      if (fresh) {
        card = fresh;
        duration = pace;
        age = 0;
        if (partner && otherAge === 0) switchSides();
        if (!partner) {
          partner = replacement(card);
          otherDuration = pace;
          otherAge = 0;
        }
      } else if (partner) {
        switchSides();
        partner = null;
      } else return spawn();
      beginFall();
    }
    function resolve(success) {
      if (paused) return;
      if (phase !== 'fall') {
        if (!running()) return;
        freeze();
        afterEffect();
        return;
      }
      if (!success && partner && otherAge < 0) {
        // 第二艘到达入场时刻，保留第一题的计时、输入和对错状态。
        age += length;
        otherAge = offset = 0;
        length = duration - age;
        updatePrompt();
        if (!value && !wrong) feedback('先答哪题都行');
        startClock();
        return;
      }
      const delta = success ? Math.min(length, offset + clock.elapsed) : length;
      age += delta;
      if (partner) otherAge += delta;
      if (!success && partner && otherAge >= otherDuration && age < duration) switchSides();
      const bothMissed = !success && partner && otherAge >= otherDuration;
      freeze();
      phase = success ? 'hit' : 'crash';
      get('keys').inert = true;
      get('voice').disabled = true;
      const before = hp;
      if (success) {
        hits++;
        streak = wrong ? 0 : streak + 1;
        if (!wrong) card.onFirstTry?.();
        if (streak && streak % 5 === 0) pace = Math.max(fastest, pace - 1000);
        best = Math.max(best,streak);
        combo.show(streak);
        const repair = streak && streak % 3 === 0 && hp < maxHp;
        if (repair) hp++;
        feedback(repair ? '回血 +1！' : streak > 1 ? streak + ' 连击！' : '击中！');
        tone(1100,140);
      } else {
        pace = Math.min(slowest, pace + (bothMissed ? 4000 : 2000));
        hp = Math.max(0, hp - (bothMissed ? 2 : 1));
        streak = 0;
        combo.clear();
        feedback(bothMissed ? card.hint + '\n' + partner.hint : card.hint, true);
        tone(180,45);
      }
      if (bothMissed) partner = null;
      hud(hp - before);
      length = paired ? (success ? 420 : 520) : success ? (hp > before ? 1100 : 640) : 1700;
      offset = 0;
      startClock();
    }
    function pause() {
      if (!running() || paused) return;
      offset += clock.elapsed;
      paused = true;
      combo.clear();
      syncMusic();
      freeze();
      get('keys').inert = true;
      get('pause').disabled = true;
      get('voice').disabled = true;
      panel('已暂停', '生命值和进度已保留', '▶ 继续');
    }
    function start() {
      enableSound();
      if (phase !== 'menu' && phase !== 'end' && !paused) return;
      get('settings').hidden = get('panel').hidden = true;
      get('play').hidden = get('pause').disabled = false;
      scene.resize();
      if (paused) {
        paused = false;
        get('keys').inert = phase !== 'fall';
        get('voice').disabled = phase !== 'fall' || (card.speech ? !sound : !value);
        startClock();
      } else {
        hp = maxHp; hits = wave = streak = best = 0;
        reserve = pending = null;
        pace = slowest;
        nextWave = deck.create(settings);
        spawn();
      }
      syncMusic();
      get('space').scrollIntoView({block:'nearest'});
      if (win.innerWidth <= 820) root.host.scrollIntoView({block:'start'});
    }
    target.onAction(action => {
      if (phase !== 'fall' || paused || clock.expired) return;
      if (action.type === 'backspace') value = value.slice(0,-1);
      else value += action.value;
      const result = value ? card.judge(value) : 'pending';
      if (result === 'hit') return resolve(true);
      const other = partner && otherAge >= 0 && value ? partner.judge(value) : null;
      if (other === 'hit') {
        switchSides();
        return resolve(true);
      }
      if (result === 'retry' && other !== 'pending') {
        value = ''; wrong = true; streak = 0;
        combo.clear();
        hud();
        feedback('再试试', true);
        tone(270,190);
      } else feedback(value ? value + ' _' : '输入答案');
      if (!card.speech) get('voice').disabled = !value;
    });
    let pressed;
    get('keys').addEventListener('pointerdown', () => { pressed = card; }, true);
    get('keys').addEventListener('click', event => {
      if (event.detail && pressed && pressed !== card) event.stopPropagation();
      pressed = null;
    }, true);
    get('voice').onclick = () => {
      if (card.speech) speaker.play(card.speech,.86);
      else source.send({type:'backspace'});
    };
    get('sound').onclick = () => {
      sound = !sound;
      get('sound').textContent = sound ? '🔊 音效' : '🔇 音效';
      get('sound').setAttribute('aria-pressed',sound);
      if (sound) enableSound();
      else speaker.stop();
      if (!paused && phase === 'fall' && card.speech) get('voice').disabled = !sound;
    };
    for (const item of guardDecks) {
      const button = win.document.createElement('button');
      button.className = 'btn ui-button';
      button.textContent = item.name;
      button.onclick = () => {
        deck = item;
        get('mathOptions').hidden = !item.math;
        get('intro').textContent = item.description;
        for (const el of get('decks').children) el.setAttribute('aria-pressed',el === button);
      };
      get('decks').append(button);
    }
    get('decks').firstChild.click();
    const modes = get('mathOptions').children;
    for (const button of modes) button.onclick = () => {
      settings.double = button.id === 'double';
      for (const el of modes) el.setAttribute('aria-pressed',el === button);
    };
    get('start').onclick = start;
    get('home').onclick = get('restart').onclick = menu;
    get('pause').onclick = pause;
    win.document.addEventListener('visibilitychange', () => { if (win.document.hidden) pause(); });
    win.addEventListener('pagehide', pause);
    new win.ResizeObserver(() => { scene.resize(); draw(); }).observe(get('space'));
    menu();
    return {onKeyDown(event) {
      if (event.key === 'Escape') pause();
      if (!paused && phase === 'fall') keypad.onKeyDown(event);
    }};
  }
};
