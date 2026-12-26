cells.timedAddsub = {
  styles: ['shared/exercise-keypad.css', 'shared/exercise-layout.css', 'cells/timedAddsub/style.css', 'shared/exercise-answer.css'],
  template: cellTemplates.timedAddsub,

  mount(shadowRoot, window) {
    const get = id => shadowRoot.getElementById('timed-' + id);
    const title = get('title');
    const setup = get('setup');
    const answer = get('answer');
    const seconds = get('seconds');
    const settingError = get('setting-error');
    const round = get('round');
    const side = get('side');
    const results = get('results');
    const selection = mountExerciseAnswers(round, {
      onWrite(_, value) {
        answer.value = savedAnswer = value;
      },
      onMove: () => advanceQuestion(countdown.elapsed)
    });
    const document = window.document;
    const questionCount = 10;
    let questions, records, duration, savedAnswer;
    const countdown = mountCountdown(shadowRoot, get('countdown'), {
      pauseOnHide: true,
      onExpire: () => advanceQuestion(duration)
    });
    let running = false;
    let replaceSeconds = true;

    function makeQuestions() {
      const additions = [];
      const subtractions = [];
      for (let left = 1; left <= 10; left++) {
        for (let right = 1; right <= left; right++) {
          subtractions.push({left, right, op: '−', correct: left - right});
        }
      }
      for (let left = 1; left <= 9; left++) {
        for (let right = 1; right <= 9; right++) {
          additions.push({left, right, op: '+', correct: left + right});
        }
      }
      const plus = shuffleExerciseItems(additions).slice(0, 5);
      const minus = shuffleExerciseItems(subtractions).slice(0, 5);
      return shuffleExerciseItems([...plus, ...minus]);
    }

    function showQuestion() {
      const {left, right, op} = questions[records.length];
      get('left').textContent = left;
      get('right').textContent = right;
      get('op').textContent = op;
      answer.dataset.digits = String(questions[records.length].correct).length;
      get('progress').textContent = '第 ' + (records.length + 1) + ' 题 / 共 ' + questionCount + ' 题';
      savedAnswer = '';
      answer.value = savedAnswer;
      countdown.start(duration);
      selection.select(answer);
      if (!shadowRoot.host.hidden) answer.focus({preventScroll: true});
    }

    function advanceQuestion(elapsed) {
      if (!running || countdown.paused) return;
      countdown.stop();
      const question = questions[records.length];
      const value = savedAnswer.length === Number(answer.dataset.digits) ? savedAnswer : '';
      records.push({...question, value, elapsed,
        isCorrect: value !== '' && Number(value) === question.correct});
      if (records.length < questionCount) showQuestion();
      else showResults();
    }

    function showResults() {
      running = false;
      selection.select(null);
      title.hidden = true;
      round.hidden = true;
      side.hidden = true;
      const rows = get('rows');
      rows.replaceChildren();
      for (const record of records) {
        const [status, rowClass] = record.value === ''
          ? ['未作答', 'table-secondary']
          : record.isCorrect ? ['✅ 对', ''] : ['❌ 错', 'timed-incorrect-row'];
        const row = document.createElement('tr');
        row.className = rowClass;
        const values = [
          [record.left, record.op, record.right].join(' '),
          record.value || '—', record.correct, (record.elapsed / 1000).toFixed(2) + ' 秒', status
        ];
        for (const value of values) {
          const cell = document.createElement('td');
          cell.textContent = value;
          row.appendChild(cell);
        }
        rows.appendChild(row);
      }
      const score = get('score');
      score.textContent = '答对 ' + records.filter(record => record.isCorrect).length + ' / ' + questionCount + ' 题';
      results.hidden = false;
      if (!shadowRoot.host.hidden) score.focus({preventScroll: true});
    }

    seconds.oninput = () => {
      seconds.value = seconds.value.replace(/\D/g, '').slice(0, 3);
      replaceSeconds = false;
      settingError.hidden = true;
      seconds.removeAttribute('aria-invalid');
    };
    seconds.onfocus = () => seconds.select();

    function inputFromKeypad(number) {
      if (running) {
        if (countdown.paused || countdown.expired) return;
        if (number === '') selection.backspace();
        else selection.write(number);
      } else if (!setup.hidden) {
        const start = replaceSeconds ? 0 : seconds.selectionStart;
        const end = replaceSeconds ? seconds.value.length : seconds.selectionEnd;
        const from = number === '' && start === end ? Math.max(0, start - 1) : start;
        const value = seconds.value.slice(0, from) + number + seconds.value.slice(end);
        seconds.focus({preventScroll: true});
        seconds.value = value.slice(0, 3);
        seconds.oninput();
        const caret = Math.min(from + number.length, seconds.value.length);
        seconds.setSelectionRange(caret, caret);
      }
    }
    // 按下时还在上一题，抬手时已超时换题，不能把这次点击算到新题。
    const keypadRoot = shadowRoot.getElementById('exercise-keypad');
    let pressedQuestion = null;
    keypadRoot.addEventListener('pointerdown', () => {
      pressedQuestion = running ? questions[records.length] : null;
    });
    keypadRoot.addEventListener('click', event => {
      if (event.detail && pressedQuestion && pressedQuestion !== questions[records.length]) {
        event.stopPropagation();
      }
      pressedQuestion = null;
    }, true);
    const keypad = mountExerciseKeypad(keypadRoot, {
      onNumber: number => inputFromKeypad(String(number)),
      onClear: () => inputFromKeypad('')
    });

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
      showQuestion();
    };

    function returnToSetup() {
      running = false;
      selection.select(null);
      countdown.stop();
      records = [];
      savedAnswer = '';
      answer.value = '';
      round.hidden = true;
      results.hidden = true;
      title.hidden = false;
      setup.hidden = false;
      side.hidden = false;
      replaceSeconds = true;
      seconds.focus();
    }

    shadowRoot.host.addEventListener('study-cell-open', () => {
      if (running) answer.focus({preventScroll: true});
    });

    get('restart').onclick = returnToSetup;
    get('again').onclick = returnToSetup;
    return {onKeyDown: keypad.onKeyDown};
  }
};
