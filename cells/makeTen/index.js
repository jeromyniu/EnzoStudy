cells.makeTen = {
  styles: ['shared/lecture.css'],
  template: cellTemplates.makeTen,
  mount(shadowRoot, window) {
    const ten = id => shadowRoot.getElementById('ten-' + id);
    const frame = shadowRoot.querySelector('.ten-frame');
    const tray = shadowRoot.querySelector('.ten-tray');
    const problems = [];
    let problem;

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

    function makeCell(color) {
      const cell = window.document.createElement('span');
      cell.className = 'ten-cell';
      cell.setAttribute('aria-hidden', 'true');
      if (color) {
        const dot = window.document.createElement('span');
        dot.className = 'ten-dot ' + color;
        cell.appendChild(dot);
      }
      return cell;
    }

    function resetTen() {
      const {first, second} = problem;
      frame.replaceChildren(...Array.from({length:10}, (_, i) => makeCell(i < first ? 'green' : '')));
      tray.replaceChildren(...Array.from({length:second}, () => makeCell('blue')));
      ten('step').textContent = `十格里有 ${first} 个绿点。要从下面的 ${second} 个蓝点里搬几个，才能把十格填满？`;
      ten('total').textContent = `${first} + ${second} = □`;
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
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      for (let i = 0; i < needed; i++) {
        const dot = tray.children[i].firstElementChild;
        const start = dot.getBoundingClientRect();
        frame.children[first + i].appendChild(dot);
        if (!reduce) {
          const end = dot.getBoundingClientRect();
          await dot.animate([
            {transform: 'translate(' + (start.left - end.left) + 'px,' + (start.top - end.top) + 'px)'},
            {transform: 'translate(0,0)'}
          ], {duration: 850, easing: 'ease-in-out'}).finished;
        }
      }
      ten('step').textContent = `从 ${second} 个蓝点里搬了 ${needed} 个，${first} + ${needed} = 10。下面还剩 ${rest} 个，10 加 ${rest} 等于几？`;
      ten('total').textContent = `${first} + ${second} = 10 + ${rest} = □`;
      ten('new').disabled = false;
      ten('reset').disabled = false;
      move.hidden = true;
      move.disabled = false;
      ten('result').hidden = false;
      ten('result').focus();
    }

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
