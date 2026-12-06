cells.inverseOperations = {
  styles: ['shared/lecture.css', 'cells/inverseOperations/style.css'],
  template: cellTemplates.inverseOperations,

  mount(shadowRoot, window) {
    const document = window.document;
    const get = name => shadowRoot.getElementById('inverse-' + name);
    const next = get('next');
    const replay = get('replay');
    const step = get('step');
    const equation = get('equation');

    function makeTray(name, label, count, columns) {
      const slots = Array.from({ length: count }, () => makeTenCell(document));
      const container = get(name);
      container.style.setProperty('--inverse-columns', columns);
      container.replaceChildren(...slots);
      return { slots, label, heading: get(name + '-label') };
    }

    function makeGroup(color, label, count) {
      const tray = makeTray(color, label, count, Math.min(count, 4));
      const dots = Array.from({ length: count }, () => makeTenCell(document, color).firstElementChild);
      return { tray, dots };
    }

    const examples = [];
    for (let first = 1; first < 6; first++) {
      for (let second = first + 1; second <= 6 && first + second <= 10; second++) {
        examples.push([first, second]);
      }
    }
    let example;
    let remaining = [];
    let whole, groups, steps;
    let index = 0;
    let playback;

    function makeSteps(green, blue, facts) {
      const first = green.dots.length;
      const second = blue.dots.length;
      const total = first + second;
      return [
        {
          inside: [green, blue],
          text: `框里一共有 ${total} 个圆点。我们把它们分成两组。`,
          math: `一共 ${total} 个`,
          action: `把 ${total} 个分开`,
          frames: [
            { text: `把 ${first} 个绿点和 ${second} 个蓝点放到框外。`, moves: [[green, green.tray], [blue, blue.tray]] }
          ]
        },
        {
          inside: [],
          text: `${total} 个圆点分成了 ${first} 个和 ${second} 个。把两组合起来，会有几个？`,
          math: `${total} 分成 ${first} 和 ${second}`,
          action: `合起来看 ${first} 加 ${second}`,
          question: `${first} + ${second} = ？`,
          frames: [
            { text: `先放进 ${first} 个绿点。`, moves: [[green, whole]] },
            { text: `框里有 ${first} 个，再放进 ${second} 个蓝点。`, moves: [[blue, whole, first]] }
          ]
        },
        {
          inside: [green, blue],
          text: `先放进 ${first} 个，再放进 ${second} 个，框里一共有 ${total} 个。`,
          math: facts.addBlue,
          action: `从 ${total} 个里拿走 ${second} 个`,
          question: `${total} − ${second} = ？`,
          frames: [
            { text: `从 ${total} 个里拿走刚放进去的 ${second} 个蓝点。`, moves: [[blue, blue.tray]] }
          ]
        },
        {
          inside: [green],
          text: `拿走刚放进去的 ${second} 个，框里又剩下原来的 ${first} 个。`,
          math: facts.subtractBlue,
          action: `换个顺序，看 ${second} 加 ${first}`,
          question: `${second} + ${first} = ？`,
          frames: [
            { text: `把 ${first} 个绿点移到框外，换另一组先进框。`, moves: [[green, green.tray]] },
            { text: `这次先放进 ${second} 个蓝点。`, moves: [[blue, whole]] },
            { text: `框里有 ${second} 个，再放进 ${first} 个绿点。`, moves: [[green, whole, second]] }
          ]
        },
        {
          inside: [blue, green],
          text: `先放进 ${second} 个，再放进 ${first} 个，框里还是 ${total} 个。`,
          math: facts.addGreen,
          action: `从 ${total} 个里拿走 ${first} 个`,
          question: `${total} − ${first} = ？`,
          frames: [
            { text: `从 ${total} 个里拿走刚放进去的 ${first} 个绿点。`, moves: [[green, green.tray]] }
          ]
        },
        {
          inside: [blue],
          text: `拿走刚放进去的 ${first} 个，框里又剩下原来的 ${second} 个。`
        }
      ];
    }

    function resetExample() {
      playback?.abort();
      const [first, second] = example;
      const total = first + second;
      whole = makeTray('whole', '框里', total, total <= 7 ? total : 5);
      const green = makeGroup('green', '框外的绿点', first);
      const blue = makeGroup('blue', '框外的蓝点', second);
      groups = [green, blue];

      const facts = {
        addBlue: `${first} + ${second} = ${total}`,
        subtractBlue: `${total} − ${second} = ${first}`,
        addGreen: `${second} + ${first} = ${total}`,
        subtractGreen: `${total} − ${first} = ${second}`
      };
      get('facts').replaceChildren(...Object.values(facts).map(math => {
        const item = document.createElement('li');
        item.className = 'ten-total';
        item.textContent = math;
        return item;
      }));
      steps = makeSteps(green, blue, facts);
      index = 0;
      render();
    }

    function updateCounts() {
      for (const tray of [whole, ...groups.map(group => group.tray)]) {
        const count = tray.slots.filter(slot => slot.firstElementChild).length;
        tray.heading.textContent = `${tray.label} · ${count} 个`;
      }
    }

    function render() {
      const { inside, text, math, action } = steps[index];
      let offset = 0;
      for (const group of inside) {
        group.dots.forEach(dot => whole.slots[offset++].appendChild(dot));
      }
      for (const group of groups) {
        if (!inside.includes(group)) {
          group.dots.forEach((dot, i) => group.tray.slots[i].appendChild(dot));
        }
      }
      updateCounts();
      step.textContent = text;
      equation.textContent = math || '';
      equation.hidden = !action;
      get('summary').hidden = !!action;
      next.textContent = action || '';
      next.hidden = !action;
      replay.hidden = index === 0;
    }

    next.onclick = async () => {
      const { frames, question } = steps[index];
      if (playback || !frames) return;
      playback = new window.AbortController();
      const { signal } = playback;
      next.disabled = true;
      if (question) equation.textContent = question;
      try {
        for (const { text, moves } of frames) {
          step.textContent = text;
          await Promise.all(moves.flatMap(([group, tray, offset = 0]) =>
            group.dots.map((dot, i) => moveTenDot(dot, tray.slots[offset + i], undefined, signal))));
          if (signal.aborted) return;
          updateCounts();
        }
        index++;
      } finally {
        playback = null;
        next.disabled = false;
        render();
        if (!shadowRoot.host.hidden) (next.hidden ? replay : next).focus();
      }
    };

    replay.onclick = () => {
      index = 0;
      if (playback) {
        playback.abort();
      } else {
        render();
        next.focus();
      }
    };

    function chooseExample() {
      if (!remaining.length) remaining = examples.slice();
      const choices = remaining.filter(pair => pair !== example);
      example = choices[Math.floor(Math.random() * choices.length)];
      remaining.splice(remaining.indexOf(example), 1);
      resetExample();
    }

    get('new').onclick = () => {
      chooseExample();
      if (!playback) next.focus();
    };

    shadowRoot.host.addEventListener('study-cell-hide', () => playback?.abort());
    shadowRoot.host.addEventListener('study-cell-open', chooseExample);
  }
};
