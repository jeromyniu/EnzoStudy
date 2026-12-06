cells.commutativePractice = {
  styles: [
    'shared/exercise-keypad.css', 'cells/addsub/style.css', 'shared/exercise-answer.css',
    'cells/commutativePractice/style.css'
  ],
  template: cellTemplates.commutativePractice,

  mount(shadowRoot, window) {
    const document = window.document;
    const form = shadowRoot.querySelector('form');
    const grid = form.querySelector('.commutative-questions');
    const score = shadowRoot.getElementById('score');
    const submit = form.querySelector('button[type="submit"]');
    const change = shadowRoot.getElementById('commutative-practice-change');
    const answerTemplate = shadowRoot.getElementById('commutative-practice-answer');
    const questionCount = 10;
    const maxAddend = 9;
    const pairs = [];
    for (let first = 1; first < maxAddend; first++) {
      for (let second = first + 1; second <= maxAddend; second++) {
        pairs.push([first, second]);
      }
    }
    const answers = new Map();
    let selected;

    function randomIndex(items) {
      return Math.floor(Math.random() * items.length);
    }

    function takeRandom(items) {
      return items.splice(randomIndex(items), 1)[0];
    }

    function makeQuestion([a, b], blankCount, number) {
      const [left, right] = Math.random() < 0.5 ? [a, b] : [b, a];
      const values = [left, right, right, left, left + right];
      const positions = values.map((_, index) => index);
      const first = takeRandom(positions);
      // Two distinct visible values determine both addends and the sum.
      const candidates = positions.filter(index => values[index] !== values[first]);
      const second = candidates[randomIndex(candidates)];
      const visible = [first, second];
      if (blankCount === 2) visible.push(takeRandom(positions.filter(index => index !== second)));

      const operator = ['+', '=', '+', '='];
      const spoken = values.map((value, index) => visible.includes(index) ? value : '空格');
      const equationLabel = `${spoken[0]} 加 ${spoken[1]} 等于 ${spoken[2]} 加 ${spoken[3]} 等于 ${spoken[4]}`;
      const question = document.createElement('div');
      question.className = 'calc-item commutative-question';
      question.setAttribute('role', 'group');
      question.setAttribute('aria-label', `第 ${number} 题，${equationLabel}`);

      function appendText(text) {
        const part = document.createElement('span');
        part.textContent = text;
        question.append(part);
      }

      let blank = 0;
      values.forEach((value, index) => {
        if (index > 0) appendText(operator[index - 1]);
        if (visible.includes(index)) {
          appendText(value);
        } else {
          const input = answerTemplate.content.firstElementChild.cloneNode();
          input.setAttribute('aria-label', `第 ${++blank} 空`);
          answers.set(input, value);
          question.append(input);
        }
      });
      return question;
    }

    function select(input) {
      if (input === selected) return;
      selected?.classList.remove('selected');
      selected = input;
      selected.classList.add('selected');
    }

    function highlightChange(solved) {
      submit.classList.toggle('ui-button--submit', !solved);
      change.classList.toggle('ui-button--primary', solved);
    }

    function setAnswer(input, value) {
      input.value = value;
      input.classList.remove('correct', 'wrong');
      input.removeAttribute('aria-invalid');
      score.textContent = '';
      highlightChange(false);
    }

    function showBatch() {
      answers.clear();
      const remainingPairs = [...pairs];
      const blankCounts = Array.from({ length: questionCount }, (_, index) => index < questionCount / 2 ? 2 : 3);
      const questions = Array.from({ length: questionCount }, (_, index) =>
        makeQuestion(takeRandom(remainingPairs), takeRandom(blankCounts), index + 1));
      grid.replaceChildren(...questions);
      select(answers.keys().next().value);
      score.textContent = '';
      highlightChange(false);
    }

    function selectFromEvent(event) {
      if (answers.has(event.target)) select(event.target);
    }

    grid.addEventListener('focusin', selectFromEvent);
    grid.addEventListener('click', selectFromEvent);

    form.onsubmit = event => {
      event.preventDefault();
      let correctQuestions = 0;
      let unanswered = 0;
      for (const question of grid.children) {
        let correctQuestion = true;
        for (const input of question.querySelectorAll('input')) {
          const filled = input.value !== '';
          const correct = filled && Number(input.value) === answers.get(input);
          input.classList.toggle('correct', correct);
          input.classList.toggle('wrong', filled && !correct);
          if (filled) input.setAttribute('aria-invalid', String(!correct));
          else unanswered++;
          correctQuestion &&= correct;
        }
        if (correctQuestion) correctQuestions++;
      }
      score.textContent = `答对 ${correctQuestions}/${questionCount} 题` + (unanswered ? ` · 漏填 ${unanswered} 空` : '');
      highlightChange(correctQuestions === questionCount);
    };

    change.onclick = showBatch;
    mountExerciseKeypad(shadowRoot.getElementById('exercise-keypad'), {
      maxNumber: 20,
      onNumber: number => {
        setAnswer(selected, String(number));
        const inputs = [...answers.keys()];
        const next = inputs.slice(inputs.indexOf(selected) + 1).find(input => input.value === '');
        if (next) select(next);
      },
      onClear: () => setAnswer(selected, '')
    });
    showBatch();
  }
};
