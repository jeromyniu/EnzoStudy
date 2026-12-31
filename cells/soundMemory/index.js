cells.soundMemory = {
  styles: ['shared/study-dialog.css', 'cells/soundMemory/style.css'],
  template: cellTemplates.soundMemory,
  mount(root, window) {
    const baseAnswerSeconds = 5;
    const modes = {
      easy: { timed: false, partial: false },
      medium: { timed: true, partial: false },
      hard: { timed: true, partial: true }
    };
    const recordKey = 'enzostudy.soundMemory.best.';
    const bestScores = Object.fromEntries(Object.keys(modes).map(key => [key, readBestScore(key)]));
    const startingLength = 3;
    const board = root.querySelector('.sound-game');
    const station = root.getElementById('station');
    const desk = root.getElementById('ticket-desk');
    const speed = root.getElementById('speed');
    const hint = root.getElementById('hint');
    const comparison = root.getElementById('comparison');
    const review = root.getElementById('review');
    const resume = root.getElementById('resume');
    const digits = Array.from('123456789');
    const ids = digits.map((_, index) => index);

    const settings = root.getElementById('settings');
    const scoreboard = root.getElementById('scoreboard');
    const recordLabels = [...settings.querySelectorAll('[data-record]')];
    const countdownLabel = root.getElementById('countdown');
    const countdown = mountCountdown(root, countdownLabel, {onExpire: () => submitAnswer(true)});
    const padGroup = root.getElementById('pads');
    const audioError = root.getElementById('audio-error');
    const slots = root.getElementById('slots');
    const start = root.getElementById('start');
    const replay = root.getElementById('replay');
    const preview = root.getElementById('preview');
    const reveal = root.getElementById('reveal');

    const music = createTrainMusic(window, root, root.getElementById('trainMusic'));
    const speaker = createSpeechPlayer(window, {engine:playSpeechClip, onState(state) {
      if (phase === 'ready' && ['done', 'error', 'unsupported'].includes(state)) session.release();
      if (state === 'done' && sequenceDone) {
        if (audio?.state !== 'running' || root.ownerDocument.hidden) return pauseGame();
        const done = sequenceDone;
        clearPlayback();
        done();
      }
      if (state === 'error' || state === 'unsupported') {
        if (sequenceDone) return pauseGame();
        audioError.hidden = false;
        audioError.textContent = '声音没能播放，请再点一次。';
      }
    }});
    let sequenceDone;
    let highlightTimer;
    let paused = false;
    let remaining = 0;
    let timedOutRound = false;
    let audio;
    let pageRevision = 0;
    const session = createGameAudioSession(window, root, () => audio);
    let timer;
    let digitBuffers;
    let decoding;
    let readyUntil = 0;
    let phase = 'ready';
    let difficulty = 'easy';
    let score = 0;
    let newRecord = false;
    let questionLength = startingLength;
    let streak = 0;
    let question = [];
    let given = [];
    let answer = [];
    let selected = -1;
    let playing = -1;
    let replayUsed = false;

    const get = id => root.getElementById(id);
    const train = get('train');
    const engine = train.querySelector('.engine');
    const overview = get('overview');
    const coach = get('coach');
    const fleet = get('fleet');
    const map = get('map');
    const seek = get('seek');
    const cars = [];
    const paints = ['diagram-accent', 'brand-mark', 'info', 'highlight', 'diagram-secondary'];
    const paint = number => 'var(--' + paints[(number - 1) % paints.length] + ')';
    let flight;
    let drawn = '';
    let selectedCar;
    const dialog = mountStudyDialog(root, {
      title:'我的整列火车', content:fleet,
      onClose() {
        if (!root.host.hidden && phase === 'answer' && !paused && modes[difficulty].timed) {
          if (remaining <= 0) submitAnswer(true);
          else countdown.start(remaining);
        }
      }
    });
    fleet.hidden = false;

    // 第一排从左到右，第二排从右到左，折返点连接相邻两排。
    function place(element, index, columns) {
      const row = Math.floor(index / columns);
      const column = index % columns;
      element.style.gridArea = (row + 1) + ' / ' + (row % 2 ? columns - column : column + 1);
      if (row && !column) element.classList.add(row % 2 ? 'bend-right' : 'bend-left');
    }

    function car(number, tag = 'span') {
      const el = root.ownerDocument.createElement(tag);
      el.className = 'car';
      el.style.setProperty('--paint', paint(number));
      el.dataset.number = number;
      if (number % 5 === 0) el.classList.add('star');
      if (number === score) el.classList.add('latest');
      return el;
    }

    function drawTrain(finished) {
      const joining = phase === 'correct' && !paused;
      const key = score + '/' + finished + '/' + joining;
      if (key === drawn) return;
      drawn = key;
      train.replaceChildren();
      const first = Math.max(1, score - 7);
      if (first === 1) train.append(engine);
      else {
        const earlier = root.ownerDocument.createElement('b');
        earlier.textContent = '◀ ' + (first - 1);
        train.append(earlier);
      }
      for (let n = first; n <= score; n++) {
        const el = car(n);
        place(el, n - first + 1, 5);
        train.append(el);
      }
      if (!finished && !joining) {
        const target = car(score + 1);
        target.className = 'coupling';
        place(target, score - first + 2, 5);
        train.append(target);
      }
      get('total').textContent = '已拼 ' + score + ' 节';
      const mini = get('mini');
      mini.replaceChildren();
      if (!score) return;
      // 超长列车按组缩略，完整逐节记录仍可在全车地图中查询。
      const count = Math.min(score, 120);
      const columns = Math.max(12, Math.ceil(count / 4));
      mini.style.gridTemplateColumns = 'repeat(' + columns + ',1fr)';
      for (let i = 0; i < count; i++) {
        const end = Math.ceil(score * (i + 1) / count);
        const tile = car(end);
        // 组合色保留组内的两种车漆，避免按周期抽样得到单色缩略图。
        const start = Math.ceil(score * i / count) + 1;
        if (end > start) {
          tile.style.background = 'linear-gradient(90deg,' + paint(start) + ' 50%,' + paint(start + 1) + ' 50%)';
        }
        place(tile, i, columns);
        mini.append(tile);
      }
    }

    function inspect(number) {
      selectedCar?.classList.remove('chosen');
      selectedCar = map.children[number];
      selectedCar.classList.add('chosen');
      seek.value = number;
      get('detail').textContent = '第 ' + number + ' 节 / 共 ' + score + ' 节';
      get('prev').disabled = number === 1;
      get('next').disabled = number === score;
      const history = get('history-digits');
      history.textContent = cars[number - 1].split('').join(' ');
      history.style.setProperty('--paint', paint(number));
      history.scrollTop = 0;
    }

    overview.addEventListener('click', () => {
      if (!score || overview.disabled || dialog.open) return;
      if (countdown.active) {
        remaining -= countdown.elapsed;
        countdown.stop();
      }
      map.replaceChildren(engine.cloneNode(true));
      const aspect = Math.min(2, window.innerWidth / window.innerHeight);
      const cols = Math.max(5, Math.ceil(Math.sqrt(score * aspect)));
      map.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)';
      map.style.gridTemplateRows = 'repeat(' + Math.ceil((score + 1) / cols) + ',1fr)';
      map.style.setProperty('--rows', Math.ceil((score + 1) / cols));
      map.classList.toggle('dense', score > 60);
      for (let n = 1; n <= score; n++) {
        const el = car(n, 'button');
        el.type = 'button';
        el.setAttribute('aria-label', '第 ' + n + ' 节');
        if (score <= 60) {
          const plate = root.ownerDocument.createElement('span');
          if (n % 5 === 0 || n === 1 || n === score) plate.textContent = n;
          el.append(plate);
        }
        place(el, n, cols);
        map.append(el);
      }
      seek.max = score;
      seek.disabled = score === 1;
      inspect(score);
      dialog.show(overview);
    });
    map.addEventListener('click', event => {
      if (event.target.dataset.number) inspect(Number(event.target.dataset.number));
    });
    seek.addEventListener('input', () => inspect(seek.valueAsNumber));
    get('prev').onclick = () => inspect(seek.valueAsNumber - 1);
    get('next').onclick = () => inspect(seek.valueAsNumber + 1);
    get('back').onclick = dialog.close;

    // 只滚动车窗或对照栏，不带动外层页卡和键盘。
    function follow(container, item) {
      if (!item) return;
      const box = container.getBoundingClientRect();
      const rect = item.getBoundingClientRect();
      const inset = container === comparison ? comparison.firstChild.offsetWidth + 8 : 4;
      if (rect.left < box.left + inset || rect.right > box.right - 4) {
        const center = container === comparison ? (box.width + inset) / 2 : box.width / 2;
        container.scrollLeft += rect.left - box.left + rect.width / 2 - center;
      }
    }

    function pointTo(index) {
      get('position').textContent = question.length ? (index >= 0 ? index + 1 : '–') + ' / ' + question.length : '';
      follow(slots, slots.children[index]);
      if (phase === 'review') follow(comparison, comparison.children[index + 1]);
    }

    const earlierWindows = get('earlier');
    const laterWindows = get('later');
    function updateWindowNav() {
      const end = slots.scrollWidth - slots.clientWidth;
      earlierWindows.hidden = laterWindows.hidden = slots.childElementCount <= 5;
      earlierWindows.disabled = slots.scrollLeft <= 1;
      laterWindows.disabled = slots.scrollLeft >= end - 1;
    }
    function browseWindows(direction) {
      const step = slots.children[1].getBoundingClientRect().left - slots.children[0].getBoundingClientRect().left;
      const page = Math.max(1, Math.round(slots.clientWidth / step) - 1);
      slots.scrollLeft = (Math.round(slots.scrollLeft / step) + direction * page) * step;
      updateWindowNav();
    }
    earlierWindows.onclick = () => browseWindows(-1);
    laterWindows.onclick = () => browseWindows(1);
    slots.addEventListener('scroll', updateWindowNav);
    new window.ResizeObserver(() => {
      updateWindowNav();
      if (!root.host.hidden && phase !== 'correct') {
        const wrong = answer.findIndex((value, i) => value !== question[i]);
        pointTo(playing >= 0 ? playing : selected >= 0 ? selected : wrong);
      }
    }).observe(slots);

    function readBestScore(key) {
      try {
        const value = Number(window.localStorage.getItem(recordKey + key));
        return Number.isSafeInteger(value) && value > 0 ? value : 0;
      } catch {
        return 0;
      }
    }

    function settleGame() {
      music.stop(true);
      countdown.stop();
      session.release();
      const best = Math.max(bestScores[difficulty], readBestScore(difficulty));
      newRecord = score > best;
      bestScores[difficulty] = Math.max(score, best);
      if (newRecord) {
        try {
          window.localStorage.setItem(recordKey + difficulty, String(score));
        } catch {
          // Keep the record in memory when browser storage is unavailable.
        }
      }
      phase = 'finished';
      selected = -1;
      showComparison();
      render();
    }

    function playDigit(id, time) {
      speaker.play({text:digits[id], lang:'zh-CN', clip:{context:audio, buffer:digitBuffers[id], time}});
    }

    async function unlockAudio() {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      session.activate();
      if (!audio || audio.state === 'closed') {
        decoding?.cancel();
        readyUntil = 0;
        digitBuffers = undefined;
        const created = audio = new AudioContext();
        created.onstatechange = () => {
          if (audio === created && created.state !== 'running') pauseGame();
        };
      }
      const context = audio;
      if (context.state !== 'running') {
        // Call resume during the click; an interrupted context may never settle.
        const resume = context.resume();
        let deadline;
        try {
          await Promise.race([
            resume,
            new Promise(resolve => { deadline = window.setTimeout(resolve, 1500); })
          ]);
        } finally {
          window.clearTimeout(deadline);
        }
      }
      if (audio !== context || root.host.hidden) return false;
      if (context.state !== 'running') {
        decoding?.cancel();
        digitBuffers = undefined;
        audio = undefined;
        context.close().catch(() => {});
        throw new Error('Audio context is not running');
      }
      return context;
    }

    // 首次试听和开局可能来自同一轮连点。每个音频上下文只解码一批录音。
    function decodeDigits(context) {
      if (decoding?.context === context) return decoding.promise;
      const job = {context};
      const timeout = new Promise((_, reject) => {
        job.cancel = () => reject(new Error('Digit decoding interrupted'));
        job.timer = window.setTimeout(job.cancel, 5000);
      });
      decoding = job;
      const buffers = Promise.all(digits.map(digit => VoiceAssets.decodeDigit(context, digit)));
      job.promise = Promise.race([buffers, timeout]).finally(() => {
        window.clearTimeout(job.timer);
        if (decoding === job) decoding = undefined;
      });
      return job.promise;
    }

    async function prepareSound(withMusic = false) {
      const pending = unlockAudio();
      if (withMusic) music.start(audio);
      const context = await pending;
      if (!context || audio !== context || root.host.hidden) return false;
      if (!digitBuffers) {
        const buffers = await decodeDigits(context);
        if (context !== audio || root.host.hidden) return false;
        digitBuffers = buffers;
      }
      return true;
    }

    function render() {
      music.setAudible(!paused && (phase === 'answer' || phase === 'correct'));
      const ready = phase === 'ready';
      const finished = phase === 'finished' || phase === 'review';
      const mode = modes[difficulty];
      const filling = phase === 'answer' && !paused;
      const full = answer.length > 0 && !answer.includes(undefined);
      const inRound = question.length > 0 && !finished;
      const showDigits = phase === 'answer' || phase === 'preview' || phase === 'correct';
      board.dataset.phase = paused ? 'paused' : phase;
      overview.hidden = ready;
      overview.disabled = !score || !['answer','finished'].includes(phase) || paused;
      get('workshop').hidden = ready || finished;
      board.querySelector('.car-label').hidden = ready || finished;
      drawTrain(finished);
      const number = phase === 'correct' ? score : score + 1;
      get('serial').textContent = '第 ' + number + ' 节';
      coach.style.setProperty('--paint', paint(number));
      station.hidden = !ready;
      desk.hidden = finished;
      const prompts = {
        ready:'点车票，听数字', starting:'准备出发…', listen:'听报站，记顺序', replay:'再听一次',
        answer:full && selected < 0 ? '点车窗改一改' : '把数字填进车窗', preview:'听听我排的',
        correct:'✓ 接上啦！', finished:timedOutRound ? '时间到，对一对' : '到站啦，对一对', review:'听正确顺序'
      };
      const message = paused ? '列车暂停' : prompts[phase];
      if (hint.textContent !== message) hint.textContent = message;
      resume.hidden = !paused;
      speed.disabled = mode.timed;
      comparison.hidden = !finished;
      review.hidden = !finished || paused;
      review.disabled = phase !== 'finished';
      comparison.querySelectorAll('[data-position]').forEach(el => {
        el.classList.toggle('playing', Number(el.dataset.position) === playing);
      });
      if (ready || finished) {
        for (const label of recordLabels) {
          const key = label.dataset.record;
          bestScores[key] = Math.max(bestScores[key], readBestScore(key));
          const text = '最高 ' + bestScores[key] + ' 分';
          if (label.textContent !== text) label.textContent = text;
        }
      }
      const bestText = '最高 ' + bestScores[difficulty] + ' 分';
      const scoreText = (finished ? '本局得分 ' : '本局 ') + score + ' 分 · ' + bestText +
        (newRecord ? ' · 新纪录！' : '');
      scoreboard.hidden = ready;
      if (scoreboard.textContent !== scoreText) scoreboard.textContent = scoreText;


      settings.hidden = !(ready || finished);
      settings.inert = phase === 'review';
      start.hidden = !(ready || finished) || paused;
      start.disabled = phase === 'review';
      start.textContent = finished ? '再出发' : '出发';
      countdownLabel.hidden = !mode.timed || !inRound;
      replay.hidden = mode.timed || !inRound || paused;
      replay.disabled = !filling || replayUsed;
      replay.textContent = replayUsed ? '已重听' : '重听一次';
      pads.forEach(pad => { pad.disabled = !(ready || (filling && selected >= 0)); });
      preview.hidden = mode.timed || !inRound || paused;
      preview.disabled = !filling || !full;
      reveal.hidden = !filling || !full || mode.timed;

      const carCount = question.length || startingLength;

      while (slots.children.length > carCount) slots.lastChild.remove();
      while (slots.children.length < carCount) {
        const index = slots.children.length;
        const button = root.ownerDocument.createElement('button');
        button.type = 'button';
        button.className = 'wagon';
        button.addEventListener('click', () => {
          selected = index;
          render();
        });
        slots.append(button);
      }

      [...slots.children].forEach((button, index) => {
        const skipped = showDigits && given[index] !== undefined;
        const digit = finished ? digits[question[index]] : showDigits ? digits[answer[index]] : undefined;
        const correct = showDigits && !skipped && answer[index] === question[index];
        const content = [digit, skipped, correct, filling, selected === index].join('/');
        button.classList.toggle('playing', playing === index);
        if (button.dataset.content === content) return;
        button.dataset.content = content;
        button.textContent = digit || '';
        if (skipped) {
          const lock = root.ownerDocument.createElement('span');
          lock.textContent = '🔒';
          button.append(lock);
        }
        button.classList.toggle('is-correct', correct);
        const label = skipped ? digit + '，无需填写' : correct ? digit + '，正确' : digit || '空';
        button.setAttribute('aria-label', `第 ${index + 1} 格，${label}`);
        button.setAttribute('aria-pressed', String(filling && selected === index));
        button.disabled = !filling || skipped;
        button.classList.toggle('skipped', skipped);
        button.classList.toggle('selected', filling && selected === index);
      });
      const wrong = full && filling ? answer.findIndex((value, index) => value !== question[index]) : -1;
      const focusIndex = playing >= 0 ? playing : selected >= 0 ? selected : wrong;
      pointTo(phase === 'correct' ? question.length - 1 : focusIndex);
      if (phase === 'listen') slots.scrollLeft = 0;
      updateWindowNav();
    }

    function showComparison() {
      comparison.replaceChildren();
      comparison.scrollLeft = 0;
      function column(top, bottom) {
        const pair = root.ownerDocument.createElement('div');
        pair.className = 'pair';
        for (const value of [top, bottom]) {
          const cell = root.ownerDocument.createElement('span');
          cell.textContent = value;
          pair.append(cell);
        }
        comparison.append(pair);
        return pair;
      }
      column('我排的', '正确顺序');
      question.forEach((id, index) => {
        const pair = column(digits[answer[index]] || '—', digits[id]);
        pair.lastChild.dataset.position = index;
        if (answer[index] !== id) {
          pair.firstChild.className = 'wrong';
          pair.lastChild.className = 'right';
        }
      });
    }

    function clearPlayback() {
      window.clearTimeout(highlightTimer);
      playing = -1;
      sequenceDone = null;
      speaker.stop();
    }

    // 数字录音统一由当前上下文解码，按采样点拼成一条音轨。定时器只更新画面。
    function playSequence(sequence, done) {
      const context = audio;
      if (context?.state !== 'running' || root.ownerDocument.hidden) return pauseGame();
      const interval = modes[difficulty].timed ? 735 : Number(speed.value);
      const rate = context.sampleRate;
      const offsets = [];
      let length = 0;
      for (const id of sequence) {
        const offset = Math.max(length, Math.round(offsets.length * interval * rate / 1000));
        offsets.push(offset);
        length = offset + digitBuffers[id].length;
      }
      let buffer;
      try {
        buffer = context.createBuffer(1, length, rate);
        sequence.forEach((id, i) => buffer.copyToChannel(digitBuffers[id].getChannelData(0), 0, offsets[i]));
      } catch {
        return pauseGame();
      }
      const time = context.currentTime + .02;
      sequenceDone = done;
      function sync() {
        const elapsed = (context.currentTime - time) * rate;
        while (playing + 1 < offsets.length && elapsed >= offsets[playing + 1]) playing++;
        if (playing >= 0) {
          const area = phase === 'review' ? comparison : slots;
          area.querySelector('.playing')?.classList.remove('playing');
          const active = phase === 'review' ? comparison.children[playing + 1].lastChild : slots.children[playing];
          active.classList.add('playing');
          pointTo(playing);
        }
        if (playing + 1 < offsets.length) {
          highlightTimer = window.setTimeout(sync, Math.max(12, (offsets[playing + 1] - elapsed) * 1000 / rate));
        }
      }
      sync();
      speaker.play({text:sequence.map(id => digits[id]).join(' '), clip:{context, buffer, time}});
    }

    function cancelJoin() {
      flight?.abort();
      board.classList.remove('joining', 'joined');
    }

    function pauseGame() {
      if (paused || root.host.hidden) return;
      music.stop();
      decoding?.cancel();
      session.release();
      if (phase === 'ready' || phase === 'finished') {
        pageRevision++;
        clearPlayback();
        readyUntil = 0;
        return;
      }
      paused = true;
      audioError.hidden = root.ownerDocument.hidden;
      audioError.textContent = '播放已中断，进度已保留。';
      pageRevision++;
      window.clearTimeout(timer);
      cancelJoin();
      clearPlayback();
      if (countdown.active) {
        remaining -= countdown.elapsed;
        countdown.stop();
      }
      render();
    }

    function answerDuration() {
      return (baseAnswerSeconds + question.length - startingLength) * 1000;
    }

    function playAgain() {
      render();
      playSequence(phase === 'preview' ? answer : question, () => {
        if (phase === 'review') session.release();
        phase = phase === 'review' ? 'finished' : 'answer';
        render();
      });
    }

    resume.addEventListener('click', async () => {
      if (!paused || resume.disabled) return;
      const revision = pageRevision;
      resume.disabled = true;
      try {
        if (!await prepareSound(true) || revision !== pageRevision || root.ownerDocument.hidden) return;
        paused = false;
        audioError.hidden = true;
        if (phase === 'starting' || phase === 'correct') nextRound();
        else if (phase === 'listen') playQuestion();
        else if (phase === 'answer') {
          if (modes[difficulty].timed) {
            if (remaining <= 0) return submitAnswer(true);
            countdown.start(remaining);
          }
          render();
        } else playAgain();
      } catch {
        if (revision !== pageRevision) return;
        music.stop();
        session.release();
        paused = true;
        audioError.hidden = false;
        audioError.textContent = '声音未就绪，请再点继续行车。';
        render();
      } finally {
        resume.disabled = false;
      }
    });
    root.ownerDocument.addEventListener('visibilitychange', () => {
      if (root.ownerDocument.hidden) pauseGame();
    });
    window.addEventListener('pagehide', pauseGame);

    function buildQuestion() {
      let sequence;
      do {
        sequence = [];
        while (sequence.length < questionLength) {
          const choices = questionLength === startingLength ? ids.filter(id => !sequence.includes(id)) : ids;
          sequence.push(choices[Math.floor(Math.random() * choices.length)]);
        }
        if (new Set(sequence).size > 1 && sequence.join() !== question.join()) {
          return sequence;
        }
      } while (true);
    }

    function buildGiven() {
      if (!modes[difficulty].partial) return Array(question.length).fill(undefined);

      // Each position has an equal chance to be blank, with at least one
      // position to fill and one to skip in every hard question.
      let values;
      do {
        values = question.map(id => Math.random() < 0.5 ? undefined : id);
      } while (!values.includes(undefined) || values.every(id => id === undefined));
      return values;
    }

    function playQuestion() {
      answer = [];
      selected = -1;
      phase = 'listen';
      render();
      playSequence(question, () => {
        if (modes[difficulty].timed) {
          remaining = answerDuration();
          countdown.start(remaining);
        }
        resetAnswer();
      });
    }

    function resetAnswer() {
      answer = [...given];
      phase = 'answer';
      selected = answer.indexOf(undefined);
      render();
    }

    function nextRound() {
      replayUsed = false;
      question = buildQuestion();
      given = buildGiven();
      playQuestion();
    }

    async function chooseSound(id) {
      if (phase === 'ready') {
        if (audio?.state === 'running' && audio.currentTime < readyUntil) return;
        const revision = pageRevision;
        try {
          if (await prepareSound() && !root.ownerDocument.hidden && revision === pageRevision && phase === 'ready' && audio.currentTime >= readyUntil) {
            const time = audio.currentTime + 0.02;
            audioError.hidden = true;
            playDigit(id, time);
            readyUntil = time + digitBuffers[id].duration;
          }
        } catch {
          if (revision === pageRevision && !root.host.hidden && phase === 'ready') {
            session.release();
            audioError.hidden = false;
            audioError.textContent = '声音没能播放，请再点一次。';
          }
        }
        return;
      }

      if (paused || dialog.open || phase !== 'answer' || selected < 0) return;
      if (countdown.expired) {
        submitAnswer(true);
        return;
      }
      answer[selected] = id;
      selected = answer.indexOf(undefined);
      if (selected < 0) submitAnswer(false);
      else render();
    }

    const pads = digits.map((digit, id) => {
      const button = root.ownerDocument.createElement('button');
      button.className = 'btn sound-button';
      button.type = 'button';
      button.dataset.sound = id;
      button.textContent = digit;
      button.addEventListener('click', () => chooseSound(id));
      padGroup.append(button);
      return button;
    });

    settings.addEventListener('change', event => {
      if (event.target.name !== 'sound-difficulty') return;
      difficulty = event.target.value;
      if (modes[difficulty].timed) speed.value = '735';
      question = [];
      score = 0;
      cars.length = 0;
      phase = 'ready';
      render();
    });

    start.addEventListener('click', async () => {
      if (phase !== 'ready' && phase !== 'finished') return;
      const revision = pageRevision;
      questionLength = startingLength;
      streak = 0;
      score = 0;
      cars.length = 0;
      map.replaceChildren();
      get('history-digits').textContent = '';
      newRecord = false;
      audioError.hidden = true;
      question = [];
      phase = 'starting';
      render();
      try {
        if (await prepareSound(true) && revision === pageRevision && phase === 'starting') {
          const wait = (readyUntil - audio.currentTime) * 1000;
          if (wait > 0) timer = window.setTimeout(nextRound, wait);
          else nextRound();
        }
      } catch {
        if (revision !== pageRevision || phase !== 'starting') return;
        music.stop(true);
        session.release();
        phase = 'ready';
        audioError.hidden = false;
        audioError.textContent = '声音没能播放，请再点出发。';
        render();
      }
    });

    replay.addEventListener('click', () => {
      if (paused || phase !== 'answer' || replayUsed || modes[difficulty].timed) return;
      replayUsed = true;
      streak = 0;
      phase = 'replay';
      playAgain();
    });
    preview.addEventListener('click', () => {
      if (paused || phase !== 'answer' || answer.includes(undefined) || modes[difficulty].timed) return;
      phase = 'preview';
      playAgain();
    });
    review.addEventListener('click', () => {
      if (phase !== 'finished') return;
      session.activate();
      phase = 'review';
      playAgain();
    });

    function submitAnswer(timedOut) {
      if (paused || phase !== 'answer') return;
      const complete = !answer.includes(undefined);
      if (!complete && !timedOut) return;

      if (complete && answer.every((id, index) => id === question[index])) {
        score = cars.push(question.map(id => digits[id]).join(''));
        if (!replayUsed && ++streak === 3) {
          questionLength++;
          streak = 0;
        }
        countdown.stop();
        phase = 'correct';
        render();
        flight = new AbortController();
        const {signal} = flight;
        board.classList.add('joining');
        fitTeachingPiece(coach, train.querySelector('.latest'), signal).finally(() => {
          if (!signal.aborted) board.classList.replace('joining', 'joined');
        });
        timer = window.setTimeout(() => {
          cancelJoin();
          nextRound();
        }, 1000);
        return;
      }

      if (timedOut) {
        timedOutRound = true;
        settleGame();
      } else render();
    }

    reveal.addEventListener('click', () => {
      if (paused || phase !== 'answer' || modes[difficulty].timed || answer.includes(undefined)) return;
      timedOutRound = false;
      settleGame();
    });

    root.host.addEventListener('study-cell-hide', () => {
      music.stop(true);
      pageRevision++;
      window.clearTimeout(timer);
      cancelJoin();
      clearPlayback();
      paused = false;
      remaining = 0;
      decoding?.cancel();
      const context = audio;
      audio = undefined;
      if (context) {
        context.onstatechange = null;
        context.close().catch(() => {});
        digitBuffers = undefined;
      }
      readyUntil = 0;
      phase = 'ready';
      settings.querySelector('input[checked]').checked = true;
      difficulty = 'easy';
      score = 0;
      cars.length = 0;
      map.replaceChildren();
      get('history-digits').textContent = '';
      newRecord = false;
      questionLength = startingLength;
      streak = 0;
      answer = [];
      given = [];
      question = [];
      selected = -1;
      playing = -1;
      replayUsed = false;
      audioError.hidden = true;
      render();
    });

    render();
  }
};
