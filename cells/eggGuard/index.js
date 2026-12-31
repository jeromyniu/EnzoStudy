// 恐龙蛋保卫战页卡：会话循环、题卡渲染、输入、语音、HUD 与存档接线。业务数值全部交给 battle / adaptive-practice / deck。
cells.eggGuard = {
  styles: ['shared/exercise-keypad.css', 'shared/exercise-answer.css', 'cells/eggGuard/style.css'],
  template: cellTemplates.eggGuard,
  mount(root, win) {
    'use strict';
    const doc = root.ownerDocument;
    const get = id => root.getElementById(id);
    const Bank = PracticeBank;
    const DURATION = EggGuardBattle.DEFAULTS.durationMs;
    const RING_LEN = 263.9;

    const el = {
      stage: get('stage'), scene: get('scene'), actors: get('actors'), combo: get('combo'), comboText: get('comboText'),
      timer: get('timer'), pause: get('pause'), enemyHp: get('enemyHp'), charge: get('charge'),
      shieldMark: get('shieldMark'), danger: get('danger'), dangerRing: get('dangerRing'), dangerNum: get('dangerNum'), dangerHint: get('dangerHint'),
      damage: get('damage'), toast: get('toast'), status: get('status'), dock: get('dock'),
      voice: get('voice'), prompt: get('prompt'), starBadge: get('starBadge'), hintBtn: get('hintBtn'),
      hintBar: get('hintBar'), hintPic: get('hintPic'), hintText: get('hintText'), keys: get('keys'),
      ready: get('ready'), modes: get('modes'), englishOptions: get('englishOptions'), chineseOptions: get('chineseOptions'),
      topic: get('topic'), startBtn: get('startBtn'), saveNote: get('saveNote'),
      paused: get('paused'), resumeBtn: get('resumeBtn'), abortBtn: get('abortBtn'),
      result: get('result'), resultArt: get('resultArt'), resultTitle: get('resultTitle'),
      statTime: get('statTime'), statDone: get('statDone'), statWave: get('statWave'), statStar: get('statStar'),
      againBtn: get('againBtn'), changeBtn: get('changeBtn'), recordBtn: get('recordBtn'),
      record: get('record'), recordRows: get('recordRows'), recordBack: get('recordBack')
    };
    const hpCells = Array.from(el.enemyHp.children);
    const chargeCells = Array.from(el.charge.children);

    /* ---------- 存档 ---------- */
    let storage = null;
    try { storage = win.localStorage; } catch { storage = null; }
    const loaded = EggGuardProfile.load(storage);
    const profile = loaded.profile;
    let readOnly = loaded.readOnly;
    // 坏字段已局部回退并清洗，仍可继续写盘；只有遇到未知新版本才只读保留。
    let memoryOnly = readOnly;
    function showSaveNote() {
      if (readOnly) el.saveNote.textContent = '存档版本较新，本次进度仅在本页保留';
      else el.saveNote.textContent = '本次进度仅在本页保留';
      el.saveNote.hidden = !memoryOnly;
    }
    function save() {
      if (readOnly) { memoryOnly = true; showSaveNote(); return false; }
      const ok = EggGuardProfile.save(storage, profile);
      if (!ok) memoryOnly = true;
      showSaveNote();
      return ok;
    }

    /* ---------- 场景、语音、音效 ---------- */
    const scene = eggGuardScene.mount(el.scene, el.actors);
    const sound = createEggSound(win, root);

    // 每次播放带 token；会话切换、换题、暂停时递增 token，旧回调一律忽略。
    let session = null;
    let raf = 0;
    let tick = 0;
    let toastTimer = 0;
    let damageTimer = 0;
    let shakeTimer = 0;
    let view = emptyView();
    let lastStatus = '';
    function emptyView() { return {slot: null, maskSlots: [], optionButtons: [], padButtons: [], practiceBtn: null}; }

    const speaker = createSpeechPlayer(win, {engine: VoiceAssets.createEngine(win), onState: onSpeechState});

    function announce(text) {
      if (!text || text === lastStatus) return;
      lastStatus = text;
      el.status.textContent = text;
    }
    function fmtTime(ms) {
      const total = Math.max(0, Math.ceil(ms / 1000));
      const m = Math.floor(total / 60), s = total % 60;
      return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }
    const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));

    /* ---------- 时钟与战斗驱动 ---------- */
    function gameNow(now = performance.now()) {
      const s = session;
      if (!s) return 0;
      if (s.clock.pausedAt != null) return s.clock.pauseGameMs;
      return Math.max(0, now - s.clock.origin);
    }
    function inputTime(event) {
      let stamp = event?.timeStamp;
      if (stamp > 1e12) stamp -= performance.timeOrigin;
      if (!Number.isFinite(stamp) || stamp <= 0) return gameNow();
      return gameNow(Math.min(stamp, performance.now()));
    }
    function pump(events = [], onAccepted, passive = false) {
      const s = session;
      if (!s || s.phase !== 'playing' || s.battle.phase !== 'playing') return;
      const now = performance.now();
      const target = Math.max(gameNow(now), s.battle.elapsedMs);
      // Frames without effects are reversible. Replay delayed input from the
      // last committed event, never from the time the handler happened to run.
      const base = s.checkpoint || s.battle;
      const stamped = events.map(event => ({...event,
        at: Math.max(base.elapsedMs, event.at ?? target)}));
      const start = stamped.some(e => e.at < s.battle.elapsedMs) ? base : s.battle;
      // Do not consume the remainder of a stalled frame between queued
      // keystrokes (e.g. the first and final letters of the same word).
      const until = stamped.length ? Math.max(...stamped.map(e => e.at)) : target;
      const res = EggGuardBattle.advance(start, until, stamped);
      // Give queued DOM events a turn before publishing irreversible effects.
      // The deadline itself never moves: late input loses in Battle.advance.
      if (passive && res.effects.some(e => ['shieldUsed','danger','lose','win'].includes(e.type))) {
        if (!s.boundaryPending) {
          s.boundaryPending = true;
          return;
        }
      }
      s.boundaryPending = false;
      s.battle = res.state;
      s.checkpoint = events.length || res.effects.length ? res.state : base;
      if (onAccepted && stamped[0].at <= res.state.elapsedMs + 1e-7) onAccepted();
      handleEffects(res.effects, s);
      if (session === s && s.phase === 'playing') renderFrame();
    }
    // 帧循环以 requestAnimationFrame 驱动；另设 50ms 兜底定时器，保证标签页节流或无帧环境下
    // 边界结算、换题与终局仍按真实时间推进。两者谁先到谁执行，进入 frame 时先清掉另一路。
    function stopLoop() {
      if (raf) { win.cancelAnimationFrame(raf); raf = 0; }
      if (tick) { win.clearTimeout(tick); tick = 0; }
    }
    function frame() {
      if (raf) { win.cancelAnimationFrame(raf); raf = 0; }
      if (tick) { win.clearTimeout(tick); tick = 0; }
      const s = session;
      if (!s || s.phase !== 'playing') return;
      pump([], null, true);
      if (session !== s || s.phase !== 'playing') return;
      // 保留选中的字直到组词读完。抢蛋期间下一题照常开放，卡住的播放器不能阻塞换题。
      const readingExample = s.read?.kind === 'example' && s.battle.dangerMs === null &&
        s.battle.elapsedMs < s.read.deadline;
      if (!readingExample && !s.boundaryPending && s.nextAt != null && s.battle.elapsedMs + 0.5 >= s.nextAt) {
        s.nextAt = null;
        startQuestion();
        if (session !== s || s.phase !== 'playing') return;
      }
      raf = win.requestAnimationFrame(frame);
      tick = win.setTimeout(frame, 50);
    }
    function ensureLoop() {
      const s = session;
      if (s && s.phase === 'playing' && !raf && !tick) {
        raf = win.requestAnimationFrame(frame);
        tick = win.setTimeout(frame, 50);
      }
    }

    /* ---------- 表现效果 ---------- */
    function toast(text, ms = 3000) {
      if (win.clearTimeout) win.clearTimeout(toastTimer);
      el.toast.textContent = text;
      el.toast.dataset.show = 'true';
      toastTimer = win.setTimeout(() => { el.toast.dataset.show = 'false'; }, ms);
    }
    function popDamage(amount) {
      win.clearTimeout(damageTimer);
      const a = scene.anchors();
      el.damage.textContent = '-' + amount;
      el.damage.dataset.amount = amount >= 2 ? '2' : '1';
      const dx = Math.max(36, Math.min(a.W - 36, a.enemyHead.x - Math.max(40, a.W * 0.05)));
      const dy = Math.max(78, Math.min(a.H - 34, a.enemyHead.y + Math.max(8, a.H * 0.022)));
      el.damage.style.setProperty('--dmg-x', dx.toFixed(1) + 'px');
      el.damage.style.setProperty('--dmg-y', dy.toFixed(1) + 'px');
      el.damage.dataset.show = 'true';
      damageTimer = win.setTimeout(() => { el.damage.dataset.show = 'false'; }, 460);
    }
    function clearTransient() {
      win.clearTimeout(toastTimer); win.clearTimeout(damageTimer);
      el.toast.dataset.show = 'false';
      el.damage.dataset.show = 'false';
      if (session && session.phase !== 'paused') {
        session.fx.hitAt = null; session.fx.swap = false; session.fx.shieldAt = null;
      }
    }
    function shake(node) {
      if (!node) return;
      win.clearTimeout(shakeTimer);
      node.removeAttribute('data-answer-shake');
      void node.offsetWidth;
      node.setAttribute('data-answer-shake', '');
      shakeTimer = win.setTimeout(() => node.removeAttribute('data-answer-shake'), 220);
    }
    function handleEffects(effects, s) {
      let ended = null;
      for (const effect of effects) {
        switch (effect.type) {
          case 'hit':
            // A second correct answer interrupts the entrance and targets the new wave.
            if (s.fx.swap) toast('第 ' + s.battle.wave + ' 波来了！', 2600);
            s.fx.swap = false;
            s.fx.rescueMs = effect.danger ? s.fx.lastDangerMs ?? 0 : null;
            s.fx.hitAt = effect.at; s.fx.hitStar = Boolean(effect.star);
            s.fx.previousHp = effect.damage;
            s.fx.damage = effect.damage;
            sound.play(effect.star ? 'star' : 'hit', effect.combo);
            break;
          case 'shieldGain': toast('头盾亮起来了！'); sound.play(effect.type); break;
          case 'shieldUsed':
            s.fx.shieldAt = effect.at; toast('头盾挡下了这一击！'); sound.play(effect.type);
            break;
          case 'danger':
            // 抢蛋优先，立即结束订正后额外的阅读时间。
            if (s.nextAt != null) s.nextAt = Math.min(s.nextAt, effect.at + 520);
            announce('蛋被抱起来了，答对抢回来！'); sound.play('danger'); break;
          case 'rescue': toast('蛋抢回来了！'); sound.play(effect.type); break;
          case 'waveDown':
            s.report.waveDowns += 1;
            s.fx.previousHp -= effect.overkill;
            s.fx.swap = true;
            s.fx.peekPlayed = false;
            sound.play(effect.type);
            break;
          case 'win': ended = 'won'; break;
          case 'lose': ended = 'lost'; break;
          default: break;
        }
      }
      if (ended) finishGame(ended, s);
    }

    /* ---------- 语音 ---------- */
    function onSpeechState(state) {
      sound.speech(state === 'loading' || state === 'playing');
      const s = session;
      if (!s || !s.read) return;
      const meta = s.read;
      if (meta.token !== s.readToken) return;
      if (meta.kind === 'first') {
        if (state === 'playing') {
          if (meta.started) return;
          meta.started = true;
          pump([{type: 'readStart', qid: meta.qid, playId: meta.token}]);
        } else if (state === 'idle' || state === 'done' || state === 'empty' || state === 'error' || state === 'unsupported') {
          if (meta.finished) return;
          meta.finished = true;
          pump([{type: 'readEnd', qid: meta.qid, playId: meta.token}]);
          offerSlow();
        }
      } else if (meta.kind === 'replay' || meta.kind === 'example') {
        if (state !== 'loading' && state !== 'playing') { s.read = null; updateVoiceButton(); }
      }
    }
    function readExample(s, card) {
      if (card.kind !== 'chinese' || card.answer.length !== 1) return;
      // 先结束上一条提示，避免它的 idle 回调清除新录音的状态。
      speaker.stop();
      s.read = {kind:'example', token:++s.readToken, qid:card.qid, deadline:s.battle.elapsedMs + 4500};
      speaker.play({text:card.answer, lang:'zh-CN', clip:'chineseExample', rate:0.9});
    }
    function startFirstRead(card) {
      const s = session;
      s.readToken += 1;
      s.read = {kind: 'first', token: s.readToken, qid: card.qid, started: false, finished: false};
      updateVoiceButton();
      speaker.play({text: card.speech.text, lang: card.speech.lang || 'zh-CN', rate: card.speech.rate || 1});
    }
    // 星标半速与进退位减速：只在首读结束（或静音题开题）且尚未作答或求助时申请一次。
    function offerSlow() {
      const s = session;
      if (!s || s.phase !== 'playing' || s.battle.phase !== 'playing') return;
      const cur = s.current;
      if (!cur || !(cur.card.star || cur.card.crossing)) return;
      const a = cur.attempt;
      if (a.slowOffered || a.first !== null || a.helpCount > 0) return;
      a.slowOffered = true;
      const events = [];
      if (cur.card.crossing) events.push({type: 'crossingStart', qid: cur.card.qid});
      if (cur.card.star) events.push({type: 'slowStart', qid: cur.card.qid});
      pump(events);
    }
    function updateVoiceButton() {
      const cur = session && session.current;
      el.voice.disabled = !(session && session.phase === 'playing' && cur && cur.card.speech && cur.card.speech.text);
    }
    function onVoice() {
      const s = session;
      if (!s || s.phase !== 'playing') return;
      const cur = s.current;
      if (!cur || !cur.card.speech || !cur.card.speech.text) return;
      const meta = s.read;
      s.readToken += 1;
      s.read = null;
      if (meta && meta.kind === 'first' && !meta.finished) {
        meta.finished = true;
        pump([{type: 'readEnd', qid: meta.qid, playId: meta.token}]);
        offerSlow();
      }
      if (!session || session !== s || s.phase !== 'playing') return;
      try { speaker.stop(); } catch {}
      replayDiagram();
      s.read = {kind: 'replay', token: s.readToken, qid: cur.card.qid};
      updateVoiceButton();
      speaker.play({text: cur.card.speech.text, lang: cur.card.speech.lang || 'zh-CN', rate: cur.card.speech.rate || 1});
    }
    function speakHint(card) {
      const s = session;
      if (!s || !card.hint || !card.hint.speech) return;
      s.readToken += 1;
      s.read = {kind: 'hint', token: s.readToken, qid: card.qid};
      try { speaker.play({text: card.hint.speech, lang: card.hint.lang || 'zh-CN', rate: card.hint.rate || 0.95}); } catch {}
    }

    /* ---------- 出题调度：先抽题型袋，再在能力内部调度 ---------- */
    function createSchedule(settings) {
      const rng = Math.random;
      let bag = [];
      let lastUnit = null;
      let mathNext = null;
      const qaBag = [];
      function fill() {
        let list;
        if (settings.mode === 'math') list = ['math'];
        else if (settings.mode === 'chinese') list = [settings.topic ? 'zh.' + settings.topic : 'zh.all'];
        else if (settings.mode === 'english') {
          if (settings.englishFocus === 'all') list = ['en.meaning', 'en.meaning', 'en.spelling', 'en.spelling', 'qa', 'qa'];
          else if (settings.englishFocus === 'meaning') list = ['en.meaning'];
          else if (settings.englishFocus === 'spelling') list = ['en.spelling'];
          else list = ['qa'];
        } else list = ['math', 'en.meaning', 'en.spelling', 'zh.all'];
        list = Bank.shuffle(list.slice(), rng);
        if (list.length > 1 && list[0] === lastUnit) {
          const j = 1 + Math.floor(rng() * (list.length - 1));
          const first = list[0]; list[0] = list[j]; list[j] = first;
        }
        bag = list;
      }
      function nextQa() {
        if (!qaBag.length) qaBag.push(...Bank.shuffle(Bank.qaSkills.slice(), rng));
        return 'en.qa.' + qaBag.pop();
      }
      function next() {
        const locked = Object.keys(profile.skills).find(name => {
          const state = profile.skills[name];
          if (settings.mode === 'math' && !name.startsWith('math.')) return false;
          if (name.startsWith('math.') && !['math', 'mixed'].includes(settings.mode)) return false;
          return state.trial && state.pending.some(entry => (entry.kind === 'support' || entry.kind === 'verify') && !entry.active);
        });
        if (locked) return locked;
        if (!bag.length) fill();
        const unit = bag.shift();
        lastUnit = unit;
        if (unit === 'qa') return nextQa();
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

    let runSeq = 0;
    function makeSession(mode) {
      const s = {
        runId: ++runSeq, mode, phase: 'playing',
        battle: EggGuardBattle.initial({durationMs: DURATION}),
        clock: {origin: performance.now(), pausedAt: null, pauseGameMs: 0},
        deck: EggGuardDeck.create({rng: Math.random}),
        schedule: createSchedule({...profile.settings}),
        current: null, qSeq: 0, nextAt: null, checkpoint: null, boundaryPending: false,
        read: null, readToken: 0, readInterrupted: false,
        fx: {swap: false, hitAt: null, hitStar: false, shieldAt: null},
        report: {rows: {}, independent: 0, starWins: 0, waveDowns: 0}
      };
      return s;
    }

    /* ---------- 会话开始与题目 ---------- */
    function newAttempt() {
      return {
        text: '', filled: [], errors: 0, helpCount: 0, first: null, end: null,
        spellingErrorAt: -1, started: false, spellingFinished: false,
        solved: false, explained: false, locked: false, slowOffered: false
      };
    }
    const current = () => session && session.current;
    const attempt = () => current() && current().attempt;
    function accepting() {
      const cur = current();
      return Boolean(session && session.phase === 'playing' && session.battle.phase === 'playing' && cur &&
        !cur.attempt.locked && !cur.attempt.explained && !cur.attempt.solved);
    }

    function startQuestion() {
      const s = session;
      if (!s || s.phase !== 'playing' || s.battle.phase !== 'playing') return;
      const keepExample = s.read?.kind === 'example' && s.battle.dangerMs !== null;
      s.readToken += 1; s.read = null; s.readInterrupted = false;
      if (!keepExample) speaker.stop();
      pump([{type: 'questionChange', qid: null}]);
      if (session !== s || s.phase !== 'playing' || s.battle.phase !== 'playing') return;
      const skill = s.schedule.next();
      const task = AdaptivePractice.plan(profile, skill, Math.random, {avoidKeys: s.deck.avoidList(skill).slice(-1)});
      const card = s.deck.draw(task, profile);
      card.qid = 'r' + s.runId + '-' + (++s.qSeq);
      card.runId = s.runId;
      card.star = task.purpose === 'challenge';
      s.current = {skill, task, card, attempt: newAttempt()};
      renderQuestion(card);
      renderFrame();
      announce((card.star ? '挑战题。' : '') + describeCard(card));
      if (card.speech && card.speech.text) startFirstRead(card);
      else offerSlow();
    }
    function describeCard(card) {
      if (card.kind === 'math') return card.prompt + ' 等于几？';
      if (card.kind === 'meaning') return '请选出 ' + card.prompt + ' 的意思';
      if (card.kind === 'spelling') return '请补上缺少的字母，拼出 ' + card.prompt.zh;
      if (card.kind === 'qa') return card.prompt;
      return card.prompt.instruction + '：' + card.prompt.icon;
    }

    /* ---------- 题面与按键渲染 ---------- */
    function renderQuestion(card) {
      view = emptyView();
      el.hintBar.dataset.show = 'false';
      el.hintPic.hidden = true; el.hintPic.textContent = ''; el.hintText.textContent = '';
      el.starBadge.hidden = !card.star;
      el.prompt.className = 'egg-prompt';
      renderPrompt(card);
      renderKeys(card);
      updateVoiceButton();
    }
    // 同一条游戏时间线控制教学动画，暂停、重听、换题无需另启计时器。
    function replayDiagram() {
      if (!view.moveDiagram) return;
      view.demoStart = session.battle.elapsedMs;
      updateDiagram(view.demoStart);
    }
    function updateDiagram(ms) {
      if (!view.moveDiagram || view.demoStart == null) return;
      const fraction = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ? 1 : Math.min(1, Math.max(0, (ms - view.demoStart) / 1800));
      view.moveDiagram(fraction);
      if (fraction === 1) view.demoStart = null;
    }
    function qaPicture(visual) {
      if (!visual) return '';
      if (visual.type === 'icons') return visual.icons.map(icon => '<span>' + esc(icon) + '</span>').join('');
      if (visual.type === 'color') {
        return visual.dots.map(dot => {
          const tone = dot === '🔴' ? 'red' : dot === '🔵' ? 'blue' : dot === '🟢' ? 'green' : '';
          return '<span class="egg-dot' + (tone ? ' egg-dot--' + tone : '') + '"></span>';
        }).join('');
      }
      if (visual.type === 'position') return '<span class="egg-posbox"><span class="ball" data-where="' + esc(visual.where) + '">⚽</span></span>';
      if (visual.type === 'scene') return '<svg class="egg-diagram" viewBox="0 0 280 116" role="img"></svg>';
      return '';
    }
    function renderPrompt(card) {
      if (card.kind === 'math') {
        el.prompt.classList.add('egg-eq');
        const m = String(card.prompt).match(/^(\d+)\s*([+−-])\s*(\d+)$/);
        if (m) {
          el.prompt.innerHTML = '<span>' + m[1] + '</span><span class="op">' + esc(m[2]) + '</span><span>' + m[3] +
            '</span><span class="op">=</span><span class="egg-slot" data-state="empty">0</span>';
          el.prompt.dataset.long = String(m[1].length + m[3].length > 2);
          view.slot = el.prompt.querySelector('.egg-slot');
        } else {
          el.prompt.textContent = card.prompt + ' = ?';
        }
      } else if (card.kind === 'meaning') {
        el.prompt.classList.add('egg-prompt--stack');
        el.prompt.innerHTML = '<span class="egg-word">' + esc(card.prompt) + '</span><span class="egg-zh-cue">' + esc(card.instruction) + '</span>';
      } else if (card.kind === 'spelling') {
        el.prompt.classList.add('egg-prompt--stack');
        const word = card.wordName;
        const holes = card.holes;
        const mask = Array.from(word).map((ch, index) => {
          if (holes.includes(index)) {
            return '<span data-hole="' + index + '" data-order="' + holes.indexOf(index) + '" data-filled="false">?</span>';
          }
          return '<span data-fixed="true">' + esc(ch) + '</span>';
        }).join('');
        el.prompt.innerHTML = '<span class="egg-zh-cue">' + esc(card.prompt.icon) + ' ' + esc(card.prompt.zh) + '</span><span class="egg-mask">' + mask +
          '</span><span class="egg-zh-cue">' + esc(card.instruction) + '</span>';
        view.maskSlots = Array.from(el.prompt.querySelectorAll('.egg-mask [data-hole]')).sort((a, b) => Number(a.dataset.order) - Number(b.dataset.order));
        updateMask();
      } else if (card.kind === 'qa') {
        el.prompt.classList.add('egg-prompt--qa');
        el.prompt.innerHTML = '<div class="egg-qa"><div class="picrow">' + qaPicture(card.visual) + '</div><div class="qtext">' + esc(card.prompt) +
          '</div><div class="egg-zh-cue">' + esc(card.instruction) + '</div></div>';
        if (card.visual.type === 'scene') {
          const svg = el.prompt.querySelector('.egg-diagram');
          svg.setAttribute('aria-label', guardPrepScenes[card.visual.key]);
          view.moveDiagram = drawGuardPrep(svg, card.visual.key);
          replayDiagram();
        }
      } else if (card.kind === 'chinese') {
        el.prompt.classList.add('egg-prompt--stack');
        el.prompt.innerHTML = '<span class="egg-bigicon">' + esc(card.prompt.icon) + '</span><span class="egg-instruction">' + esc(card.prompt.instruction) + '</span>';
      }
    }
    function renderKeys(card) {
      el.keys.textContent = '';
      view.optionButtons = []; view.padButtons = []; view.practiceBtn = null;
      if (card.kind === 'math') {
        const pad = doc.createElement('div'); pad.className = 'egg-pad';
        const orders = {'1': '0', '2': '1', '3': '2', '4': '3', '5': '4', '6': '5', '7': '6', '8': '7', '9': '8', '0': '9'};
        const layout = ['1', '2', '3', '4', '5', 'del', '6', '7', '8', '9', '0'];
        for (const item of layout) {
          const button = doc.createElement('button');
          button.type = 'button'; button.className = 'egg-key';
          button.dataset.order = 'true';
          button.style.setProperty('--order', item === 'del' ? '10' : item === 'ok' ? '11' : orders[item]);
          if (item === 'del') {
            button.classList.add('egg-key--del');
            button.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#eggIcoDel"/></svg><span class="visually-hidden">⌫</span>';
            button.dataset.action = 'backspace';
            button.setAttribute('aria-label', '退格'); button.addEventListener('click', onBackspace);
          } else {
            button.textContent = item; button.dataset.digit = item; button.setAttribute('aria-label', '输入 ' + item);
            button.addEventListener('click', event => onDigit(item, event));
          }
          pad.append(button); view.padButtons.push(button);
        }
        el.keys.append(pad);
      } else if (card.kind === 'spelling') {
        const wrap = doc.createElement('div'); wrap.className = 'egg-options egg-options--letters';
        card.letters.forEach(letter => {
          const button = doc.createElement('button');
          button.type = 'button'; button.className = 'egg-option egg-letter';
          button.textContent = letter; button.dataset.letter = letter;
          button.setAttribute('aria-label', '字母 ' + letter);
          button.addEventListener('click', event => onLetter(letter, button, event));
          wrap.append(button); view.padButtons.push(button);
        });
        const back = doc.createElement('button');
        back.type = 'button'; back.className = 'egg-option egg-option--del';
        back.textContent = '⌫'; back.setAttribute('aria-label', '退格');
        back.addEventListener('click', onBackspace);
        wrap.append(back); view.padButtons.push(back);
        el.keys.append(wrap);
      } else if (card.options) {
        const wrap = doc.createElement('div');
        wrap.className = 'egg-options' + (card.kind === 'chinese' ? ' egg-options--zh' : card.kind === 'qa' ? ' egg-options--qa' : '');
        card.options.forEach((option, index) => {
          const button = doc.createElement('button');
          button.type = 'button'; button.className = 'egg-option';
          button.dataset.value = option.value; button.dataset.index = String(index);
          let html = '';
          if (option.picture && card.kind !== 'chinese') html += '<span class="pic" aria-hidden="true">' + esc(option.picture) + '</span>';
          html += '<span class="label">' + esc(option.label) + '</span>';
          button.innerHTML = html;
          button.setAttribute('aria-label', option.label);
          button.setAttribute('aria-keyshortcuts', card.kind === 'qa' && /^\d$/.test(option.value) ? option.value : String(index + 1));
          button.addEventListener('click', event => onChoice(index, button, event));
          wrap.append(button); view.optionButtons.push(button);
        });
        el.keys.append(wrap);
      }
    }
    function updateSlot() {
      const cur = current();
      if (!cur || !view.slot) return;
      const a = cur.attempt;
      view.slot.textContent = a.text || '0';
      if (view.slot.dataset.state !== 'right' && view.slot.dataset.state !== 'wrong') {
        view.slot.dataset.state = a.text ? 'filled' : 'empty';
      }
    }
    function updateMask() {
      const cur = current();
      if (!cur) return;
      const a = cur.attempt;
      view.maskSlots.forEach((slot, order) => {
        if (order < a.filled.length) {
          slot.textContent = a.filled[order];
          slot.dataset.filled = 'true';
          slot.removeAttribute('data-current');
        } else {
          slot.textContent = '?';
          slot.dataset.filled = 'false';
          if (order === a.filled.length && !a.explained && !a.solved) slot.setAttribute('data-current', 'true');
          else slot.removeAttribute('data-current');
        }
      });
    }
    function setKeysEnabled(enabled) {
      for (const button of [...view.padButtons, ...view.optionButtons]) button.disabled = !enabled;
    }

    /* ---------- 记录 ---------- */
    function reportFirst(skill, purpose, first) {
      const s = session;
      if (!s) return;
      const row = s.report.rows[skill] || (s.report.rows[skill] = {regular: [0, 0], support: [0, 0], challenge: [0, 0]});
      const cell = row[purpose] || row.regular;
      cell[1] += 1;
      if (first === 'independent') {
        cell[0] += 1;
        s.report.independent += 1;
      }
    }
    function recordFirst(first) {
      const cur = current();
      const s = session;
      const a = cur.attempt;
      if (a.first) return;
      a.first = first;
      const bonus = a.first === 'independent' && cur.card.star ? 1 : 0;
      if (bonus) s.report.starWins += 1;
      AdaptivePractice.record(profile, cur.skill, cur.task, {type: 'first', first, key: cur.card.key});
      reportFirst(cur.skill, cur.task.purpose, first);
      save();
    }
    function recordEnd(end) {
      const cur = current();
      const a = cur.attempt;
      if (a.end) return;
      a.end = end;
      AdaptivePractice.record(profile, cur.skill, cur.task, {type: 'end', end});
      save();
    }
    function finishSpellingOnce(clean) {
      const cur = current();
      const a = cur.attempt;
      if (cur.card.kind !== 'spelling' || a.spellingFinished) return;
      a.spellingFinished = true;
      const errorIndex = clean ? -1 : (a.spellingErrorAt >= 0 ? a.spellingErrorAt : -1);
      session.deck.finishSpelling(profile, cur.card, {hit: clean, errorIndex});
      save();
    }

    /* ---------- 提示与讲解 ---------- */
    function showHint() {
      const cur = current();
      const card = cur.card;
      el.hintPic.textContent = card.hint.picture || '';
      el.hintPic.hidden = !card.hint.picture;
      el.hintText.textContent = card.hint.text;
      el.hintBar.dataset.show = 'true';
      speakHint(card);
    }
    function showExplain() {
      const cur = current();
      const s = session;
      const card = cur.card, a = cur.attempt;
      if (a.explained) return;
      a.explained = true;
      updateDangerHint();
      a.locked = true;
      recordEnd('explained');
      if (card.kind === 'spelling') finishSpellingOnce(false);
      el.hintPic.hidden = true; el.hintPic.textContent = '';
      el.hintText.innerHTML = '<span class="egg-explain"><span class="sol">' + esc(card.solution) + '</span><span>' + esc(card.explain || '') + '</span></span>';
      el.hintBar.dataset.show = 'true';
      if (view.slot) { view.slot.textContent = card.answer; view.slot.dataset.state = 'right'; }
      for (const button of view.optionButtons) {
        button.disabled = true;
        if (button.dataset.value === String(card.answer)) button.dataset.state = 'right';
        else if (button.dataset.state === 'wrong') continue;
        else button.dataset.state = 'dim';
      }
      if (card.kind === 'spelling') view.maskSlots.forEach((slot, order) => { slot.textContent = card.answer[order]; slot.dataset.filled = 'true'; slot.removeAttribute('data-current'); });
      el.keys.textContent = '';
      const more = doc.createElement('div'); more.className = 'egg-more';
      const practice = doc.createElement('button');
      practice.type = 'button'; practice.className = 'egg-practice-btn'; practice.textContent = '练一题';
      practice.setAttribute('aria-label', '练一题：巩固这道题');
      practice.addEventListener('click', onPractice);
      more.append(practice);
      el.keys.append(more);
      view.practiceBtn = practice;
      updateVoiceButton();
      announce('讲解：' + card.solution);
      if (s && s.phase === 'playing') practice.focus({preventScroll: true});
    }
    function onPractice() {
      const cur = current();
      const s = session;
      if (!cur || !cur.attempt.explained || !s || s.phase !== 'playing') {
        if (s && s.phase === 'playing' && cur && cur.attempt.explained) startQuestion();
        return;
      }
      AdaptivePractice.enqueuePractice(profile, cur.skill, cur.task.level);
      save();
      startQuestion();
    }

    /* ---------- 作答 ---------- */
    function onDigit(digit, event) {
      const cur = current();
      if (!accepting() || cur.card.kind !== 'math') return;
      const a = cur.attempt;
      if (a.text.length >= 2) return;
      a.text += digit;
      updateSlot();
      // 输满答案位数立即判定，不再等待确认键；错答由 submit 走原有清空与提示流程。
      const target = String(cur.card.answer);
      if (a.text.length >= target.length) submit(String(Number(a.text)) === target, null, event);
    }
    function onBackspace() {
      const cur = current();
      if (!accepting()) return;
      const a = cur.attempt;
      if (cur.card.kind === 'math') {
        if (!a.text) return;
        a.text = a.text.slice(0, -1);
        updateSlot();
      } else if (cur.card.kind === 'spelling') {
        if (!a.filled.length) return;
        a.filled.pop();
        updateMask();
      }
    }
    function onConfirm(event) {
      const cur = current();
      if (!accepting() || cur.card.kind !== 'math') return;
      const a = cur.attempt;
      if (!a.text) { shake(view.slot); return; }
      submit(String(Number(a.text)) === String(cur.card.answer), null, event);
    }
    function onChoice(index, button, event) {
      const cur = current();
      if (!accepting()) return;
      const option = cur.card.options[index];
      if (!option || button.disabled) return;
      submit(option.value === cur.card.answer, {button, option}, event);
    }
    function onLetter(letter, button, event) {
      const cur = current();
      if (!accepting() || cur.card.kind !== 'spelling') return;
      const card = cur.card, a = cur.attempt;
      const order = a.filled.length;
      if (order >= card.holes.length) return;
      const at = inputTime(event);
      const correct = card.wordName[card.holes[order]];
      if (letter === correct) {
        const firstLetter = !a.started;
        a.started = true;
        a.filled.push(letter);
        if (a.filled.length === card.holes.length) {
          completeSpelling(at);
        } else {
          if (firstLetter) pump([{type:'answer', qid:card.qid, independent:false, at}]);
          if (accepting()) updateMask();
        }
        return;
      }
      a.started = true;
      pump([{type:'answer', qid:card.qid, independent:false, difficult:true, at}], () => {
        a.errors += 1;
        if (a.spellingErrorAt < 0) a.spellingErrorAt = card.holes[order];
        recordFirst('difficult');
      });
      if (!accepting()) return;
      shake(button);
      shake(view.maskSlots[order]);
      sound.play('error');
      a.helpCount += 1;
      if (a.helpCount >= 2) showExplain();
      else showHint();
    }
    function completeSpelling(at) {
      const cur = current();
      const card = cur.card, a = cur.attempt;
      const clean = a.spellingErrorAt < 0 && a.helpCount === 0;
      const independent = a.first === null && clean;
      pump([{type:'answer', qid:card.qid, independent, at}], () => {
        recordFirst(independent ? 'independent' : 'difficult');
        finishSpellingOnce(clean);
        recordEnd(a.first === 'independent' ? 'independent' : 'corrected');
      });
      if (!accepting()) return;
      a.solved = true; a.locked = true;
      view.maskSlots.forEach((slot, order) => { slot.textContent = card.answer[order]; slot.dataset.filled = 'true'; slot.removeAttribute('data-current'); });
      setKeysEnabled(false);
      if (a.first === 'independent') announce('拼写正确');
      else { sound.play('corrected'); announce('订正正确，' + card.explain); }
      scheduleNext();
    }
    function submit(correct, choice, event) {
      const cur = current();
      const s = session;
      const card = cur.card, a = cur.attempt;
      if (a.locked || a.solved) return;
      const independent = correct && a.first === null;
      pump([{type:'answer', qid:card.qid, independent, correct, difficult:!correct,
        star:Boolean(card.star) && independent, at:inputTime(event)}], () => {
        recordFirst(correct ? 'independent' : 'difficult');
        if (correct) recordEnd(independent ? 'independent' : 'corrected');
      });
      if (session !== s || s.phase !== 'playing') return;
      if (correct) {
        a.solved = true; a.locked = true;
        if (card.kind === 'math') {
          if (view.slot) { view.slot.textContent = a.text; view.slot.dataset.state = 'right'; }
        } else if (choice) {
          for (const button of view.optionButtons) {
            button.disabled = true;
            if (button === choice.button) button.dataset.state = 'right';
            else if (button.dataset.state !== 'wrong') button.dataset.state = 'dim';
          }
        }
        setKeysEnabled(false);
        if (a.first === 'independent') announce('答对了');
        else { sound.play('corrected'); announce('订正正确，' + card.explain); }
        scheduleNext();
        readExample(s, card);
        return;
      }
      // 错答
      a.errors += 1;
      sound.play('error');
      if (card.kind === 'math') {
        // 口算错答后清空错误输入，只抖动空框提示重新输入。
        a.text = '';
        if (view.slot) { view.slot.textContent = '0'; view.slot.dataset.state = 'empty'; shake(view.slot); }
      } else if (choice) {
        const many = card.options.length > 2;
        shake(choice.button);
        if (many) {
          choice.button.dataset.state = 'wrong';
          choice.button.disabled = true;
        }
        // 二选一不直接划去错误选项，只抖动提示。
      }
      a.helpCount += 1;
      if (a.helpCount >= 2) showExplain();
      else showHint();
    }
    function scheduleNext() {
      if (!session) return;
      updateDangerHint();
      const review = el.hintBar.dataset.show === 'true' && session.battle.dangerMs === null;
      session.nextAt = session.battle.elapsedMs + (review ? 1400 : 520);
    }

    /* ---------- 提示按钮 ---------- */
    function onHint(event) {
      const cur = current();
      const s = session;
      if (!s || s.phase !== 'playing' || !cur || cur.attempt.explained || cur.attempt.solved) return;
      const card = cur.card, a = cur.attempt;
      if (card.kind === 'spelling' && !a.started) a.started = true;
      pump([{type:'hint', qid:card.qid, at:inputTime(event)}], () => recordFirst('difficult'));
      if (!accepting()) return;
      a.helpCount += 1;
      if (a.helpCount >= 2) showExplain();
      else showHint();
    }

    /* ---------- HUD 与帧渲染 ---------- */
    function updateDangerHint() {
      const answer = session.current?.attempt;
      let cue = '答对抢回来！';
      if (answer?.explained) cue = '点「练一题」';
      else if (answer?.first === 'difficult') cue = answer.solved ? '下一题抢回！' : '先改对，再抢蛋';
      if (el.dangerHint.textContent !== cue) el.dangerHint.textContent = cue;
    }
    function renderHud(view2, transition) {
      const s = session;
      if (!s) return;
      const remaining = view2.remainingMs;
      const label = fmtTime(remaining);
      if (el.timer.textContent !== label) el.timer.textContent = label;
      el.timer.dataset.low = remaining <= 30000 && view2.phase === 'playing' ? 'true' : 'false';
      el.stage.dataset.slow = view2.slowActive ? 'true' : 'false';
      el.stage.dataset.reading = view2.reading ? 'true' : 'false';
      el.stage.dataset.phase = view2.phase;
      const hp = transition?.hp ?? Math.max(0, Math.min(view2.hpMax, view2.hp));
      el.enemyHp.style.opacity = String(transition?.opacity ?? 1);
      hpCells.forEach((cell, index) => {
        if (index >= hp) cell.dataset.empty = 'true'; else cell.removeAttribute('data-empty');
      });
      el.enemyHp.setAttribute('aria-valuemax', String(view2.hpMax));
      el.enemyHp.setAttribute('aria-valuenow', String(hp));
      const a = scene.anchors();
      const stageRect = el.stage.getBoundingClientRect();
      const clampX = (x, half) => Math.max(half + 10, Math.min(a.W - half - 10, x));
      const relRect = node => {
        if (!node || node.hidden) return null;
        const r = node.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return null;
        return {left: r.left - stageRect.left, right: r.right - stageRect.left, top: r.top - stageRect.top, bottom: r.bottom - stageRect.top};
      };
      // 体力条跟随头顶；与顶栏、连击或抢蛋环冲突时移入预留槽。
      const barW = el.enemyHp.offsetWidth || 150;
      const barH = el.enemyHp.offsetHeight || 22;
      let hpX = clampX(a.enemyHead.x, barW / 2);
      let hpY = Math.max(8, a.enemyHead.y - barH - 12);
      const reserved = [el.timer, el.pause, el.combo, a.compact ? null : el.sign].map(relRect).filter(Boolean);
      let pinned = Boolean(a.portrait) || view2.dangerMs !== null;
      if (!pinned) {
        const cand = {left: hpX - barW / 2, right: hpX + barW / 2, top: hpY, bottom: hpY + barH};
        if (hpY < 8 || reserved.some(o => cand.left < o.right + 8 && cand.right > o.left - 8 && cand.top < o.bottom + 6 && cand.bottom > o.top - 6)) pinned = true;
      }
      if (pinned) {
        hpX = clampX(a.W - barW / 2 - 10, barW / 2);
        hpY = Math.max(66, ...reserved.map(o => o.bottom + 7));
      }
      el.enemyHp.style.setProperty('--hp-x', hpX.toFixed(1) + 'px');
      el.enemyHp.style.setProperty('--hp-y', hpY.toFixed(1) + 'px');
      el.enemyHp.dataset.pinned = pinned ? 'true' : 'false';
      el.enemyHp.dataset.urgent = hp <= 2 ? 'true' : 'false';
      // 四格盾能量贴近巢下且不压住角色脚掌；竖向空间不足时上移。
      const chargeW = el.charge.offsetWidth || 88;
      const chargeH = el.charge.offsetHeight || 26;
      const chargeX = clampX(a.nest.x, chargeW / 2);
      let chargeY = Math.min(a.H - chargeH - 8, a.nest.y + 10);
      if (chargeY < 44) chargeY = 44;
      el.charge.style.setProperty('--charge-x', chargeX.toFixed(1) + 'px');
      el.charge.style.setProperty('--charge-y', chargeY.toFixed(1) + 'px');
      chargeCells.forEach((cell, index) => {
        if (index < view2.charge) cell.dataset.on = 'true'; else cell.removeAttribute('data-on');
      });
      el.charge.dataset.holding = view2.shield ? 'true' : 'false';
      el.charge.setAttribute('aria-valuenow', String(view2.charge));
      // 盾牌徽章放在能量条左侧，空间不足时放到条上方。
      const markW = el.shieldMark.offsetWidth || 32;
      const markH = el.shieldMark.offsetHeight || 36;
      let markX = chargeX - chargeW / 2 - markW + 4;
      let markY = chargeY + (chargeH - markH) / 2;
      if (markX < 4) { markX = chargeX - markW / 2; markY = chargeY - markH - 2; }
      el.shieldMark.style.setProperty('--shield-x', markX.toFixed(1) + 'px');
      el.shieldMark.style.setProperty('--shield-y', markY.toFixed(1) + 'px');
      el.shieldMark.hidden = !view2.shield;
      if (view2.dangerMs !== null && view2.phase === 'playing') {
        updateDangerHint();
        s.fx.lastDangerMs = view2.dangerMs;
        el.danger.hidden = false;
        const ringW = el.danger.offsetWidth;
        const dx = clampX(a.egg.x + a.enemySize * (view2.dangerMs>3000 ? .88 : .55)
          + (a.compact ? 16 : 0), Math.max(54,ringW/2));
        const dy = Math.min(a.H-36,Math.max(ringW+56, a.egg.y-a.enemySize*.13));
        el.danger.style.setProperty('--egg-nest-x', dx.toFixed(1) + 'px');
        el.danger.style.setProperty('--egg-nest-y', dy.toFixed(1) + 'px');
        const pulse = view2.dangerMs<=3000 && !reducedMotion.matches ?
          Math.max(0,1-((3000-view2.dangerMs)%1000)/280) : 0;
        el.dangerNum.style.transform = 'scale('+(1+.24*pulse)+')';
        const ratio = Math.max(0, Math.min(1, view2.dangerMs / EggGuardBattle.DEFAULTS.dangerMs));
        el.dangerRing.style.strokeDashoffset = (RING_LEN * (1 - ratio)).toFixed(1);
        const secs = String(Math.max(0, Math.ceil(view2.dangerMs / 1000)));
        if (el.dangerNum.textContent !== secs) {
          el.dangerNum.textContent = secs;
          if (+secs > 0 && +secs <= 3) sound.play('tick');
        }
      } else {
        el.danger.hidden = true;
      }
      if (view2.combo >= 2) {
        el.combo.hidden = false;
        const text = view2.combo + ' 连击';
        if (el.comboText.textContent !== text) el.comboText.textContent = text;
        el.combo.dataset.step = view2.combo >= 3 ? '3' : view2.combo === 2 ? '2' : '1';
      } else {
        el.combo.hidden = true;
      }
    }
    function renderFrame() {
      const s = session;
      if (!s) return;
      const view2 = EggGuardBattle.view(s.battle);
      updateDiagram(view2.elapsedMs);
      const transition = scene.update(view2, view2.elapsedMs, s.fx);
      if (s.fx.damage) {
        popDamage(s.fx.damage);
        s.fx.damage = 0;
      }
      // 以场景的实际探头帧为准，跳帧和减少动态效果时在新龙现身时补播一次。
      if (s.phase === 'playing' && s.fx.swap && !s.fx.peekPlayed && (!transition || transition.peeking)) {
        s.fx.peekPlayed = true;
        sound.play('spawn');
      }
      if (s.fx.swap && !transition) {
        s.fx.swap = false;
        s.fx.hitAt = null;
        toast('第 ' + view2.wave + ' 波来了！', 2600);
      }
      renderHud(view2, transition);
    }

    /* ---------- 开始、暂停、中止、终局 ---------- */
    function resetHud() {
      el.timer.textContent = fmtTime(DURATION); el.timer.dataset.low = 'false';
      hpCells.forEach(cell => cell.removeAttribute('data-empty'));
      chargeCells.forEach(cell => cell.removeAttribute('data-on'));
      el.enemyHp.dataset.pinned = 'false'; el.enemyHp.dataset.urgent = 'false';
      el.shieldMark.hidden = true; el.danger.hidden = true; el.combo.hidden = true;
    }
    function startRun() {
      sound.start(true);
      sound.play('spawn');
      win.clearTimeout(toastTimer); win.clearTimeout(damageTimer);
      stopLoop();
      for (const node of [el.ready, el.paused, el.result, el.record]) node.hidden = true;
      session = makeSession(profile.settings.mode);
      AdaptivePractice.beginRun(profile);
      save();
      resetHud();
      el.dock.hidden = false; el.enemyHp.hidden = false; el.charge.hidden = false;
      el.pause.disabled = false;
      scene.reset();
      startQuestion();
      ensureLoop();
    }
    function toReady(focusStart) {
      sound.stop();
      stopLoop();
      if (session) {
        session.readToken += 1; session.read = null;
        try { speaker.stop(); } catch {}
        session = null;
      }
      clearTransient();
      win.clearTimeout(shakeTimer);
      for (const node of [el.paused, el.result, el.record]) node.hidden = true;
      el.ready.hidden = false; el.dock.hidden = true;
      el.enemyHp.hidden = true; el.charge.hidden = true; el.danger.hidden = true;
      resetHud();
      el.pause.disabled = true;
      scene.reset();
      syncSettingsUI();
      showSaveNote();
      if (focusStart) el.startBtn.focus({preventScroll: true});
    }
    function pauseGame() {
      const s = session;
      if (!s || s.phase !== 'playing') return;
      pump();
      if (session !== s || s.phase !== 'playing') return;
      const now = performance.now();
      s.phase = 'paused';
      sound.stop();
      s.clock.pauseGameMs = Math.max(s.battle.elapsedMs, gameNow(now));
      s.clock.pausedAt = now;
      stopLoop();
      if (s.read && s.read.kind === 'first' && !s.read.finished) { s.read.finished = true; s.readInterrupted = true; }
      s.readToken += 1; s.read = null;
      try { speaker.stop(); } catch {}
      clearTransient();
      win.clearTimeout(shakeTimer);
      el.paused.hidden = false; el.pause.disabled = true;
      renderFrame();
      el.resumeBtn.focus({preventScroll: true});
    }
    function resumeGame() {
      const s = session;
      if (!s || s.phase !== 'paused') return;
      const now = performance.now();
      s.clock.origin += now - (s.clock.pausedAt ?? now);
      s.clock.pausedAt = null;
      sound.start();
      s.phase = 'playing';
      el.paused.hidden = true; el.pause.disabled = false;
      if (s.readInterrupted) {
        s.readInterrupted = false;
        pump([{type: 'readEnd'}]);
        if (session === s && s.phase === 'playing') offerSlow();
      }
      if (session === s && s.phase === 'playing') {
        renderFrame();
        ensureLoop();
      }
    }
    function abortRun() {
      const s = session;
      if (!s || s.phase !== 'paused') return;
      closeQuestion(s);
      toReady(true);
    }
    function closeQuestion(s) {
      const cur = s.current;
      if (!cur || cur.task.end) return;
      const a = cur.attempt;
      if (!cur.task.first) AdaptivePractice.release(profile, cur.skill, cur.task);
      else {
        if (a.spellingErrorAt >= 0) finishSpellingOnce(false);
        recordEnd('unfinished');
        return;
      }
      save();
    }
    const reducedMotion = win.matchMedia('(prefers-reduced-motion: reduce)');
    function finishGame(kind, s) {
      if (!s || s.phase !== 'playing') return;
      closeQuestion(s);
      const wonDuringSwap = kind === 'won' && s.fx.swap;
      s.phase = kind;
      sound.stop(!doc.hidden);
      if (!doc.hidden) sound.play(kind);
      s.nextAt = null;
      s.readToken += 1; s.read = null;
      try { speaker.stop(); } catch {}
      stopLoop();
      clearTransient();
      win.clearTimeout(shakeTimer);
      const view2 = EggGuardBattle.view(s.battle);
      renderHud(view2, null);
      const finalFx = {wonDuringSwap, hitAt:null, shieldAt:null, escape:0};
      scene.update(view2, view2.elapsedMs, finalFx);
      if (wonDuringSwap) el.enemyHp.hidden = true;
      el.pause.disabled = true;
      if (kind === 'lost') {
        el.enemyHp.hidden = true;
        el.dock.inert = true;
        const start = performance.now();
        // Battle and inputs have ended. Only the run off screen is still live.
        const flee = () => {
          if (session !== s) return;
          stopLoop();
          finalFx.escape = reducedMotion.matches || doc.hidden ? 1 : Math.min(1,(performance.now()-start)/850);
          scene.update(view2, view2.elapsedMs, finalFx);
          if (finalFx.escape < 1) {
            raf = win.requestAnimationFrame(flee);
            tick = win.setTimeout(flee, 50);
          } else showResult(kind,s);
        };
        flee();
        return;
      }
      showResult(kind,s);
    }
    function showResult(kind,s) {
      el.dock.inert = false;
      el.resultArt.dataset.won = kind === 'won' ? 'true' : 'false';
      el.resultTitle.textContent = kind === 'won' ? '蛋守住啦！' : '蛋被抱走了！';
      const seconds = Math.floor(s.battle.elapsedMs / 1000);
      el.statTime.textContent = fmtTime(seconds*1000);
      el.statDone.textContent = String(s.report.independent);
      el.statWave.textContent = String(s.report.waveDowns);
      el.statStar.textContent = String(s.report.starWins);
      el.record.hidden = true;
      el.result.hidden = false;
      el.againBtn.focus({preventScroll: true});
      announce(kind === 'won' ? '蛋守住啦！' : '蛋被抱走了');
    }

    /* ---------- 记录表 ---------- */
    function skillLabel(skill) {
      const qaNames = {obj: '认物', yn: '是非', num: '数量', col: '颜色', animal: '动物', use: '用途', weather: '天气与心情', pos: '位置', prep: '介词', noun: '名词单复数', form: '特殊复数与主谓搭配', same: '单复数同形'};
      if (skill === 'math.add') return '口算 · 加法';
      if (skill === 'math.sub') return '口算 · 减法';
      if (skill === 'en.meaning') return '英语 · 词义';
      if (skill === 'en.spelling') return '英语 · 拼写';
      if (skill === 'zh.all') return '语文 · 全主题';
      if (skill.startsWith('zh.')) return '语文 · ' + skill.slice(3);
      if (skill.startsWith('en.qa.')) return '英语 · 问答（' + (qaNames[skill.slice(6)] || skill.slice(6)) + '）';
      return skill;
    }
    const cellText = cell => cell[1] ? cell[0] + ' / ' + cell[1] : '无样本';
    function buildRecord() {
      el.recordRows.textContent = '';
      const rows = session ? session.report.rows : {};
      const names = Object.keys(rows);
      if (!names.length) {
        const tr = doc.createElement('tr');
        const td = doc.createElement('td'); td.colSpan = 4; td.textContent = '本局还没有判定记录';
        tr.append(td); el.recordRows.append(tr);
        return;
      }
      for (const skill of names) {
        const row = rows[skill];
        const tr = doc.createElement('tr');
        for (const [text, tag] of [[skillLabel(skill), 'th'], [cellText(row.regular), 'td'], [cellText(row.support), 'td'], [cellText(row.challenge), 'td']]) {
          const cell = doc.createElement(tag);
          if (tag === 'th') cell.scope = 'row';
          cell.textContent = text;
          tr.append(cell);
        }
        el.recordRows.append(tr);
      }
    }

    /* ---------- 准备页 ---------- */
    {
      const all = doc.createElement('option');
      all.value = ''; all.textContent = '全主题';
      el.topic.append(all);
    }
    for (const name of Object.keys(Bank.chineseTopics)) {
      const option = doc.createElement('option');
      option.value = name; option.textContent = name;
      el.topic.append(option);
    }
    function syncSettingsUI() {
      const settings = profile.settings;
      for (const button of el.modes.querySelectorAll('.egg-mode')) {
        button.setAttribute('aria-pressed', String(button.dataset.mode === settings.mode));
      }
      for (const chip of el.englishOptions.querySelectorAll('.egg-chip')) {
        chip.setAttribute('aria-pressed', String(chip.dataset.focus === settings.englishFocus));
      }
      el.englishOptions.hidden = settings.mode !== 'english';
      el.chineseOptions.hidden = settings.mode !== 'chinese';
      el.topic.value = settings.topic || '';
    }
    el.modes.addEventListener('click', event => {
      const button = event.target.closest('.egg-mode');
      if (!button) return;
      profile.settings.mode = button.dataset.mode;
      syncSettingsUI();
      save();
    });
    el.englishOptions.addEventListener('click', event => {
      const chip = event.target.closest('.egg-chip');
      if (!chip) return;
      profile.settings.englishFocus = chip.dataset.focus;
      syncSettingsUI();
      save();
    });
    el.topic.addEventListener('change', () => {
      profile.settings.topic = el.topic.value;
      save();
    });
    el.startBtn.addEventListener('click', startRun);
    el.pause.addEventListener('click', pauseGame);
    el.resumeBtn.addEventListener('click', resumeGame);
    el.abortBtn.addEventListener('click', abortRun);
    el.voice.addEventListener('click', onVoice);
    el.hintBtn.addEventListener('click', onHint);
    el.againBtn.addEventListener('click', startRun);
    el.changeBtn.addEventListener('click', () => toReady(true));
    el.recordBtn.addEventListener('click', () => {
      buildRecord();
      el.result.hidden = true; el.record.hidden = false;
      el.recordBack.focus({preventScroll: true});
    });
    el.recordBack.addEventListener('click', () => {
      el.record.hidden = true; el.result.hidden = false;
      el.recordBtn.focus({preventScroll: true});
    });

    /* ---------- 切页、可见性与键盘 ---------- */
    function onHide() {
      if (session && session.phase === 'playing') pauseGame();
      else { try { speaker.stop(); } catch {} }
      sound.stop();
      if (session) { session.readToken += 1; session.read = null; }
    }
    function onShow() {
      scene.resize();
      if (session && session.phase === 'playing') { renderFrame(); ensureLoop(); }
    }
    function onVisibility() {
      if (doc.hidden) onHide();
    }
    root.host.addEventListener('study-cell-hide', onHide);
    root.host.addEventListener('study-cell-open', onShow);
    doc.addEventListener('visibilitychange', onVisibility);

    function onKeyDown(event) {
      const s = session;
      if (!s) return;
      if (event.key === 'Escape' && !event.repeat) {
        if (s.phase === 'playing') { event.preventDefault(); pauseGame(); }
        else if (s.phase === 'paused') { event.preventDefault(); resumeGame(); }
        return;
      }
      if (s.phase !== 'playing') return;
      const cur = s.current;
      if (!cur) return;
      const card = cur.card, a = cur.attempt;
      const key = event.key;
      if (a.explained && (key === 'Enter' || key === ' ')) {
        if (event.repeat) return;
        event.preventDefault();
        onPractice();
        return;
      }
      if (a.solved || a.locked || a.explained) return;
      if (cur.card.kind === 'math') {
        if (/^[0-9]$/.test(key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
          if (event.repeat) { event.preventDefault(); return; }
          event.preventDefault(); onDigit(key, event);
        } else if (key === 'Backspace' || key === 'Delete') {
          event.preventDefault(); onBackspace();
        } else if (key === 'Enter') {
          if (event.repeat) return;
          event.preventDefault(); onConfirm(event);
        }
        return;
      }
      if (cur.card.kind === 'spelling') {
        if (/^[a-zA-Z]$/.test(key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
          if (event.repeat) { event.preventDefault(); return; }
          const letter = key.toLowerCase();
          const button = view.padButtons.find(item => item.dataset.letter === letter);
          if (button) { event.preventDefault(); onLetter(letter, button, event); }
        } else if (key === 'Backspace' || key === 'Delete') {
          event.preventDefault(); onBackspace();
        }
        return;
      }
      if (/^[1-9]$/.test(key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const index = view.optionButtons.findIndex(button => button.getAttribute('aria-keyshortcuts') === key);
        if (index >= 0) {
          event.preventDefault();
          if (!event.repeat) onChoice(index, view.optionButtons[index], event);
        }
      }
    }

    // 初始化：准备页、设置和存档提示。
    syncSettingsUI();
    showSaveNote();
    el.pause.disabled = true;
    el.hintBtn.disabled = false;

    return {onKeyDown};
  }
};
