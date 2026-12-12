cells.subtractTen = {
  styles: ['shared/lecture.css', 'cells/subtractTen/style.css'],
  template: cellTemplates.subtractTen,

  mount(shadowRoot, window) {
    const get = id => shadowRoot.getElementById('subtract-' + id);
    const frame = get('frame');
    const outside = get('outside');
    const removed = get('removed');
    const move = get('move');
    const reset = get('reset');
    const next = get('new');
    const problems = [];
    let problem, stage, playback;

    for (let extra = 1; extra <= 5; extra++) {
      for (let subtract = extra + 1; subtract <= 9; subtract++) {
        problems.push({extra, subtract});
      }
    }

    function fill(container, count, color) {
      container.replaceChildren(...Array.from({length: count}, () => makeTenCell(window.document, color)));
    }

    function labelCounts(inside, extra, taken) {
      frame.setAttribute('aria-label', `十格框里有 ${inside} 个圆点`);
      outside.setAttribute('aria-label', `十格框外有 ${extra} 个圆点`);
      const progress = `已拿走 ${taken} / ${problem.subtract} 个`;
      get('removed-label').textContent = '拿走的圆点 · ' + progress;
      removed.setAttribute('aria-label', progress);
    }

    function resetProblem() {
      const {extra, subtract} = problem;
      stage = 0;
      fill(frame, 10, 'green');
      fill(outside, extra, 'blue');
      fill(removed, subtract);
      labelCounts(10, extra, 0);
      get('step').textContent = `一共有 ${10 + extra} 个圆点。要拿走 ${subtract} 个，先拿走框外的几个，就会剩下 10 个？`;
      get('total').innerHTML = `${10 + extra} − ${subtract} = <span class="ten-unknown">？</span>`;
      move.textContent = `先拿走 ${extra} 个`;
      move.hidden = false;
    }

    function newProblem() {
      const choices = problems.filter(item => item !== problem);
      problem = choices[Math.floor(Math.random() * choices.length)];
      resetProblem();
    }

    async function takeDots() {
      if (move.disabled || move.hidden) return;
      const {extra, subtract} = problem;
      const rest = subtract - extra;
      move.disabled = reset.disabled = next.disabled = true;
      playback = new AbortController();
      const {signal} = playback;
      try {
        if (stage === 0) {
          for (let i = 0; i < extra; i++) {
            await moveTenDot(outside.children[i].firstElementChild, removed.children[i], undefined, signal);
            if (signal.aborted) return;
            labelCounts(10, extra - i - 1, i + 1);
          }
          get('step').textContent = `拿走 ${extra} 个后，正好剩 10 个。一共要拿走 ${subtract} 个，还要拿走几个？`;
          get('total').innerHTML = `${10 + extra} − ${subtract} = 10 − ${rest} = <span class="ten-unknown">？</span>`;
          move.textContent = `再拿走 ${rest} 个`;
          stage = 1;
        } else {
          for (let i = 0; i < rest; i++) {
            await moveTenDot(frame.children[9 - i].firstElementChild, removed.children[extra + i], undefined, signal);
            if (signal.aborted) return;
            labelCounts(9 - i, 0, extra + i + 1);
          }
          get('step').textContent = `把 ${subtract} 分成 ${extra} 和 ${rest}。先拿走 ${extra} 个减到 10，再拿走 ${rest} 个，还剩 ${10 - rest} 个。`;
          get('total').textContent = `${10 + extra} − ${subtract} = 10 − ${rest} = ${10 - rest}`;
          move.hidden = true;
        }
      } finally {
        playback = null;
        if (signal.aborted) resetProblem();
        move.disabled = reset.disabled = next.disabled = false;
        if (!shadowRoot.host.hidden) (move.hidden ? reset : move).focus();
      }
    }

    shadowRoot.host.addEventListener('study-cell-hide', () => playback?.abort());
    move.onclick = takeDots;
    reset.onclick = resetProblem;
    next.onclick = newProblem;
    newProblem();
  }
};
