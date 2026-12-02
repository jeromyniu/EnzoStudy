cells.timedAddsub = {
  styles: ['cells/addsub/style.css', 'cells/timedAddsub/style.css'],
  template: cellTemplates.timedAddsub,

  mount(shadowRoot, window) {
    const get = id => shadowRoot.getElementById('timed-' + id);
    const setup = get('setup');
    const answer = get('answer');
    const seconds = get('seconds');
    const settingError = get('setting-error');
    const round = get('round');
    const side = get('side');
    const results = get('results');
    const keys = get('keys');
    const document = window.document;
    const questionCount = 10;
    let questions, records, startedAt, duration, answeredAt, savedAnswer, timer;
    let running = false;
    let replaceSeconds = true;

    function makeQuestions() {
      const additions = [];
      const subtractions = [];
      for (let left = 1; left <= 10; left++) {
        for (let right = 1; right <= left; right++) {
          subtractions.push({left, right, op: '−', correct: left - right});
        }
        for (let right = 1; right <= 10 - left; right++) {
          additions.push({left, right, op: '+', correct: left + right});
        }
      }
      function shuffle(pool) {
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        return pool;
      }
      return shuffle([...shuffle(additions).slice(0, 5), ...shuffle(subtractions).slice(0, 5)]);
    }

    function saveAnswer(value) {
      const elapsed = window.performance.now() - startedAt;
      if (running && elapsed < duration) {
        const normalized = value.replace(/\D/g, '').slice(0, 2);
        if (normalized !== savedAnswer) answeredAt = normalized ? elapsed : null;
        savedAnswer = normalized;
      }
      answer.value = savedAnswer;
    }

    function showQuestion() {
      const {left, right, op} = questions[records.length];
      get('left').textContent = left;
      get('right').textContent = right;
      get('op').textContent = op;
      get('next').textContent = records.length === questionCount - 1 ? '查看结果' : '下一题';
      get('progress').textContent = '第 ' + (records.length + 1) + ' 题 / 共 ' + questionCount + ' 题';
      savedAnswer = '';
      answer.value = savedAnswer;
      answeredAt = null;
      startedAt = window.performance.now();
      if (!shadowRoot.host.hidden) answer.focus({preventScroll: true});
      tick();
    }

    function tick() {
      if (!running) return;
      const remaining = duration - (window.performance.now() - startedAt);
      if (remaining > 0) {
        get('countdown').textContent = '剩余 ' + Math.ceil(remaining / 1000) + ' 秒';
        timer = window.setTimeout(tick, Math.min(100, remaining));
        return;
      }
      advanceQuestion();
    }

    function advanceQuestion() {
      if (!running) return;
      window.clearTimeout(timer);
      const elapsed = Math.min(duration, window.performance.now() - startedAt);
      const question = questions[records.length];
      const value = savedAnswer;
      records.push({...question, value, elapsed: answeredAt ?? elapsed,
        isCorrect: value !== '' && Number(value) === question.correct});
      if (records.length < questionCount) showQuestion();
      else showResults();
    }

    function showResults() {
      running = false;
      round.hidden = true;
      side.hidden = true;
      const rows = get('rows');
      rows.replaceChildren();
      for (const record of records) {
        const row = document.createElement('tr');
        const status = record.value === '' ? '未作答' : record.isCorrect ? '✓ 对' : '✗ 错';
        const values = [
          [record.left, record.op, record.right].join(' '),
          record.value || '—', record.correct, (record.elapsed / 1000).toFixed(2) + ' 秒', status
        ];
        for (const value of values) {
          const cell = document.createElement('td');
          cell.textContent = value;
          row.appendChild(cell);
        }
        row.lastElementChild.className = record.isCorrect ? 'timed-correct' : 'timed-wrong';
        rows.appendChild(row);
      }
      const score = get('score');
      score.textContent = '答对 ' + records.filter(record => record.isCorrect).length + ' / ' + questionCount + ' 题';
      results.hidden = false;
      if (!shadowRoot.host.hidden) score.focus({preventScroll: true});
    }

    answer.addEventListener('beforeinput', event => {
      if (window.performance.now() - startedAt >= duration) event.preventDefault();
    });
    answer.addEventListener('input', () => saveAnswer(answer.value));
    seconds.oninput = () => {
      seconds.value = seconds.value.replace(/\D/g, '').slice(0, 3);
      replaceSeconds = false;
      settingError.hidden = true;
      seconds.removeAttribute('aria-invalid');
    };
    seconds.onfocus = () => seconds.select();

    get('question').onclick = () => answer.focus({preventScroll: true});
    for (const number of [...Array.from({length: 11}, (_, i) => String(i)), '']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = number === '' ? 'key key-clear' : 'key';
      button.textContent = number === '' ? '清除这个空格' : number;
      button.onclick = () => {
        if (running) {
          saveAnswer(number);
          answer.focus({preventScroll: true});
        } else if (!setup.hidden) {
          const start = replaceSeconds ? 0 : seconds.selectionStart;
          const end = replaceSeconds ? seconds.value.length : seconds.selectionEnd;
          const value = number === '' ? '' : seconds.value.slice(0, start) + number + seconds.value.slice(end);
          seconds.focus({preventScroll: true});
          seconds.value = value.slice(0, 3);
          seconds.oninput();
          const caret = Math.min(start + number.length, seconds.value.length);
          seconds.setSelectionRange(caret, caret);
        }
      };
      keys.appendChild(button);
    }

    setup.onsubmit = event => {
      event.preventDefault();
      if (running || setup.hidden) return;
      const limit = Number(seconds.value);
      if (!Number.isInteger(limit) || limit < 1 || limit > 300) {
        seconds.setAttribute('aria-invalid', 'true');
        settingError.hidden = false;
        seconds.focus();
        seconds.select();
        return;
      }
      duration = limit * 1000;
      questions = makeQuestions();
      records = [];
      running = true;
      setup.hidden = true;
      round.hidden = false;
      get('key-title').textContent = '点数字或用键盘输入';
      showQuestion();
    };

    function returnToSetup() {
      running = false;
      window.clearTimeout(timer);
      records = [];
      savedAnswer = '';
      answer.value = '';
      round.hidden = true;
      results.hidden = true;
      setup.hidden = false;
      side.hidden = false;
      get('key-title').textContent = '输入每题秒数';
      replaceSeconds = true;
      seconds.focus();
    }

    get('next').onclick = advanceQuestion;
    get('restart').onclick = returnToSetup;
    get('again').onclick = returnToSetup;
  }
};
