cells.arithmeticCrossword = {
  styles: ['shared/exercise-keypad.css', 'shared/exercise-answer.css', 'cells/arithmeticCrossword/style.css'],
  template: cellTemplates.arithmeticCrossword,
  mount(root) {
    const document = root.ownerDocument;
    const play = root.querySelector('.crossword-play');
    const board = root.querySelector('.crossword-board');
    const level = root.querySelector('[data-crossword-level]');
    const previous = root.querySelector('[data-crossword-previous]');
    const next = root.querySelector('[data-crossword-next]');
    const refresh = root.querySelector('[data-crossword-refresh]');
    const check = root.querySelector('[data-crossword-check]');
    const feedback = root.querySelector('[data-crossword-feedback]');
    const rounds = arithmeticCrosswordLayouts.map(() => ({
      rows: null,
      entries: new Map(),
      checked: false
    }));
    const answers = mountExerciseAnswers(board, {selectOnBackground: false});
    let levelIndex = 0;

    function clearFeedback() {
      feedback.textContent = '';
      feedback.removeAttribute('data-result');
      for (const tile of board.querySelectorAll('[data-result]')) {
        tile.removeAttribute('data-result');
        tile.setAttribute('aria-label', '等号');
      }
      check.classList.add('ui-button--primary');
      next.classList.remove('ui-button--primary');
    }

    function writeAnswer(value) {
      const input = answers.active;
      if (!input || input.value === value) return;
      const round = rounds[levelIndex];
      if (round.checked) {
        round.checked = false;
        clearFeedback();
      }
      input.value = value;
      round.entries.set(input.dataset.position, value);
    }

    function checkAnswers() {
      const round = rounds[levelIndex];
      round.checked = true;
      const blanks = [...board.querySelectorAll('.ans-input')].filter(input => !input.value);
      if (blanks.length) {
        feedback.textContent = `还有 ${blanks.length} 个空格，填完再检查吧。`;
        blanks[0].focus({preventScroll: true});
        return;
      }

      const values = round.rows.flatMap((row, r) => row.map((tile, c) =>
        tile === '?' ? round.entries.get(`${r},${c}`) : tile));
      let horizontalErrors = 0;
      let verticalErrors = 0;
      for (const {left, right, sum, equals, vertical} of arithmeticCrosswordEquations[levelIndex]) {
        const correct = Number(values[left]) + Number(values[right]) === Number(values[sum]);
        const tile = board.querySelector(`[data-equals="${equals}"]`);
        tile.dataset.result = correct ? 'correct' : 'wrong';
        tile.setAttribute('aria-label', `${vertical ? '竖式' : '横式'}等号，答${correct ? '对' : '错'}`);
        if (!correct) {
          if (vertical) verticalErrors++;
          else horizontalErrors++;
        }
      }
      const errors = [];
      if (horizontalErrors) errors.push(`横式错 ${horizontalErrors} 道`);
      if (verticalErrors) errors.push(`竖式错 ${verticalErrors} 道`);
      if (errors.length) {
        feedback.dataset.result = 'wrong';
        feedback.textContent = errors.join('，') + '。看看虚线框。';
      } else {
        feedback.dataset.result = 'correct';
        feedback.textContent = next.disabled ? '全答对了！最后一关完成！' : '全答对了！可以去下一关了。';
        check.classList.toggle('ui-button--primary', next.disabled);
        next.classList.toggle('ui-button--primary', !next.disabled);
      }
    }

    mountExerciseKeypad(root.querySelector('.keypad'), {
      maxNumber: arithmeticCrosswordMax,
      onNumber: number => writeAnswer(String(number)),
      onClear: () => writeAnswer('')
    });

    // 网页键盘一次输入整个数，实体键盘在同一格中可连续输入两位。
    let firstDigit = '';
    board.addEventListener('focusout', () => { firstDigit = ''; });
    board.addEventListener('click', () => { firstDigit = ''; });
    board.addEventListener('keydown', event => {
      if (!event.target.matches('.ans-input') || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      if (/^[0-9]$/.test(event.key)) {
        const number = firstDigit + event.key;
        const value = Number(number) <= arithmeticCrosswordMax ? number : event.key;
        writeAnswer(value);
        firstDigit = value === '1' || value === '2' ? value : '';
      } else if (event.key === 'Backspace') {
        firstDigit = event.target.value.slice(0, -1);
        writeAnswer(firstDigit);
      } else if (event.key === 'Delete') {
        firstDigit = '';
        writeAnswer('');
      } else {
        return;
      }
      event.preventDefault();
    });

    function renderBoard(status = '') {
      firstDigit = '';
      const round = rounds[levelIndex];
      const rows = round.rows ??= makeArithmeticCrossword(levelIndex);
      const tiles = document.createDocumentFragment();
      play.style.setProperty('--board-columns', rows[0].length);
      play.style.setProperty('--board-rows', rows.length);

      for (const [rowIndex, row] of rows.entries()) {
        for (const [columnIndex, symbol] of row.entries()) {
          if (symbol === '.') continue;
          const tile = document.createElement('div');
          tile.className = 'crossword-tile';
          tile.style.gridArea = `${rowIndex + 1} / ${columnIndex + 1}`;
          if (symbol === '?') {
            const position = `${rowIndex},${columnIndex}`;
            const input = document.createElement('input');
            input.className = 'ans-input';
            input.type = 'text';
            input.readOnly = true;
            input.inputMode = 'none';
            input.dataset.position = position;
            input.value = round.entries.get(position) ?? '';
            input.setAttribute('aria-label', `第 ${rowIndex + 1} 行第 ${columnIndex + 1} 列空格`);
            tile.append(input);
          } else {
            tile.textContent = symbol;
            if (symbol === '=') {
              tile.dataset.equals = rowIndex * row.length + columnIndex;
              tile.setAttribute('role', 'img');
              tile.setAttribute('aria-label', '等号');
            }
            if (['+', '−', '='].includes(symbol)) tile.classList.add('crossword-operator');
          }
          tiles.append(tile);
        }
      }

      answers.select(null);
      board.replaceChildren(tiles);
      const inputs = [...board.querySelectorAll('.ans-input')];
      answers.select(inputs.find(input => input.value === '') ?? inputs[0]);
      level.textContent = `第 ${levelIndex + 1} / ${rounds.length} 关${status}`;
      previous.disabled = levelIndex === 0;
      next.disabled = levelIndex === rounds.length - 1;
      clearFeedback();
      if (round.checked) checkAnswers();
    }

    function changeLevel(offset, button, otherButton) {
      const hadFocus = root.activeElement === button;
      levelIndex += offset;
      renderBoard();
      if (hadFocus && button.disabled) otherButton.focus({ preventScroll: true });
    }

    previous.addEventListener('click', () => changeLevel(-1, previous, next));
    next.addEventListener('click', () => changeLevel(1, next, previous));
    check.addEventListener('click', checkAnswers);
    refresh.addEventListener('click', () => {
      const round = rounds[levelIndex];
      round.rows = makeArithmeticCrossword(levelIndex, round.rows);
      round.entries.clear();
      round.checked = false;
      renderBoard(' · 新题');
    });
    renderBoard();
  }
};
