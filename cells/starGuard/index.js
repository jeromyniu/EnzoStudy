cells.starGuard = {
  styles: ['shared/exercise-keypad.css', 'cells/starGuard/style.css'],
  template: cellTemplates.starGuard,
  mount(root, win) {
    const get = id => root.getElementById(id);
    const guard = root.querySelector('.guard');
    function battleLayout(active) {
      const ready = !active && phase === 'menu';
      guard.classList.toggle('ready',ready);
      get('missionNote').hidden = !ready;
      guard.classList.toggle('in-battle',active);
      // 选关和暂停、结算共用同一个开始按钮，保留事件与键盘焦点。
      if (ready) get('settings').append(get('start'));
      else if (get('settings').contains(get('start'))) get('detail').after(get('start'));
      get('menuBar').hidden = active;
      get('settings').hidden = active;
      get('play').hidden = !active;
      if (!active) {
        clearQa();
        get('battlefield').append(get('panel'));
        get('menuBar').append(get('audioOptions'));
        get('panel').removeAttribute('role');
        get('play').inert = false;
      }
    }
    const progressStorage=GuardProgress.open(win);
    progressStorage.onMemoryOnly(reason => {
      const note=get('saveNote');
      note.textContent=reason+'，本次进度仅在本页保留';
      note.hidden=false;
    });
    const review = createGuardReview(win, root, progressStorage);
    const scene = mountDefenseScene(get('space'));
    const combo = mountComboBadge(get('combo'));
    const session = createGameAudioSession(win, root, () => audio);
    const music = createGuardMusic(win, get('bgm'), get('music'), () => {
      session.activate();
      return audioContext();
    });
    const voiceOptions = {context:audioContext};
    function syncMusic() {
      const playing = !paused && running();
      music.sync(playing);
      if (!playing) session.release();
    }
    let qaTurn;
    function syncVoice() {
      get('voice').disabled = !sound || paused || !hp || !qaTurn?.available;
    }
    function clearQa() {
      if (!qaTurn) return;
      qaTurn.close();
      qaTurn = null;
      guard.classList.remove('qa','qa-compact','qa-narrow');
      get('prepScene').setAttribute('hidden','');
      get('prepScene').replaceChildren();
      delete get('space').dataset.qaId;
      drawQaPicture(get('space'),null);
      get('round').style.removeProperty('font-size');
      get('round').removeAttribute('aria-label');
      get('score').hidden = false;
      delete get('play').dataset.type;
    }
    function qaButtons() { return [...get('keys').querySelectorAll('.op-key')]; }
    function qaHud() {
      const text = phase === 'fall' ? card.speech : card.solution;
      if (get('prompt').textContent !== text) get('prompt').textContent = text;
      layoutQaHud(guard,get,text,hits,hp);
    }
    function beginQa() {
      get('space').dataset.qaId = card.id;
      drawQaPicture(get('space'),card.picture);
      const demo = drawGuardPrep(get('prepScene'),card.prep);
      for (const [i,button] of qaButtons().entries()) {
        button.dataset.symbol = card.symbols[i];
        button.textContent = card.labels[i];
        button.setAttribute('aria-label',card.labels[i]);
        button.removeAttribute('data-answer-shake');
        button.removeAttribute('data-result');
      }
      const turn = qaTurn = createQaTurn(win,card,{
        duck:active => music.duck(active), syncVoice, voiceOptions, demo,
        beginDrop:() => { if (turn === qaTurn && !paused && phase === 'fall') startClock(); },
        advance() {
          if (turn !== qaTurn || paused || !running()) return;
          if (gameClock.expired || !hp) return finish(gameClock.expired);
          afterEffect();
        }
      });
      feedback(instruction());
      draw();
      turn.start(sound);
    }
    let listening = false;
    const speaker = createSpeechPlayer(win, {engine:createGuardVoiceEngine(win, undefined, voiceOptions), onState(state) {
      music.duck(state === 'loading' || state === 'playing');
      if (listening && ['done','empty','error','unsupported'].includes(state)) {
        endListening();
      }
    }});
    const {source, target} = createExerciseInputChannel();
    const keypad = mountExerciseKeypad(get('keys'), {
      source, zeroLast: true, symbolLabel: (_, i) => card?.labels?.[i],
      renderSymbol(button, symbol) {
        if (card?.reverse) return guardPictureChoice(button, symbol);
        if (!card?.pictures) return;
        const index = card.symbols.indexOf(symbol);
        const picture = win.document.createElement('span');
        picture.textContent = card.pictures[index];
        picture.setAttribute('aria-hidden','true');
        button.replaceChildren(picture,card.labels[index]);
      }
    });
    // 在倒计时组件清理之前保存已用时间。
    root.host.addEventListener('study-cell-hide', pause);
    const clock = mountCountdown(root, get('clock'), {onExpire: () => resolve(false)});
    // 整局时钟独立于飞碟计时。朗读、补题和命中动画均计入本局，暂停时保存余额。
    const rules = GameDifficulty.starGuard;
    const replay = GameDifficulty.replay;
    let replayLevel = 1;
    function resetReplay() {
      replayLevel = 1;
      if (phase === 'end') get('start').textContent = replay.label(1);
    }
    const gameLimit = rules.durationMs;
    const singleHitMs = 640;
    const limitText = gameLimit % 60000 ? gameLimit / 1000 + ' 秒' : gameLimit / 60000 + ' 分钟';
    let remaining;
    const formatTime = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0');
    const gameClock = mountCountdown(root, get('gameTime'), {
      format:formatTime, onExpire:() => finish(true)
    });
    const maxHp = Number(get('life').getAttribute('aria-valuemax'));
    for (let i = 0; i < maxHp; i++) get('life').append(win.document.createElement('i'));
    // 每艘飞碟在入场时锁定自己的下落时长，连击仅影响后续新题。
    const {slowest, fastest} = rules;
    let slowUses = 0;
    function launch(item) {
      const slow = item.challenge && GameDifficulty.pace.slowMs && slowUses < GameDifficulty.pace.slowUsesMax;
      if (slow) slowUses++;
      item.slow = !!slow;
      item.flight = guardFlight(pace + (item.extraTime || 0), item.crossing, slow);
      return item.flight.duration;
    }
    let pace = slowest, duration = slowest, otherDuration = slowest;
    let deck = guardDecks[0], nextWave, card, partner, paired, value;
    // 以当前计时段起点为基准记录两条轨道各自已下落的毫秒数。
    let age = 0, otherAge = 0, refills = 0;
    const settings = {double: true};
    let phase = 'menu', paused = false, audio, sound = true;
    let hp, hits, wave, streak, best, lane, wrong, offset, length;
    const running = () => phase === 'fall' || phase === 'hit' || phase === 'crash';

    const padEffect = createPadEffect(win, root);
    let impactBuffer, impactSource, impactPending = false;
    function stopImpact() {
      padEffect?.stop();
      if (!impactSource) return;
      impactSource.stop();
      impactSource.disconnect();
      impactSource = null;
    }
    function playImpact() {
      if (!sound || audio?.state !== 'running') return;
      impactBuffer ??= guardImpactBuffer(audio);
      impactSource = audio.createBufferSource();
      impactSource.buffer = impactBuffer;
      impactSource.connect(audio.destination);
      impactSource.start();
    }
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
    function audioContext() {
      const Context = win.AudioContext || win.webkitAudioContext;
      if (!Context) return null;
      try {
        audio ??= new Context();
        if (audio.state !== 'running') audio.resume().catch(() => {});
        return audio;
      } catch { return null; }
    }
    function feedback(text, retry = false) {
      get('feedback').toggleAttribute('data-wrong', retry);
      get('feedback').textContent = text;
    }
    function resizeScene() {
      scene.resize();
      if (running() && card.prep)
        scene.positionPicture(get('prepScene'),lane,guard.querySelector('.hud').offsetHeight);
    }
    // 只展示当前科目的示例，不调用题库、计时或语音。
    function previewShips() {
      const field = get('space');
      const w = field.clientWidth, h = field.clientHeight;
      const scale = Math.min(1.15, w / 560, h / 410);
      function preview(id, x, y, angle, text) {
        const ship = get(id);
        ship.style.display = '';
        ship.setAttribute('transform', 'translate(' + w*x + ' ' + h*y + ') rotate(' + angle + ') scale(' + scale + ')');
        ship.querySelector('text').textContent = text;
      }
      const compact = w <= 640;
      const {left, right} = menuLabels[deck.name] || {left:'?',right:'?'};
      if (deck.math && !settings.double) {
        preview('ship',.5,compact ? .58 : .5,0,left);
        get('partner').style.display = 'none';
      } else {
        preview('ship',.33,compact ? .62 : .54,-9,left);
        preview('partner',.67,compact ? .56 : .46,9,right);
      }
    }
    function draw() {
      const delta = offset + clock.elapsed;
      // 语文的换题时刻要留出朗读时间，光束与爆炸则按普通单题的速度播完。
      const animationMs = phase === 'hit' && card.chinese ? singleHitMs : length;
      const progress = Math.min(1, delta / animationMs);
      const underway = phase === 'fall' ? delta : 0;
      const moving = underway || (phase === 'hit' ? delta : 0);
      scene.draw({prompt: running() ? (card.prep ? '?' : card.icon || card.prompt) : '', lane, hp, maxHp, paired,
        sidePicture: !!card?.prep,
        partner: running() && partner && otherAge >= 0 ? partner.prompt : '',
        fall: card?.flight?.fraction(age + underway) ?? 0, partnerFall: partner?.flight?.fraction(otherAge + moving) ?? 0,
        effect: phase, progress});
      if (phase === 'menu') previewShips();
      // 与 defense-scene 中光束到达、飞碟消失的帧对齐，重绘和暂停续播不重复发声。
      if (impactPending && !paused && phase === 'hit' && progress >= .32) {
        impactPending = false;
        playImpact();
      }
    }
    function freeze() {
      stopImpact();
      listening = false;
      scene.stop();
      clock.stop();
      speaker.stop();
    }
    function hud(change = 0) {
      get('pace').hidden = !running();
      // 单题显示含保护的实际总时长，双题两艘的时长不同，仅显示新题基础速度。
      const timed = card?.extraTime || (!paired && (card?.crossing || card?.slow));
      get('pace').textContent = (timed ? '本题 ' + Math.round(duration / 100) / 10 : '新题 ' + pace / 1000) + ' 秒';
      get('life').setAttribute('aria-valuenow', hp);
      get('lifeText').textContent = '生命 ' + hp + '/' + maxHp;
      [...get('life').children].slice(1).forEach((bar, i) => bar.classList.toggle('filled', i < hp));
      get('repair').textContent = change > 0 ? '回血 +1' : !hp ? '炮台损坏'
        : change < 0 ? '受损 −' + Math.abs(change) : hp === maxHp ? '满血' : '回血进度 ' + streak % rules.repairEvery + '/' + rules.repairEvery;
      get('hp').textContent = '连击 ' + streak;
      get('hp').setAttribute('aria-label', '连续答对 ' + streak + ' 题');
      if (running() && card.qa) return qaHud();
      const stage = running() && card.holes ? (card.repair ? ' · 错位复习' : ' · 拼写 ' + card.level + ' 级') : '';
      get('round').textContent = wave ? '第 ' + wave + ' 波' + stage : '限时 ' + limitText;
      get('score').textContent = '★ 击落 ' + hits;
    }
    function panel(title, detail, button) {
      get('panel').hidden = false;
      get('headline').textContent = title;
      get('detail').textContent = detail;
      get('start').textContent = button;
      get('restart').hidden = phase === 'menu';
      if (paused) {
        guard.append(get('panel'));
        get('panel').setAttribute('role','dialog');
        get('restart').before(get('audioOptions'));
        get('play').inert = true;
        if (!root.host.hidden) get('start').focus({preventScroll:true});
      }
    }
    function menu() {
      gameClock.stop();
      combo.clear();
      freeze();
      phase = 'menu';
      resetReplay();
      syncMusic();
      paused = false;
      hp = maxHp; hits = wave = streak = best = 0;
      lane = age = otherAge = offset = 0; length = 1;
      battleLayout(false);
      get('pause').disabled = true;
      get('prompt').textContent = '';
      get('panel').hidden = true;
      get('start').textContent = '开始守护　▶';
      get('missionNote').textContent = '每局 ' + limitText + '，答对击落飞碟。连对 ' + GameDifficulty.starGuard.repairEvery + ' 题，恢复一格生命。';
      get('space').classList.remove('picture-task');
      get('characterPicture')?.remove();
      get('task').style.display = '';
      hud(); draw();
    }
    function finishReview() {
      if (phase === 'fall') card.cancel?.();
      if (phase === 'fall' && wrong) {
        card.complete?.(true,value);
        if (!card.cancel) card.settle?.(false);
        review.record(card, false);
      }
      review.finish();
    }
    function finish(timedOut = false) {
      gameClock.stop();
      finishReview();
      combo.clear();
      freeze();
      clearQa();
      phase = 'end';
      get('prompt').textContent = '';
      syncMusic();
      hud();
      get('pause').disabled = true;
      battleLayout(false);
      const won = timedOut && hp > 0;
      replayLevel = replay.next(replayLevel, won);
      panel(won ? limitText + '到！' : '炮台需要维修', '击落 ' + hits + ' 艘 · 最长连击 ' + best + ' 次', replay.label(replayLevel));
      draw();
    }
    function startClock() {
      clock.start(Math.max(1, length-offset));
      scene.run(draw);
    }
    function spawn() {
      if (!hp) return finish();
      wave++;
      [card, partner] = nextWave();
      refills = 0;
      paired = !!partner;
      // 介词题只从两侧入场，整题锁定一侧，重听、恢复和旋转屏幕都不重新抽轨道。
      lane = paired ? -1 : shuffleExerciseItems(card.prep ? [-1,1] : [-1,-.5,0,.5,1])[0];
      duration = launch(card);
      otherDuration = partner ? launch(partner) : pace;
      age = otherAge = 0;
      beginFall();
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
        : card.chinese ? card.reportPrompt : card.prompt;
    }
    function beginFall() {
      if (!card.qa) clearQa();
      const task = get('space').querySelector('#task');
      get('space').querySelector('#characterPicture')?.remove();
      task.style.display = card.illustrated ? 'none' : '';
      if (card.illustrated) {
        const group = task.ownerDocument.createElementNS(task.namespaceURI, 'g');
        group.id = 'characterPicture';
        group.innerHTML = guardIllustration(card.solution, card.symbols.length === 4);
        const picture = group.firstElementChild;
        picture.setAttribute('x', -30);
        picture.setAttribute('y', -23);
        picture.setAttribute('width', 60);
        picture.setAttribute('height', 49);
        task.after(group);
      }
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
      guard.classList.toggle('qa',!!card.qa);
      if (!card.qa) updatePrompt();
      // 同一组选项可能从文字切换为图片，键盘不能沿用上次的按钮。
      const keys = get('keys');
      if (keys.hasAttribute('data-reverse') !== !!card.reverse) {
        keys.toggleAttribute('data-reverse', !!card.reverse);
        delete keys.dataset.mode;
      }
      target.publish({symbols: card.symbols});
      get('keys').inert = false;
      const chinese = !!card.chinese;
      // 语文、拼写和问答共用图窗。按实际图标数分配宽度，变体选择符不占一格。
      const icons = card.prep ? '' : card.icon || '';
      get('space').classList.toggle('picture-task', !!icons);
      get('space').style.setProperty('--object-count', Math.max(1, Array.from(icons.replace(/[\uFE0E\uFE0F]/g,'')).length));
      get('mathInput').hidden = chinese || !!card.speech;
      get('mathInput').textContent = '_';
      get('play').dataset.type = card.qa ? 'qa' : chinese ? 'chinese' : card.holes ? 'spell' : card.speech ? 'meaning' : 'math';
      get('voice').hidden = !card.speech;
      get('voice').disabled = !card.speech || !sound;
      get('erase').hidden = chinese || (!!card.speech && !card.holes);
      get('erase').disabled = true;
      get('keys').dataset.lesson = card.kind || '';
      get('keys').style.setProperty('--choices', card.symbols.length);
      updateCue();
      const picture = get('prepScene');
      picture.toggleAttribute('hidden',!card.prep);
      // 静态构图裁掉两侧空白，运动题保留完整的起终点。
      if (card.prep) picture.setAttribute('viewBox', /[AB]$/.test(card.prep) ? '20 0 240 116' : '0 0 280 116');
      hud();
      resizeScene();
      if (card.qa) return beginQa();
      if (card.speech && sound) listen();
      else {
        feedback(instruction());
        startClock();
      }
    }
    function instruction() {
      if (card.instruction) return card.instruction;
      if (card.holes) return card.meaning + ' · 点字母';
      return partner && otherAge >= 0 ? '先答哪题都行' : '输入答案';
    }
    function showLetters(failed = false, reveal = false) {
      const line = win.document.createElement('span');
      line.className = 'spell-line';
      const current = card.holes[value.length];
      card.slots(value).split(' ').forEach((letter, i) => {
        const cell = win.document.createElement('span');
        cell.textContent = reveal ? card.solution[i] : letter;
        if (letter === '_' && reveal) cell.className = 'missed';
        else if (i === current) {
          cell.className = 'current';
          if (failed) cell.setAttribute('data-answer-shake','');
        } else if (card.holes.includes(i)) cell.className = 'filled-letter';
        line.append(cell);
      });
      get('cue').replaceChildren(line);
    }
    function updateCue() {
      const cue = get('cue');
      cue.hidden = !card.holes;
      if (card.holes) showLetters();
      else cue.textContent = '';
    }
    function listen() {
      if (!sound || !card.speech || paused || phase !== 'fall' || listening || clock.expired) return;
      offset += clock.elapsed;
      scene.stop();
      clock.stop();
      listening = true;
      get('voice').disabled = true;
      get('keys').inert = true;
      feedback('听一听…');
      draw();
      speaker.play({text:card.speech, lang:'en-US', rate:.86});
    }
    function endListening() {
      listening = false;
      updateCue();
      get('voice').disabled = !sound;
      get('keys').inert = false;
      feedback(instruction());
      startClock();
    }
    // 先播完旧目标的动画，再取新题。只有空出的轨道从顶部重新计时。
    function afterEffect() {
      if (!paired || !hp || !partner) return spawn();
      if (otherAge < 0) {
        // 等候入场时可以跟随最新连击速度，但沿用原本分配的挑战机会。
        partner.flight = guardFlight(pace, partner.crossing, partner.slow);
        otherDuration = partner.flight.duration;
      }
      if (phase === 'hit') {
        // 首题提前击落时，先让排队的目标从顶部入场，补题在它之后。
        otherAge = otherAge < 0 ? 0 : Math.min(otherDuration, otherAge + length);
      }
      // 数学专项每两个补位算一波。混合模式等两艘都结束后再切题型。
      const fresh = nextWave.refill?.(card.skill,partner);
      if (fresh) {
        if (refills++ % 2 === 0) wave++;
        card = fresh;
        duration = launch(fresh);
        age = 0;
        if (otherAge === 0) switchSides();
      } else {
        switchSides();
        partner = null;
      }
      beginFall();
    }
    function resolve(success) {
      if (paused) return;
      if (gameClock.expired) return finish(true);
      if (phase !== 'fall') {
        if (!running()) return;
        if (qaTurn) {
          offset = length;
          scene.stop();
          clock.stop();
          draw();
          qaTurn.animationEnd();
          return;
        }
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
      impactPending = success && sound && !card.qa;
      get('keys').inert = true;
      get('voice').disabled = true;
      if (card.holes) {
        showLetters(false,true);
        card.complete(success,value);
      }
      if (card.reveal) {
        get('cue').hidden = false;
        get('cue').textContent = card.reveal;
      }
      get('erase').disabled = true;
      if (!get('mathInput').hidden) get('mathInput').textContent = card.solution;
      if (card.timeout && !success) card.timeout(age); // 倒计时回调前已清零，age 保留本题累计时长。
      else card.settle?.(success && !wrong);
      review.record(card, success, value);
      if (bothMissed) {
        partner.settle?.(false);
        review.record(partner, false);
      }
      const before = hp;
      if (success) {
        hits++;
        streak = wrong ? 0 : streak + 1;
        if (streak && streak % rules.speedUpEvery === 0) pace = Math.max(fastest, pace - rules.speedUpMs);
        best = Math.max(best,streak);
        combo.show(streak);
        const repair = streak && streak % rules.repairEvery === 0 && hp < maxHp;
        if (repair) hp++;
        feedback(repair ? '回血 +1！' : streak > 1 ? streak + ' 连击！' : '击中！');
        if (impactPending && padEffect) {
          // 音效文件包含发射和延迟命中两部分，在答题手势内一起启动。
          impactPending = false;
          padEffect.play('cells/starGuard/impact.wav', playImpact);
        } else if (!card.qa) tone(1100,140);
      } else {
        pace = Math.min(slowest, pace + rules.missReliefMs * (bothMissed ? 2 : 1));
        hp = Math.max(0, hp - (bothMissed ? 2 : 1));
        streak = 0;
        combo.clear();
        feedback(card.chinese ? '再认一认' : bothMissed ? card.hint + '\n' + partner.hint : card.hint, true);
        if (!card.qa) tone(180,45);
      }
      if (qaTurn) {
        for (const button of qaButtons()) {
          button.removeAttribute('data-answer-shake');
          button.dataset.result = button.dataset.symbol === card.correctKey ? 'correct' : 'other';
        }
        qaTurn.settle(sound, hp > 0);
      }
      const example = card.chinese && guardChineseExamples[card.solution];
      if (card.chinese) {
        get('cue').hidden = false;
        get('cue').textContent = card.hint + (example ? ' · ' + example.word : '');
        const text = example ? card.solution + '，' + example.word + '。' : card.solution;
        if (sound) speaker.play({text, lang:'zh-CN', rate:.9});
      }
      if (bothMissed) partner = null;
      hud(hp - before);
      length = paired ? (success ? 420 : 520) : success ? (hp > before ? 1100 : singleHitMs) : 1700;
      if (card.chinese) {
        // 连读时给媒体启动和 0.9 倍速播放留足时间。
        length = Math.max(length,1500);
        if (example && sound) length = Math.max(length, Math.ceil(example.ms / .9) + 350);
      }
      offset = 0;
      startClock();
    }
    function pause() {
      if (!running() || paused) return;
      remaining -= gameClock.elapsed;
      if (remaining <= 0) return finish(true);
      gameClock.stop();
      offset += clock.elapsed;
      paused = true;
      qaTurn?.pause();
      combo.clear();
      syncMusic();
      freeze();
      get('keys').inert = true;
      get('pause').disabled = true;
      get('voice').disabled = true;
      panel('已暂停', '剩余 ' + formatTime(Math.ceil(remaining / 1000)) + ' · 已击落 ' + hits + ' 艘', '▶ 继续游戏');
    }
    function start() {
      if (phase !== 'menu' && phase !== 'end' && !paused) return;
      if (sound) { session.activate(); audioContext(); }
      battleLayout(true);
      get('panel').hidden = true;
      get('pause').disabled = false;
      get('play').inert = false;
      resizeScene();
      if (!paused) remaining = gameLimit;
      gameClock.start(remaining);
      if (paused) {
        paused = false;
        get('keys').inert = phase !== 'fall';
        if (qaTurn) {
          get('pause').disabled = false;
          syncMusic();
          get('pause').focus({preventScroll:true});
          qaTurn.resume(sound,startClock);
          return;
        }
        get('voice').disabled = phase !== 'fall' || (card.speech ? !sound : !value);
        if (phase === 'fall' && card.speech && sound) listen();
        else startClock();
      } else {
        hp = maxHp; hits = wave = streak = best = 0;
        slowUses = 0;
        pace = replay.starMs(replayLevel);
        nextWave = deck.create({...settings, win, progressStorage, reviewStore:GuardReviewStore.open(win,progressStorage), review:review.start(), spellingErrors:review.spellingErrors()});
        spawn();
      }
      syncMusic();
      get('pause').focus({preventScroll:true});
    }
    target.onAction(action => {
      if (gameClock.expired) return finish(true);
      if (phase !== 'fall' || paused || listening || clock.expired) return;
      if (action.type === 'backspace' && !value) return;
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
        if (qaTurn) {
          for (const button of qaButtons()) {
            button.removeAttribute('data-answer-shake');
            if (button.dataset.symbol === value) {
              void button.offsetWidth;
              button.setAttribute('data-answer-shake','');
            }
          }
        }
        review.retry(value, !!partner && otherAge >= 0, card);
        card.mistake?.(value);
        value = card.holes ? value.slice(0,-1) : '';
        wrong = true; streak = 0;
        combo.clear();
        hud();
        if (card.holes) showLetters(true);
        else updateCue();
        feedback(card.holes ? card.meaning + ' · 再试试' : '再试试', true);
        tone(270,190);
      } else if (card.slots) {
        updateCue();
        feedback(instruction());
      } else feedback(instruction());
      if (!get('mathInput').hidden) get('mathInput').textContent = value ? value + ' _' : '_';
      get('erase').disabled = !value;
    });
    let pressed;
    get('keys').addEventListener('pointerdown', () => { pressed = card; }, true);
    get('keys').addEventListener('click', event => {
      if (event.detail && pressed && pressed !== card) event.stopPropagation();
      pressed = null;
    }, true);
    get('voice').onclick = () => qaTurn ? qaTurn.replay() : listen();
    get('erase').onclick = () => source.send({type:'backspace'});
    get('sound').onclick = () => {
      sound = !sound;
      get('sound').textContent = sound ? '🔊 音效' : '🔇 音效';
      get('sound').setAttribute('aria-pressed',sound);
      if (sound && running() && !paused) {
        session.activate();
        audioContext();
      }
      if (qaTurn) {
        if (!sound) qaTurn.mute();
        syncVoice();
        return;
      }
      if (!sound) {
        impactPending = false;
        stopImpact();
        speaker.stop();
        if (phase === 'fall' && card.speech) {
          updateCue();
          if (listening) endListening();
        }
      }
      if (!paused && phase === 'fall' && card.speech) get('voice').disabled = !sound;
    };
    function updateIntro() {
      if (deck.englishOptions && settings.focus === 'all') {
        get('intro').textContent = '单词含义、单词拼写和问答随机出现';
        return;
      }
      if (deck.englishOptions && settings.focus === 'qa') {
        get('intro').textContent = guardQaRows.length + ' 道题 · 听问题，看图选答案';
        return;
      }
      get('intro').textContent = deck.englishOptions && settings.focus === 'spelling'
        ? '新词先补 1 格，同级连续答对两次多补 1 格，直到全拼'
        : deck.description;
    }
    const englishOptions = get('englishOptions');
    for (const lesson of guardDecks.find(item => item.englishOptions).englishOptions) {
      const button = win.document.createElement('button');
      button.className = 'btn ui-button';
      button.textContent = lesson.name;
      button.dataset.focus = lesson.id;
      button.onclick = () => {
        if (settings.focus !== lesson.id) resetReplay();
        settings.focus = lesson.id;
        updateIntro();
        for (const el of englishOptions.children) el.setAttribute('aria-pressed',el === button);
      };
      englishOptions.append(button);
    }
    englishOptions.firstChild.click();
    const topic = get('topic');
    for (const name of guardDecks.find(item => item.topics).topics) topic.add(new win.Option(name,name));
    topic.onchange = () => {
      if (settings.topic !== topic.value) resetReplay();
      settings.topic = topic.value;
    };
    const menuLabels = {
      '数学':{symbol:'＋ −', label:'口算', left:'6 + 3', right:'9 − 4'},
      '英语练习':{symbol:'Aa', label:'英语', left:'sun', right:'star'},
      '语文':{symbol:'文', label:'语文', left:'太阳', right:'星星'},
      '混合':{symbol:'✦', label:'混合', left:'6 + 3', right:'star'}
    };
    for (const item of guardDecks) {
      const button = win.document.createElement('button');
      button.className = 'btn ui-button';
      const {symbol,label} = menuLabels[item.name] || {symbol:'',label:item.name};
      button.textContent = label;
      const icon = win.document.createElement('strong');
      icon.setAttribute('aria-hidden','true');
      icon.textContent = symbol;
      button.prepend(icon);
      button.onclick = () => {
        if (deck !== item) resetReplay();
        deck = item;
        if (guard.classList.contains('ready')) previewShips();
        get('chineseOptions').hidden = !item.topics;
        englishOptions.hidden = !item.englishOptions;
        get('mathOptions').hidden = !item.math;
        updateIntro();
        for (const el of get('decks').children) el.setAttribute('aria-pressed',el === button);
      };
      get('decks').append(button);
    }
    get('decks').firstChild.click();
    const modes = get('mathOptions').children;
    for (const button of modes) button.onclick = () => {
      const double = button.id === 'double';
      if (settings.double !== double) resetReplay();
      settings.double = double;
      if (phase === 'menu') previewShips();
      for (const el of modes) el.setAttribute('aria-pressed',el === button);
    };
    get('start').onclick = start;
    function returnToMenu() {
      if (running()) finishReview();
      menu();
      get('start').focus({preventScroll:true});
      get('battlefield').scrollIntoView({block:'nearest'});
    }
    get('restart').onclick = returnToMenu;
    get('pause').onclick = pause;
    win.document.addEventListener('visibilitychange', () => { if (win.document.hidden) pause(); });
    win.addEventListener('pagehide', pause);
    win.document.fonts?.ready.then(() => { if (qaTurn) qaHud(); });
    function redrawLayout() {
      if (qaTurn) qaHud();
      resizeScene();
      draw();
    }
    // 部分移动内核没有 ResizeObserver，不能因此中断整个选关页挂载。
    try {
      const layout = new win.ResizeObserver(redrawLayout);
      layout.observe(get('battlefield'));
      layout.observe(get('space'));
    } catch {
      win.addEventListener('resize', redrawLayout);
      root.host.addEventListener('study-cell-open', redrawLayout);
    }
    menu();
    return {onKeyDown(event) {
      if (event.key === 'Tab' && running()) {
        const buttons = [...guard.querySelectorAll('button:enabled')].filter(button =>
          button.offsetWidth && !button.closest('[inert]'));
        const index = buttons.indexOf(root.activeElement);
        if (buttons.length && (index < 0 || (event.shiftKey ? index === 0 : index === buttons.length-1))) {
          event.preventDefault();
          buttons[event.shiftKey ? buttons.length-1 : 0].focus({preventScroll:true});
        }
        return;
      }
      if (event.key === 'Escape' && !event.repeat) {
        if (paused) start();
        else pause();
        return;
      }
      if (!paused && !listening && phase === 'fall') {
        if (qaTurn) {
          if (event.repeat) { event.preventDefault(); return; }
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            qaButtons()[event.key === 'ArrowLeft' ? 0 : 1]?.focus();
          } else if (card.symbols.includes(event.key)) keypad.onKeyDown(event);
          return;
        }
        if (card.chinese && /^[1-4]$/.test(event.key) && !event.repeat) {
          const button = get('keys').querySelectorAll('.op-key')[Number(event.key)-1];
          button?.click();
        } else keypad.onKeyDown(event);
      }
    }};
  }
};
