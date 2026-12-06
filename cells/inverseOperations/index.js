cells.inverseOperations = {
  styles: ['shared/lecture.css', 'shared/number-bond.css', 'cells/inverseOperations/style.css'],
  template: cellTemplates.inverseOperations,

  mount(shadowRoot, window) {
    const { ownerDocument: document } = shadowRoot;
    const step = shadowRoot.getElementById('inverse-step');
    const next = shadowRoot.getElementById('inverse-next');
    const play = shadowRoot.getElementById('inverse-play');
    const [whole, leftPart, rightPart] = shadowRoot.querySelectorAll('.number-bond-number');
    const wholeDots = shadowRoot.getElementById('inverse-whole-dots');
    const leftDots = shadowRoot.getElementById('inverse-left-dots');
    const rightDots = shadowRoot.getElementById('inverse-right-dots');
    const equations = shadowRoot.getElementById('inverse-equations');

    equations.innerHTML = ['+', '−', '+', '−'].map(operator => {
      const slot = '<span class="inverse-slot"></span>';
      return `<li class="inverse-equation">${slot}<span>${operator}</span>${slot}<span>=</span>${slot}</li>`;
    }).join('');
    const rows = Array.from(equations.children, row => Array.from(row.querySelectorAll('.inverse-slot')));
    const [firstAddend, secondAddend, firstSum] = rows[0];
    const [swappedFirst, swappedSecond, swappedSum] = rows[2];
    const sources = [
      [leftPart, rightPart, whole],
      [firstSum, firstAddend, secondAddend],
      [rightPart, leftPart, whole],
      [swappedSum, swappedFirst, swappedSecond]
    ];
    const slots = [leftPart, rightPart, ...rows.flat()];
    const stepCount = 1 + rows.length;

    const examples = [];
    for (let total = 3; total <= 10; total++) {
      for (let smaller = 1; smaller * 2 < total; smaller++) {
        examples.push([smaller, total - smaller]);
      }
    }
    let example;
    let remaining = [];
    let board;
    let completedSteps = 0;
    let playback;

    function makePartDots(tray, count) {
      const cells = Array.from({ length: count }, () => makeTenCell(document));
      tray.style.setProperty('--inverse-dot-columns', count > 6 ? 5 : count);
      tray.replaceChildren(...cells);
      return cells;
    }

    function resetBoard() {
      const [left, right] = example;
      const total = left + right;
      const wholeCells = Array.from({ length: 10 }, (_, index) => {
        if (index >= total) return makeTenCell(document);
        return makeTenCell(document, index < left ? 'green' : 'blue');
      });
      const leftCells = makePartDots(leftDots, left);
      const rightCells = makePartDots(rightDots, right);
      wholeDots.replaceChildren(...wholeCells);
      whole.textContent = total;
      step.textContent = `先看圆点，一共有 ${total} 个。`;
      for (const slot of slots) {
        slot.textContent = '';
        slot.removeAttribute('data-filled');
        slot.setAttribute('role', 'img');
        slot.setAttribute('aria-label', '空格');
      }
      return { wholeCells, leftCells, rightCells };
    }

    function fillSlot(slot, value) {
      slot.textContent = value;
      slot.setAttribute('data-filled', '');
      slot.removeAttribute('role');
      slot.removeAttribute('aria-label');
    }

    async function splitDots({ wholeCells, leftCells, rightCells }, signal) {
      const [left, right] = example;
      step.textContent = `把 ${left} 个圆点移到左边。`;
      await moveNumberBondDots(wholeCells.slice(0, left), leftCells, signal);
      if (signal.aborted) return;
      fillSlot(leftPart, left);

      step.textContent = `把剩下的 ${right} 个圆点移到右边。`;
      await moveNumberBondDots(wholeCells.slice(left, left + right), rightCells, signal);
      if (signal.aborted) return;
      fillSlot(rightPart, right);
      step.textContent = `${left + right} 可以分成 ${left} 和 ${right}。`;
    }

    async function deriveEquation(rowIndex, signal) {
      const [left, right] = example;
      const explanations = [
        `${left + right} 可以分成 ${left} 和 ${right}。把两部分加起来。`,
        `用第一道加法里的总数减去 ${left}。`,
        `从分成图先取 ${right}，再取 ${left}，合起来还是 ${left + right}。`,
        `用第二道加法里的总数减去 ${right}。`
      ];
      step.textContent = explanations[rowIndex];
      for (const [index, slot] of rows[rowIndex].entries()) {
        const source = sources[rowIndex][index];
        await flyNumberBondValue(source, slot, signal);
        if (signal.aborted) return;
        fillSlot(slot, source.textContent);
      }
    }

    function setPlaying(playing) {
      for (const button of [next, play]) {
        button.classList.toggle('disabled', playing);
        button.setAttribute('aria-disabled', String(playing));
      }
    }

    function cancelPlayback() {
      playback?.abort();
      playback = null;
      setPlaying(false);
    }

    function showExample() {
      cancelPlayback();
      board = resetBoard();
      completedSteps = 0;
      next.textContent = '下一步';
      play.textContent = '连续播放';
    }

    async function playSteps(count) {
      if (playback) return;
      if (completedSteps === stepCount) showExample();
      const end = Math.min(completedSteps + count, stepCount);
      playback = new window.AbortController();
      const { signal } = playback;
      setPlaying(true);

      try {
        while (completedSteps < end) {
          if (completedSteps === 0) {
            await splitDots(board, signal);
          } else {
            await deriveEquation(completedSteps - 1, signal);
          }
          if (signal.aborted) return;
          completedSteps++;
        }
        if (completedSteps === stepCount) {
          step.textContent = '两部分相加得总数，总数减去一部分就得另一部分。';
          next.textContent = '从头看';
          play.textContent = '连续重播';
        }
      } finally {
        if (!signal.aborted) cancelPlayback();
      }
    }

    next.onclick = () => playSteps(1);
    play.onclick = () => playSteps(stepCount);

    function chooseExample() {
      if (!remaining.length) remaining = examples.slice();
      const choices = remaining.filter(pair => !example || !pair.every(part => example.includes(part)));
      const pair = choices[Math.floor(Math.random() * choices.length)];
      remaining.splice(remaining.indexOf(pair), 1);
      const [smaller, larger] = pair;
      example = Math.random() < 0.5 ? [smaller, larger] : [larger, smaller];
      showExample();
    }

    shadowRoot.getElementById('inverse-new').onclick = chooseExample;

    shadowRoot.host.addEventListener('study-cell-hide', () => {
      if (playback) showExample();
    });

    chooseExample();
  }
};
