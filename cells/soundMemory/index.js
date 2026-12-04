cells.soundMemory = {
  styles: ['cells/soundMemory/style.css'],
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
    const digitInterval = 735;
    const digits = soundMemoryDigitAudio.map((_, index) => String(index + 1));
    const ids = digits.map((_, index) => index);

    const settings = root.getElementById('settings');
    const scoreboard = root.getElementById('scoreboard');
    const recordLabels = [...settings.querySelectorAll('[data-record]')];
    const countdown = root.getElementById('countdown');
    const padGroup = root.getElementById('pads');
    const audioError = root.getElementById('audio-error');
    const slots = root.getElementById('slots');
    const start = root.getElementById('start');
    const replay = root.getElementById('replay');
    const preview = root.getElementById('preview');
    const confirm = root.getElementById('confirm');

    const activeVoices = new Set();
    let audio;
    let pageRevision = 0;
    let previousAudioSessionType;
    let timer;
    let countdownTimer;
    let answerDeadline = 0;
    let digitBuffers;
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

    function readBestScore(key) {
      try {
        const value = Number(window.localStorage.getItem(recordKey + key));
        return Number.isSafeInteger(value) && value > 0 ? value : 0;
      } catch {
        return 0;
      }
    }

    function settleGame() {
      stopCountdown();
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
      question = [];
      given = [];
      answer = [];
      selected = -1;
      render();
    }

    function playDigit(id, time) {
      const voice = audio.createBufferSource();
      voice.buffer = digitBuffers[id];
      voice.connect(audio.destination);
      voice.onended = () => {
        activeVoices.delete(voice);
        voice.disconnect();
      };
      voice.start(time);
      activeVoices.add(voice);
    }

    async function unlockAudio() {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const session = window.navigator.audioSession;
      // On iPadOS, the default ambient session can be muted by Silent Mode.
      if (session && previousAudioSessionType === undefined) {
        try {
          const previousType = session.type;
          session.type = 'playback';
          previousAudioSessionType = previousType;
        } catch {
          // The Web Audio path still works on browsers without this setting.
        }
      }

      audio ??= new AudioContext();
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
        audio = undefined;
        context.close().catch(() => {});
        throw new Error('Audio context is not running');
      }
      return context;
    }

    async function prepareSound() {
      const context = await unlockAudio();
      if (!context || audio !== context || root.host.hidden) return false;
      if (!digitBuffers) {
        const buffers = await Promise.all(soundMemoryDigitAudio.map(clip => {
          const bytes = Uint8Array.from(window.atob(clip), char => char.charCodeAt(0));
          return context.decodeAudioData(bytes.buffer);
        }));
        digitBuffers = buffers;
      }
      return audio === context && !root.host.hidden;
    }

    function render() {
      const ready = phase === 'ready';
      const finished = phase === 'finished';
      const mode = modes[difficulty];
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
      scoreboard.classList.toggle('settled', finished);

      const correct = phase === 'correct';
      slots.classList.toggle('is-correct', correct);
      const filling = phase === 'answer';
      const full = !answer.includes(undefined);
      const inRound = question.length > 0;
      const showDigits = filling || phase === 'preview' || correct || phase === 'timeout';
      slots.hidden = !inRound;
      settings.hidden = !(ready || finished);
      start.hidden = !(ready || finished);
      start.textContent = finished ? '再玩一次' : '开始';
      padGroup.hidden = finished;
      countdown.hidden = !mode.timed || !inRound;
      countdown.classList.toggle('quiet', !answerDeadline);
      replay.hidden = mode.timed || !inRound;
      replay.disabled = !filling || replayUsed;
      replay.textContent = replayUsed ? '已重听' : '重听题目';
      pads.forEach(pad => { pad.disabled = !(ready || (filling && selected >= 0)); });
      preview.hidden = mode.timed || !inRound;
      preview.disabled = !filling || !full;
      confirm.hidden = !inRound;
      confirm.disabled = !filling || !full;

      while (slots.children.length > question.length) slots.lastChild.remove();
      while (slots.children.length < question.length) {
        const index = slots.children.length;
        const button = root.ownerDocument.createElement('button');
        button.type = 'button';
        button.className = 'btn sound-button';
        button.addEventListener('click', () => {
          selected = index;
          render();
        });
        slots.append(button);
      }

      [...slots.children].forEach((button, index) => {
        const skipped = showDigits && given[index] !== undefined;
        const digit = showDigits && !skipped ? digits[answer[index]] : undefined;
        button.textContent = skipped ? '–' : digit || '·';
        button.setAttribute('aria-label', `第 ${index + 1} 格，${skipped ? '无需填写' : digit || '空'}`);
        button.setAttribute('aria-pressed', String(filling && selected === index));
        button.disabled = !filling || !digit;
        button.classList.toggle('skipped', skipped);
        button.classList.toggle('selected', filling && selected === index);
        button.classList.toggle('playing', playing === index);
      });
    }

    function playSequence(sequence, showPosition, done) {
      const context = audio;
      let index = 0;
      function next() {
        if (root.host.hidden || !context || audio !== context) return;
        if (index === sequence.length) {
          playing = -1;
          done();
          return;
        }
        playDigit(sequence[index], audio.currentTime + 0.02);
        if (showPosition) {
          playing = index;
          render();
        }
        index++;
        timer = window.setTimeout(next, digitInterval);
      }
      next();
    }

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

    function stopCountdown() {
      window.clearTimeout(countdownTimer);
      answerDeadline = 0;
      countdown.textContent = '';
    }

    function finishRound(phaseName, delay, advance = nextRound) {
      stopCountdown();
      phase = phaseName;
      render();
      timer = window.setTimeout(advance, delay);
    }

    function updateCountdown() {
      if (!answerDeadline) return;
      const remaining = answerDeadline - window.performance.now();
      if (remaining <= 0) {
        submitAnswer();
        return;
      }
      const seconds = Math.ceil(remaining / 1000);
      countdown.textContent = '剩余 ' + seconds + ' 秒';
      countdownTimer = window.setTimeout(updateCountdown, remaining - (seconds - 1) * 1000);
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
      playSequence(question, false, () => {
        if (modes[difficulty].timed) {
          const seconds = baseAnswerSeconds + question.length - startingLength;
          answerDeadline = window.performance.now() + seconds * 1000;
          updateCountdown();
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
        const revision = pageRevision;
        try {
          if (await prepareSound() && revision === pageRevision && phase === 'ready' && audio.currentTime >= readyUntil) {
            const time = audio.currentTime + 0.02;
            playDigit(id, time);
            readyUntil = time + digitBuffers[id].duration;
            audioError.hidden = true;
          }
        } catch {
          if (revision === pageRevision && !root.host.hidden && phase === 'ready') {
            audioError.hidden = false;
            audioError.textContent = '声音没能播放，请再点一次。';
          }
        }
        return;
      }

      if (phase !== 'answer' || selected < 0) return;
      if (answerDeadline && window.performance.now() >= answerDeadline) {
        submitAnswer();
        return;
      }
      answer[selected] = id;
      selected = answer.indexOf(undefined);
      render();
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
      phase = 'ready';
      render();
    });

    start.addEventListener('click', async () => {
      if (phase !== 'ready' && phase !== 'finished') return;
      const revision = pageRevision;
      questionLength = startingLength;
      streak = 0;
      score = 0;
      newRecord = false;
      audioError.hidden = true;
      phase = 'starting';
      render();
      try {
        if (await prepareSound() && revision === pageRevision && phase === 'starting') {
          const wait = (readyUntil - audio.currentTime) * 1000;
          if (wait > 0) timer = window.setTimeout(nextRound, wait);
          else nextRound();
        }
      } catch {
        if (revision !== pageRevision || phase !== 'starting') return;
        phase = 'ready';
        audioError.hidden = false;
        audioError.textContent = '声音没能播放，请再点开始。';
        render();
      }
    });

    replay.addEventListener('click', () => {
      if (phase !== 'answer' || replayUsed || modes[difficulty].timed) return;
      replayUsed = true;
      streak = 0;
      phase = 'replay';
      render();
      playSequence(question, false, () => {
        phase = 'answer';
        render();
      });
    });

    preview.addEventListener('click', () => {
      if (phase !== 'answer' || answer.includes(undefined) || modes[difficulty].timed) return;
      phase = 'preview';
      playSequence(answer, true, () => {
        phase = 'answer';
        render();
      });
    });

    function submitAnswer() {
      if (phase !== 'answer') return;
      const timedOut = answerDeadline > 0 && window.performance.now() >= answerDeadline;
      const complete = !answer.includes(undefined);
      if (!complete && !timedOut) return;

      if (complete && answer.every((id, index) => id === question[index])) {
        score++;
        if (!replayUsed && ++streak === 3) {
          questionLength++;
          streak = 0;
        }
        finishRound('correct', timedOut ? 1000 : 1600);
        return;
      }

      if (timedOut) finishRound('timeout', 1000, settleGame);
      else settleGame();
    }

    confirm.addEventListener('click', submitAnswer);

    root.host.addEventListener('study-cell-hide', () => {
      pageRevision++;
      window.clearTimeout(timer);
      stopCountdown();
      for (const voice of activeVoices) {
        voice.onended = null;
        voice.disconnect();
        voice.stop();
      }
      activeVoices.clear();
      const context = audio;
      audio = undefined;
      if (context) context.close().catch(() => {});
      readyUntil = 0;
      if (previousAudioSessionType !== undefined) {
        try {
          window.navigator.audioSession.type = previousAudioSessionType;
        } catch {
          // The session may no longer be available when the page is hidden.
        }
        previousAudioSessionType = undefined;
      }
      phase = 'ready';
      settings.querySelector('input[checked]').checked = true;
      difficulty = 'easy';
      score = 0;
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
