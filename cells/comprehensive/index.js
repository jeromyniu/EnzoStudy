cells.comprehensive = {
  styles: ['shared/exercise-keypad.css', 'shared/number-bond.css', 'cells/comprehensive/style.css', 'shared/exercise-answer.css'],
  template: cellTemplates.comprehensive,
  mount(root) {
    return mountExerciseBatch(root, {
      keypad: {maxNumber: 18, symbols: ['+', '−', '='], title: '👇 点空格后填数字 / 符号'},
      onMissingSelection: () => alert('请先点选一个空格'),
      scoreColor(correct, total) {
        if (correct === total) return 'var(--success)';
        return correct >= total * 0.7 ? 'var(--warning-text)' : 'var(--text-muted)';
      },
      renderExtras(root, input) {
        root.getElementById('splitGrid').innerHTML = Array.from({length: 6}, () => split(input)).join('');
        root.getElementById('patternGrid').innerHTML = Array.from({length: 6}, () => pattern(input)).join('');
        root.getElementById('visualGrid').innerHTML = Array.from({length: 6}, () => visual(input)).join('');
      }
    });

    function split(input) {
      const total = exerciseRandomInt(3, 10);
      const left = exerciseRandomInt(1, total - 1);
      const hidden = exerciseRandomInt(0, 2);
      const numbers = [total, left, total - left].map((value, index) =>
        index === hidden ? input(value) : numberBondNumber(value));
      return `<div data-exercise-question>${numberBondTemplate(...numbers)}</div>`;
    }

    function pattern(input) {
      const step = exerciseRandomInt(1, 2);
      const start = exerciseRandomInt(0, 10 - 4 * step);
      const blanks = shuffleExerciseItems([0, 1, 2, 3, 4]).slice(0, 2);
      const cells = Array.from({length: 5}, (_, index) => {
        const number = start + index * step;
        return `<div class="cell">${blanks.includes(index) ? input(number) : number}</div>`;
      });
      return `<div class="pattern-row" data-exercise-question="multiple" data-exercise-static-selection>${cells.join('')}</div>`;
    }

    function visual(input) {
      const addition = Math.random() < 0.5;
      const left = exerciseRandomInt(1, 5);
      const right = exerciseRandomInt(1, 5);
      const total = left + right;
      const equation = addition ? [left, '+', right, '=', total] : [total, '−', right, '=', left];
      const dots = '<span class="dot"></span>'.repeat(left);
      const others = (addition ? '<span class="dot"></span>' : '<span class="dot removed"></span>').repeat(right);
      return `<div class="visual-q" data-exercise-question="multiple" data-exercise-question-background>
        <div class="objects">${dots}<span class="gap"></span>${others}</div>
        <div class="brace-line"><span>?</span></div>
        <div class="equation">${equation.map(value => input(value)).join('')}</div>
      </div>`;
    }
  }
};
