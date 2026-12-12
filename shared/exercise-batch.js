function exerciseRandomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffleExerciseItems(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = exerciseRandomInt(0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function makeAddends(carryRate) {
  if (carryRate === undefined) return [exerciseRandomInt(1, 9), exerciseRandomInt(1, 9)];
  const carry = Math.random() < carryRate;
  const first = exerciseRandomInt(carry ? 2 : 1, 9);
  return [first, carry ? exerciseRandomInt(11 - first, 9) : exerciseRandomInt(1, 10 - first)];
}

// 每种运算分别出三道求得数和三道求左操作数的题。
function makeCalculationBatch(carryRate) {
  const questions = [];
  for (const missingOperand of [false, true]) {
    for (let i = 0; i < 3; i++) {
      const [first, second] = makeAddends(carryRate);
      questions.push({left: first, op: '+', right: second, correct: first + second, missingOperand});
      const left = exerciseRandomInt(2, 10);
      const right = exerciseRandomInt(1, left);
      questions.push({left, op: '−', right, correct: left - right, missingOperand});
    }
  }
  return shuffleExerciseItems(questions);
}

function gradeExerciseFields(fields) {
  const results = fields.map(({expected, value}) => {
    if (value === '') return 'blank';
    return value === String(expected) ? 'correct' : 'wrong';
  });
  return {results, correct: results.filter(result => result === 'correct').length, total: fields.length};
}

function renderCalculation(question, input) {
  const {left, right, op, correct, missingOperand} = question;
  const label = op === '+' ? '加' : '减';
  const first = missingOperand ? input(left, `空格${label} ${right} 等于 ${correct}`) : `<span>${left}</span>`;
  const result = missingOperand ? `<span>${correct}</span>` : input(correct);
  return `<div class="calc-item" data-exercise-question data-exercise-question-background>
    ${first}<span class="op">${op}</span><span>${right}</span><span class="op">=</span>${result}
  </div>`;
}

// 题目在生成时登记答案。计分只读取作答记录，DOM 负责显示和选格。
function mountExerciseBatch(root, {carryRate, keypad, renderExtras, scoreColor, onMissingSelection}) {
  const selection = mountExerciseAnswers(root);
  const score = root.getElementById('score');
  const fields = [];

  function input(expected, label = '答案输入框') {
    const index = fields.length;
    fields.push({expected, value: ''});
    const type = typeof expected === 'string' ? ' op-input' : '';
    return `<input class="form-control ans-input${type}" id="box-${index}" data-index="${index}"
      type="text" readonly inputmode="none" aria-label="${label}">`;
  }

  function newBatch() {
    fields.length = 0;
    selection.select(null);
    root.getElementById('calcGrid').innerHTML = makeCalculationBatch(carryRate)
      .map(question => renderCalculation(question, input)).join('');
    renderExtras?.(root, input);
    score.textContent = '';
  }

  function write(value) {
    const active = selection.active;
    if (!active) {
      if (value !== '') onMissingSelection?.();
      return;
    }
    const field = fields[active.dataset.index];
    field.value = String(value);
    active.value = field.value;
    active.classList.remove('correct', 'wrong');
    active.removeAttribute('aria-invalid');
    score.textContent = '';
    if (value !== '') selection.selectNext();
  }

  function submit() {
    const {results, correct, total} = gradeExerciseFields(fields);
    for (const field of root.querySelectorAll('.ans-input')) {
      const result = results[field.dataset.index];
      field.classList.toggle('correct', result === 'correct');
      field.classList.toggle('wrong', result === 'wrong');
      field.setAttribute('aria-invalid', String(result === 'wrong'));
    }
    score.textContent = `得分：${correct} / ${total}`;
    if (scoreColor) score.style.color = scoreColor(correct, total);
  }

  mountExerciseKeypad(root.getElementById('exercise-keypad'), {
    ...keypad, onNumber: write, onSymbol: write, onClear: () => write('')
  });
  root.querySelector('[data-submit]').addEventListener('click', submit);
  root.querySelector('[data-new-batch]').addEventListener('click', newBatch);
  newBatch();
  return {
    onKeyDown(event) {
      if (event.key.toLowerCase() === 'r' && !event.repeat) newBatch();
    }
  };
}
