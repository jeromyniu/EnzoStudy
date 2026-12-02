cells.placeValue = {
  styles: ['shared/lecture.css', 'cells/placeValue/style.css'],
  template: cellTemplates.placeValue,

  mount(shadowRoot, window) {
    const get = id => shadowRoot.getElementById('place-' + id);
    const document = window.document;
    const frame = get('frame');
    const outside = get('outside');
    const move = get('move');
    const reset = get('reset');
    const next = get('new');
    const digits = get('digits');
    const examples = Array.from({length: 20}, (_, i) => i + 10);
    let number = 13;
    let filled = 0;

    function updateCounts() {
      get('frame-label').textContent = '十格框 · ' + filled + ' 个';
      get('outside-label').textContent = '框外 · ' + (number - filled) + ' 个';
    }

    function resetExample() {
      const tens = Math.floor(number / 10);
      filled = 0;
      frame.replaceChildren();
      for (let i = 0; i < tens; i++) {
        const grid = document.createElement('div');
        grid.className = 'ten-frame';
        grid.append(...Array.from({length: 10}, () => makeTenCell(document)));
        frame.appendChild(grid);
      }
      outside.replaceChildren(...Array.from({length: number}, (_, i) =>
        makeTenCell(document, i < tens * 10 ? 'green' : 'blue')));
      get('step').textContent = `一共有 ${number} 个圆点。每 10 个装满一框，最后能装满几框？外面还剩几个？`;
      updateCounts();
      digits.hidden = true;
      move.hidden = false;
      move.textContent = '把 10 个装进框';
    }

    function showDigits(tens, ones) {
      get('frame-label').textContent = `${tens} 个满框 · ${tens} 个十`;
      get('outside-label').textContent = `框外 · ${ones} 个一`;
      get('step').textContent = `${number} 的十位是 ${tens}，表示 ${tens} 个十；个位是 ${ones}，表示 ${ones} 个一。`;
      get('tens-digit').textContent = tens;
      get('ones-digit').textContent = ones;
      get('tens-caption').textContent = `${tens} 个十`;
      get('ones-caption').textContent = `${ones} 个一`;
      digits.hidden = false;
      move.hidden = true;
    }

    move.onclick = async () => {
      if (move.disabled || move.hidden) return;
      move.disabled = reset.disabled = next.disabled = true;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const target = frame.children[filled / 10];
      const end = filled + 10;
      try {
        while (filled < end) {
          await moveTenDot(outside.children[filled].firstElementChild, target.children[filled % 10], reduce, 420);
          filled++;
          updateCounts();
        }
        if (number - filled < 10) {
          showDigits(filled / 10, number - filled);
        } else {
          get('step').textContent = `已经装满 1 框，框外还有 ${number - filled} 个圆点。还能再装满一框吗？`;
          move.textContent = '再装 10 个';
        }
      } finally {
        move.disabled = reset.disabled = next.disabled = false;
        if (!shadowRoot.host.hidden) (move.hidden ? reset : move).focus();
      }
    };

    reset.onclick = () => {
      resetExample();
      move.focus();
    };
    next.onclick = () => {
      const choices = examples.filter(example => example !== number);
      number = choices[Math.floor(Math.random() * choices.length)];
      resetExample();
    };
    resetExample();
  }
};
