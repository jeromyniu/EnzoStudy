cells.addsub = {
  styles: ['cells/addsub/style.css'],
  template: cellTemplates.addsub,
  mount(shadowRoot, window) {
    (function(document, window){

    var answerMap = {};
    var boxCounter = 0;
    var selectedBox = null;
    var questions = [];

    function pgA_rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

    function pgA_makeQuestion() {
      var a, b, ans, op;
      var r = Math.random();
      if (r < 0.40) {
        // 进位加法（约占 40%）：两个一位数相加，和大于 10
        a = pgA_rand(2, 9);
        b = pgA_rand(11 - a, 9);
        ans = a + b;
        op = '+';
      } else if (r < 0.50) {
        // 不进位加法（约占 10%）：和不超过 10
        a = pgA_rand(1, 9);
        b = pgA_rand(1, 10 - a);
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

    function pgA_makeInput(ans) {
      var id = 'box-' + (boxCounter++);
      answerMap[id] = ans;
      var inp = window.document.createElement('input');
      inp.type = 'text';
      inp.className = 'ans-input';
      inp.id = id;
      inp.readOnly = true;
      inp.setAttribute('inputmode', 'none');
      inp.setAttribute('aria-label', '答案输入框');
      return inp;
    }

    function pgA_renderAll() {
      answerMap = {};
      boxCounter = 0;
      selectedBox = null;
      questions = [];
      var grid = document.getElementById('calcGrid');
      grid.textContent = '';
      for (var i = 0; i < 12; i++) {
        var q = pgA_makeQuestion();
        questions.push(q);
        var item = window.document.createElement('div');
        item.className = 'calc-item';
        var na = window.document.createElement('span'); na.textContent = String(q.a);
        var nop = window.document.createElement('span'); nop.className = 'op'; nop.textContent = q.op;
        var nb = window.document.createElement('span'); nb.textContent = String(q.b);
        var eq = window.document.createElement('span'); eq.className = 'op'; eq.textContent = '=';
        item.appendChild(na);
        item.appendChild(nop);
        item.appendChild(nb);
        item.appendChild(eq);
        var input = pgA_makeInput(q.ans);
        item.onclick = (function (answerInput) {
          return function () {
            answerInput.focus();
            pgA_selectBox(answerInput.id);
          };
        })(input);
        item.appendChild(input);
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
      var keypad = document.getElementById('keypad');
      keypad.textContent = '';
      for (var n = 0; n <= 20; n++) {
        var btn = window.document.createElement('button');
        btn.type = 'button';
        btn.className = 'key';
        btn.textContent = String(n);
        btn.setAttribute('aria-label', '输入 ' + n);
        (function (val) { btn.onclick = function () { pgA_fillValue(val); }; })(n);
        keypad.appendChild(btn);
      }
      var clearBtn = window.document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'key key-clear';
      clearBtn.textContent = '清除这个空格';
      clearBtn.setAttribute('aria-label', '清除');
      clearBtn.onclick = pgA_clearDigit;
      keypad.appendChild(clearBtn);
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
