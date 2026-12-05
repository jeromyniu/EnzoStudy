cells.addsub = {
  styles: ['shared/exercise-keypad.css', 'cells/addsub/style.css', 'shared/exercise-answer.css'],
  template: cellTemplates.addsub,
  mount(shadowRoot, window) {
    (function(document, window){

    var answerMap = {};
    var boxCounter = 0;
    var selectedBox = null;

    function pgA_rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

    function pgA_makeQuestion(isAdd = Math.random() < 0.5) {
      var a, b, ans, op;
      if (isAdd) {
        // 加法中约八成为进位加法，延续原有的难度分布。
        var isCarry = Math.random() < 0.8;
        a = pgA_rand(isCarry ? 2 : 1, 9);
        b = isCarry ? pgA_rand(11 - a, 9) : pgA_rand(1, 10 - a);
        ans = a + b;
        op = '+';
      } else {
        // 减法（约占 50%）：10 以内，结果非负
        a = pgA_rand(2, 10);
        b = pgA_rand(1, a);
        ans = a - b;
        op = '\u2212';
      }
      return { a: a, b: b, op: op, ans: ans };
    }

    function pgA_makeBatchTypes() {
      const types = [
        { isAdd: true, missingOperand: false },
        { isAdd: false, missingOperand: false },
        { isAdd: true, missingOperand: true },
        { isAdd: false, missingOperand: true }
      ];
      const batch = [...types, ...types, ...types];
      for (let i = batch.length - 1; i > 0; i--) {
        const j = pgA_rand(0, i);
        [batch[i], batch[j]] = [batch[j], batch[i]];
      }
      return batch;
    }

    function pgA_makeInput(ans, label = '答案输入框') {
      var id = 'box-' + (boxCounter++);
      answerMap[id] = ans;
      var inp = window.document.createElement('input');
      inp.type = 'text';
      inp.className = 'form-control ans-input';
      inp.id = id;
      inp.readOnly = true;
      inp.setAttribute('inputmode', 'none');
      inp.setAttribute('aria-label', label);
      return inp;
    }

    function pgA_renderAll() {
      answerMap = {};
      boxCounter = 0;
      selectedBox = null;
      const grid = document.getElementById('calcGrid');
      grid.textContent = '';
      for (const { isAdd, missingOperand } of pgA_makeBatchTypes()) {
        const q = pgA_makeQuestion(isAdd);
        const item = window.document.createElement('div');
        item.className = 'calc-item';
        const fixed = window.document.createElement('span');
        fixed.textContent = String(missingOperand ? q.ans : q.a);
        const op = window.document.createElement('span');
        op.className = 'op';
        op.textContent = q.op;
        const second = window.document.createElement('span');
        second.textContent = String(q.b);
        const equals = window.document.createElement('span');
        equals.className = 'op';
        equals.textContent = '=';
        const operatorName = isAdd ? '加' : '减';
        const input = missingOperand
          ? pgA_makeInput(q.a, `空格${operatorName} ${q.b} 等于 ${q.ans}`)
          : pgA_makeInput(q.ans);
        item.append(missingOperand ? input : fixed, op, second, equals, missingOperand ? fixed : input);
        item.onclick = () => {
          input.focus();
          pgA_selectBox(input.id);
        };
        grid.appendChild(item);
      }
      document.getElementById('score').textContent = '';
    }

    function pgA_selectBox(id) {
      selectedBox = id;
      var all = document.querySelectorAll('.ans-input');
      for (var i = 0; i < all.length; i++) {
        if (all[i].id === id) { all[i].classList.add('selected'); }
        else { all[i].classList.remove('selected'); }
      }
    }

    function pgA_jumpNext(input) {
      var all = document.querySelectorAll('.ans-input');
      var idx = -1;
      for (var i = 0; i < all.length; i++) { if (all[i] === input) { idx = i; break; } }
      for (var j = idx + 1; j < all.length; j++) {
        if (all[j].value === '') { pgA_selectBox(all[j].id); return; }
      }
    }

    function pgA_fillValue(value) {
      if (!selectedBox) { return; }
      var input = document.getElementById(selectedBox);
      if (!input) { return; }
      input.value = String(value);
      input.classList.remove('correct', 'wrong');
      pgA_jumpNext(input);
    }

    function pgA_clearDigit() {
      if (!selectedBox) { return; }
      var input = document.getElementById(selectedBox);
      if (!input) { return; }
      input.value = '';
      input.classList.remove('correct', 'wrong');
    }

    function pgA_checkAnswers() {
      var correct = 0, total = 0;
      var all = document.querySelectorAll('.ans-input');
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        total++;
        el.classList.remove('correct', 'wrong');
        var val = el.value.trim();
        var ans = answerMap[el.id];
        if (val !== '' && parseInt(val, 10) === ans) { el.classList.add('correct'); correct++; }
        else if (val !== '') { el.classList.add('wrong'); }
      }
      document.getElementById('score').textContent = '得分：' + correct + ' / ' + total;
    }

    function pgA_showAnswers() {
      var all = document.querySelectorAll('.ans-input');
      for (var i = 0; i < all.length; i++) {
        all[i].value = String(answerMap[all[i].id]);
        all[i].classList.remove('correct', 'wrong');
      }
      document.getElementById('score').textContent = '';
    }

    function pgA_newBatch() {
      pgA_renderAll();
    }

    function pgA_buildKeypad() {
      mountExerciseKeypad(document.getElementById('exercise-keypad'), {
        maxNumber: 20,
        hint: '答案在 0～20 之间，直接点对应数字',
        onNumber: pgA_fillValue,
        onClear: pgA_clearDigit
      });
    }

    window.addEventListener('keydown', function (e) {
      var k = (e.key || '').toLowerCase();
      if (k === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) { pgA_newBatch(); }
    });

    pgA_buildKeypad();
    pgA_renderAll();

    window.pgA_buildKeypad = pgA_buildKeypad;
    window.pgA_checkAnswers = pgA_checkAnswers;
    window.pgA_clearDigit = pgA_clearDigit;
    window.pgA_fillValue = pgA_fillValue;
    window.pgA_jumpNext = pgA_jumpNext;
    window.pgA_makeInput = pgA_makeInput;
    window.pgA_makeQuestion = pgA_makeQuestion;
    window.pgA_newBatch = pgA_newBatch;
    window.pgA_rand = pgA_rand;
    window.pgA_renderAll = pgA_renderAll;
    window.pgA_selectBox = pgA_selectBox;
    window.pgA_showAnswers = pgA_showAnswers;
    })(shadowRoot, window);
  }
};
