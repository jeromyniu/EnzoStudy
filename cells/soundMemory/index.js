cells.soundMemory = {
  styles: ['cells/soundMemory/style.css'],
  template: cellTemplates.soundMemory,
  mount(root, window) {
    const instruments = [
      { name: '鼓', icon: '🥁' },
      { name: '铃铛', icon: '🔔' },
      { name: '笛子', icon: '🪈' }
    ];

    const prompt = root.getElementById('prompt');
    const slots = root.getElementById('slots');
    const start = root.getElementById('start');
    const replay = root.getElementById('replay');
    const preview = root.getElementById('preview');
    const confirm = root.getElementById('confirm');
    const pads = [...root.querySelectorAll('[data-sound]')];

    let audio;
    let previousAudioSessionType;
    let timer;
    let phase = 'ready';
    let level = 0;
    let streak = 0;
    let question = [];
    let answer = [];
    let selected = -1;
    let playing = -1;
    let retry = false;
    let replayUsed = false;

    function playTone(time, frequency, endFrequency, volume, attack, duration) {
      const note = audio.createOscillator();
      const gain = audio.createGain();
      note.frequency.setValueAtTime(frequency, time);
      note.frequency.exponentialRampToValueAtTime(endFrequency, time + duration);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.exponentialRampToValueAtTime(volume, time + attack);
      gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
      note.connect(gain).connect(audio.destination);
      note.onended = () => {
        note.disconnect();
        gain.disconnect();
      };
      note.start(time);
      note.stop(time + duration);
    }

    function playSound(id, time) {
      switch (id) {
        case 0: // 鼓：低音快速下坠，叠一层短促的敲击声。
          playTone(time, 180, 65, 0.38, 0.004, 0.25);
          playTone(time, 370, 115, 0.13, 0.002, 0.075);
          break;
        case 1: // 铃铛：瞬间敲响，不成整数比的泛音产生金属余音。
          playTone(time, 1160, 1160, 0.17, 0.003, 0.48);
          playTone(time, 1746, 1746, 0.075, 0.003, 0.32);
          playTone(time, 2651, 2651, 0.042, 0.002, 0.19);
          break;
        case 2: // 笛子：单个持续音，加上较弱的泛音。
          playTone(time, 523.25, 523.25, 0.24, 0.045, 0.34);
          playTone(time, 1046.5, 1046.5, 0.055, 0.05, 0.30);
          break;
      }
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

    function render() {
      const ready = phase === 'ready';
      const filling = phase === 'answer';
      const full = answer.length === question.length;
      slots.hidden = !['answer', 'preview', 'correct'].includes(phase);
      start.hidden = !ready;
      replay.hidden = !['answer', 'replay', 'preview'].includes(phase);
      replay.disabled = !filling || replayUsed;
      replay.textContent = replayUsed ? '已重听' : '重听题目';
      pads.forEach(pad => { pad.disabled = !(ready || (filling && selected >= 0)); });
      preview.hidden = !(phase === 'preview' || (filling && full));
      preview.disabled = phase === 'preview';
      confirm.hidden = preview.hidden;
      confirm.disabled = phase === 'preview';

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
        const instrument = instruments[answer[index]];
        button.textContent = instrument?.icon || '·';
        button.setAttribute('aria-label', `第 ${index + 1} 格，${instrument?.name || '空'}`);
        button.setAttribute('aria-pressed', String(filling && selected === index));
        button.disabled = !filling || !instrument;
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
        playSound(sequence[index], audio.currentTime + 0.02);
        if (showPosition) {
          playing = index;
          render();
        }
        index++;
        timer = window.setTimeout(next, 660);
      }
      next();
    }

    function buildQuestion() {
      const length = [2, 3, 3, 4, 5][level];
      let sequence;
      do {
        sequence = [];
        while (sequence.length < length) {
          const choices = [0, 1, 2].filter(id => level >= 2 || !sequence.includes(id));
          sequence.push(choices[Math.floor(Math.random() * choices.length)]);
        }
      } while (new Set(sequence).size === 1 || (level === 2 && new Set(sequence).size !== 2) ||
               sequence.join() === question.join());
      return sequence;
    }

    function playQuestion(message) {
      answer = [];
      selected = -1;
      phase = 'listen';
      prompt.textContent = message;
      render();
      playSequence(question, false, () => resetAnswer('按听到的顺序点乐器'));
    }

    function resetAnswer(message) {
      answer = [];
      phase = 'answer';
      selected = 0;
      prompt.textContent = message;
      render();
    }

    function nextRound() {
      retry = false;
      replayUsed = false;
      question = buildQuestion();
      playQuestion('仔细听');
    }

    pads.forEach(pad => pad.addEventListener('click', async () => {
      const id = Number(pad.dataset.sound);
      if (phase === 'ready') {
        try {
          if (await unlockAudio() && phase === 'ready') {
            playSound(id, audio.currentTime + 0.02);
            prompt.textContent = '点乐器听一听，再开始。';
          }
        } catch {
          if (!root.host.hidden && phase === 'ready') prompt.textContent = '声音没能播放，请再点一次。';
        }
        return;
      }

      if (phase !== 'answer' || selected < 0) return;
      answer[selected] = id;
      selected = answer.length < question.length ? answer.length : -1;
      render();
    }));

    start.addEventListener('click', async () => {
      phase = 'starting';
      render();
      try {
        if (await unlockAudio() && phase === 'starting') nextRound();
      } catch {
        if (phase !== 'starting') return;
        phase = 'ready';
        prompt.textContent = '声音没能播放，请再点开始。';
        render();
      }
    });

    replay.addEventListener('click', () => {
      if (phase !== 'answer' || replayUsed) return;
      replayUsed = true;
      retry = true;
      streak = 0;
      phase = 'replay';
      prompt.textContent = '仔细听';
      render();
      playSequence(question, false, () => {
        phase = 'answer';
        prompt.textContent = answer.length === question.length
          ? '可以确认，也可以点格子修改'
          : '按听到的顺序点乐器';
        render();
      });
    });

    preview.addEventListener('click', () => {
      phase = 'preview';
      prompt.textContent = '听听你排的声音';
      playSequence(answer, true, () => {
        phase = 'answer';
        prompt.textContent = '可以确认，也可以点格子修改';
        render();
      });
    });

    confirm.addEventListener('click', () => {
      if (answer.some((id, index) => id !== question[index])) {
        retry = true;
        streak = 0;
        if (replayUsed) {
          resetAnswer('再试一次');
        } else {
          replayUsed = true;
          playQuestion('再听一遍');
        }
        return;
      }

      if (!retry && ++streak === 3) {
        level = Math.min(level + 1, 4);
        streak = 0;
      }
      phase = 'correct';
      prompt.textContent = '✓ 排对啦';
      render();
      timer = window.setTimeout(nextRound, 850);
    });

    // 页卡切走时由导航隐藏，停止播放和自动换题。
    new window.MutationObserver(() => {
      if (!root.host.hidden) return;
      window.clearTimeout(timer);
      if (audio) audio.close().catch(() => {});
      audio = undefined;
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
      prompt.textContent = '点乐器听一听，再开始。';
      render();
    }).observe(root.host, { attributes: true, attributeFilter: ['hidden'] });
  }
};
