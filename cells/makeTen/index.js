cells.makeTen = {
  styles: ['shared/lecture.css', 'cells/makeTen/style.css'],
  template: cellTemplates.makeTen,
  mount(shadowRoot, window) {
    const ten = id => shadowRoot.getElementById('ten-' + id);
    const frame = shadowRoot.querySelector('.ten-frame');
    const tray = shadowRoot.querySelector('.ten-tray');
    const problems = [];
    let problem, playback;

    for (let first = 6; first <= 9; first++) {
      for (let second = 11 - first; second <= 5; second++) {
        problems.push({first, second, needed: 10 - first, rest: first + second - 10});
      }
    }

    function newProblem() {
      const choices = problems.filter(item => item !== problem);
      problem = choices[Math.floor(Math.random() * choices.length)];
      resetTen();
    }

    function resetTen() {
      const {first, second} = problem;
      frame.replaceChildren(...Array.from({length:10}, (_, i) => makeTenCell(window.document, i < first ? 'green' : '')));
      tray.replaceChildren(...Array.from({length:second}, () => makeTenCell(window.document, 'blue')));
      ten('step').textContent = `十格里有 ${first} 个绿点。要从下面的 ${second} 个蓝点里搬几个，才能把十格填满？`;
      ten('total').innerHTML = `${first} + ${second} = <span class="ten-unknown">？</span>`;
      ten('move').hidden = false;
      ten('result').hidden = true;
    }

    async function moveDots() {
      const move = ten('move');
      const {first, second, needed, rest} = problem;
      if (move.disabled || move.hidden) return;
      move.disabled = true;
      ten('new').disabled = true;
      ten('reset').disabled = true;
      playback = new AbortController();
      const {signal} = playback;
      try {
        for (let i = 0; i < needed; i++) {
          const dot = tray.children[i].firstElementChild;
          await moveTenDot(dot, frame.children[first + i], undefined, signal);
          if (signal.aborted) return;
        }
      } finally {
        playback = null;
        ten('new').disabled = ten('reset').disabled = move.disabled = false;
        if (signal.aborted) resetTen();
      }
      ten('step').textContent = `从 ${second} 个蓝点里搬了 ${needed} 个，${first} + ${needed} = 10。下面还剩 ${rest} 个，10 加 ${rest} 等于几？`;
      ten('total').innerHTML = `${first} + ${second} = 10 + ${rest} = <span class="ten-unknown">？</span>`;
      move.hidden = true;
      ten('result').hidden = false;
      ten('result').focus();
    }

    shadowRoot.host.addEventListener('study-cell-hide', () => playback?.abort());
    ten('move').onclick = moveDots;
    ten('result').onclick = () => {
      const {first, second, needed, rest} = problem;
      ten('step').textContent = `把 ${second} 分成 ${needed} 和 ${rest}。先用 ${needed} 凑成 10，再加剩下的 ${rest}。`;
      ten('total').textContent = `${first} + ${second} = (${first} + ${needed}) + ${rest} = ${first + second}`;
      ten('result').hidden = true;
      ten('reset').focus();
    };
    ten('reset').onclick = () => {
      resetTen();
      ten('move').focus();
    };
    ten('new').onclick = newProblem;
    newProblem();
  }
};
