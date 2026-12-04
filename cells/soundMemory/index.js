cells.soundMemory = {
  styles: ['cells/soundMemory/style.css'],
  template: cellTemplates.soundMemory,
  mount(root, window) {
    const answerTime = 10000;
    const startingLength = 3;
    const digitInterval = 735;
    const digits = soundMemoryDigitAudio.map((_, index) => String(index + 1));
    const ids = digits.map((_, index) => index);

    const settings = root.getElementById('settings');
    const timed = root.getElementById('timed');
    const countdown = root.getElementById('countdown');
    const padGroup = root.getElementById('pads');
    const audioError = root.getElementById('audio-error');
    const slots = root.getElementById('slots');
    const start = root.getElementById('start');
    const replay = root.getElementById('replay');
    const preview = root.getElementById('preview');
    const confirm = root.getElementById('confirm');

    let audio;
    let previousAudioSessionType;
    let timer;
    let countdownTimer;
    let answerDeadline = 0;
    let digitBuffers;
    let readyUntil = 0;
    let phase = 'ready';
    let questionLength = startingLength;
    let streak = 0;
    let question = [];
    let answer = [];
    let selected = -1;
    let playing = -1;
    let retry = false;
    let replayUsed = false;

    function playDigit(id, time) {
      const voice = audio.createBufferSource();
      voice.buffer = digitBuffers[id];
      voice.connect(audio.destination);
      voice.onended = () => voice.disconnect();
      voice.start(time);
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
      return true;
    }

    async function prepareSound() {
      if (!await unlockAudio()) return false;
      const context = audio;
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
      const correct = phase === 'correct';
      slots.classList.toggle('is-correct', correct);
      const filling = phase === 'answer';
      const full = answer.length === question.length;
      const inRound = question.length > 0;
      const showDigits = filling || phase === 'preview' || correct;
      slots.hidden = !inRound;
      settings.hidden = !ready;
      start.hidden = !ready;
      countdown.hidden = !timed.checked || !inRound;
      countdown.classList.toggle('quiet', !answerDeadline);
      replay.hidden = timed.checked || !inRound;
      replay.disabled = !filling || replayUsed;
      replay.textContent = replayUsed ? '已重听' : '重听题目';
      pads.forEach(pad => { pad.disabled = !(ready || (filling && selected >= 0)); });
      preview.hidden = timed.checked || !inRound;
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
        const digit = showDigits ? digits[answer[index]] : undefined;
        button.textContent = digit || '·';
        button.setAttribute('aria-label', `第 ${index + 1} 格，${digit || '空'}`);
        button.setAttribute('aria-pressed', String(filling && selected === index));
        button.disabled = !filling || !digit;
        button.classList.toggle('selected', filling && selected === index);
        button.classList.toggle('playing', playing === index);
      });
    }

    function playSequence(sequence, showPosition, done) {
      let index = 0;
      function next() {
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

    function finishRound(phaseName) {
      stopCountdown();
      phase = phaseName;
      render();
      timer = window.setTimeout(nextRound, phaseName === 'correct' ? 1600 : 850);
    }

    function expireAnswer() {
      streak = 0;
      finishRound('timeout');
    }

    function updateCountdown() {
      if (!answerDeadline) return;
      const remaining = answerDeadline - window.performance.now();
      if (remaining <= 0) {
        expireAnswer();
        return;
      }
      const seconds = Math.ceil(remaining / 1000);
      countdown.textContent = '剩余 ' + seconds + ' 秒';
      countdownTimer = window.setTimeout(updateCountdown, remaining - (seconds - 1) * 1000);
    }

    function playQuestion() {
      answer = [];
      selected = -1;
      phase = 'listen';
      render();
      playSequence(question, false, () => {
        if (timed.checked) {
          answerDeadline = window.performance.now() + answerTime;
          updateCountdown();
        }
        resetAnswer();
      });
    }

    function resetAnswer() {
      answer = [];
      phase = 'answer';
      selected = 0;
      render();
    }

    function nextRound() {
      retry = false;
      replayUsed = false;
      question = buildQuestion();
      playQuestion();
    }

    async function chooseSound(id) {
      if (phase === 'ready') {
        try {
          if (await prepareSound() && phase === 'ready' && audio.currentTime >= readyUntil) {
            const time = audio.currentTime + 0.02;
            playDigit(id, time);
            readyUntil = time + digitBuffers[id].duration;
            audioError.hidden = true;
          }
        } catch {
          if (!root.host.hidden && phase === 'ready') {
            audioError.hidden = false;
            audioError.textContent = '声音没能播放，请再点一次。';
          }
        }
        return;
      }

      if (phase !== 'answer' || selected < 0) return;
      answer[selected] = id;
      selected = answer.length < question.length ? answer.length : -1;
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

    start.addEventListener('click', async () => {
      audioError.hidden = true;
      phase = 'starting';
      render();
      try {
        if (await prepareSound() && phase === 'starting') {
          const wait = (readyUntil - audio.currentTime) * 1000;
          if (wait > 0) timer = window.setTimeout(nextRound, wait);
          else nextRound();
        }
      } catch {
        if (phase !== 'starting') return;
        phase = 'ready';
        audioError.hidden = false;
        audioError.textContent = '声音没能播放，请再点开始。';
        render();
      }
    });

    replay.addEventListener('click', () => {
      if (phase !== 'answer' || replayUsed || timed.checked) return;
      replayUsed = true;
      retry = true;
      streak = 0;
      phase = 'replay';
      render();
      playSequence(question, false, () => {
        phase = 'answer';
        render();
      });
    });

    preview.addEventListener('click', () => {
      if (phase !== 'answer' || answer.length !== question.length || timed.checked) return;
      phase = 'preview';
      playSequence(answer, true, () => {
        phase = 'answer';
        render();
      });
    });

    confirm.addEventListener('click', () => {
      if (phase !== 'answer' || answer.length !== question.length) return;
      if (answerDeadline && window.performance.now() >= answerDeadline) {
        expireAnswer();
        return;
      }
      if (answer.some((id, index) => id !== question[index])) {
        retry = true;
        streak = 0;
        if (timed.checked || replayUsed) {
          resetAnswer();
        } else {
          replayUsed = true;
          playQuestion();
        }
        return;
      }

      if (!retry && ++streak === 3) {
        questionLength++;
        streak = 0;
      }
      finishRound('correct');
    });

    // 页卡切走时由导航隐藏，停止播放和自动换题。
    new window.MutationObserver(() => {
      if (!root.host.hidden) return;
      window.clearTimeout(timer);
      stopCountdown();
      if (audio) audio.close().catch(() => {});
      audio = undefined;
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
      answer = [];
      question = [];
      playing = -1;
      audioError.hidden = true;
      render();
    }).observe(root.host, { attributes: true, attributeFilter: ['hidden'] });

    render();
  }
};
