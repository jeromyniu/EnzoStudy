cells.commutativeAddition = {
  styles: ['shared/lecture.css', 'cells/commutativeAddition/style.css'],
  template: cellTemplates.commutativeAddition,

  mount(shadowRoot, window) {
    const get = name => shadowRoot.getElementById('commutative-' + name);
    const next = get('next');
    const swap = get('swap');
    const swapPanel = get('swap-panel');
    const swapEquation = getEquation('swap');
    const replay = get('replay');
    const step = get('step');
    const maxTotal = 10;
    const examples = [];
    for (let first = 1; first * 2 < maxTotal; first++) {
      for (let second = first + 1; first + second <= maxTotal; second++) {
        examples.push([first, second]);
      }
    }
    let example;
    let round = 0;
    let groups, results, swapOrder;
    let playback;

    function makeSlots(count) {
      return Array.from({ length: count }, () => makeTenCell(window.document));
    }

    function makeGroup(color, label, count) {
      const slots = makeSlots(count);
      get(color).replaceChildren(...slots);
      get(color + '-label').textContent = `${count} 个${label}`;
      return { slots, color, label, count };
    }

    function makeResult(name, order) {
      const total = order[0].count + order[1].count;
      const slots = makeSlots(total);
      get(name + '-frame').replaceChildren(...slots);
      return { order, total, slots, count: get(name + '-count'), ...getEquation(name) };
    }

    function getEquation(name) {
      const equation = get(name + '-equation');
      return {
        addends: [...equation.querySelectorAll('[data-addend]')],
        totalField: equation.querySelector('[data-total]')
      };
    }

    function showCount(result, count) {
      result.count.textContent = `框里有 ${count} 个`;
    }

    function showAddend(addend, group) {
      addend.textContent = group.count;
      addend.dataset.color = group.color;
    }

    function showTotal(field, total) {
      field.textContent = total;
      field.dataset.color = 'total';
    }

    function resetResult(result) {
      result.slots.forEach(slot => slot.replaceChildren());
      for (const addend of result.addends) {
        addend.textContent = '?';
        addend.removeAttribute('data-color');
      }
      result.totalField.textContent = '?';
      result.totalField.removeAttribute('data-color');
      showCount(result, 0);
    }

    function restoreSourceDots() {
      for (const group of groups) {
        for (const slot of group.slots) {
          slot.replaceChildren(makeTenCell(window.document, group.color).firstElementChild);
        }
      }
    }

    function render() {
      const [green, blue] = groups;
      const { total } = results[0];
      const complete = round === results.length;
      step.textContent = [
        `有 ${green.count} 个绿点和 ${blue.count} 个蓝点。合起来有几个？`,
        '接下来先放蓝点，再放绿点。',
        `两个算式的和都是 ${total}。`
      ][round];
      next.setAttribute('aria-label', round === 0 ? '播放第一个算式' : '播放第二个算式');
      next.hidden = complete;
      swap.hidden = !complete;
      for (const button of [next, swap]) {
        button.removeAttribute('aria-disabled');
        button.classList.remove('disabled');
      }
      replay.hidden = round === 0;
      get('arrow').hidden = round === 0;
    }

    function stopPlayback() {
      playback?.abort();
      playback = null;
    }

    function resetDemo() {
      round = 0;
      swapOrder = groups;
      swapPanel.hidden = true;
      results.forEach(resetResult);
      restoreSourceDots();
      render();
    }

    function loadExample() {
      stopPlayback();
      const choices = examples.filter(pair => pair !== example);
      example = choices[Math.floor(Math.random() * choices.length)];
      const [first, second] = example;
      const green = makeGroup('green', '绿点', first);
      const blue = makeGroup('blue', '蓝点', second);
      groups = [green, blue];
      results = [makeResult('before', groups), makeResult('after', [blue, green])];
      resetDemo();
    }

    async function playAddition(result, signal) {
      let count = 0;
      for (const [index, group] of result.order.entries()) {
        const order = index === 0 ? '先' : '再';
        step.textContent = `${order}把 ${group.count} 个${group.label}放进框里。`;
        const landedSlots = result.slots.slice(count, count + group.count);
        await moveTenFrameGroup(group.slots, landedSlots, signal);
        if (signal.aborted) return;
        count += group.count;
        showCount(result, count);
        const addend = result.addends[index];
        await gatherTenFrameDots(landedSlots, addend, signal);
        if (signal.aborted) return;
        showAddend(addend, group);
      }
      step.textContent = '把框里的所有圆点合起来，填进得数格。';
      await gatherTenFrameDots(result.slots, result.totalField, signal);
      if (signal.aborted) return;
      showTotal(result.totalField, result.total);
    }

    async function playSwap(signal) {
      const [first, second] = swapOrder;
      const [left, right] = swapEquation.addends;
      if (swapPanel.hidden) {
        showAddend(left, first);
        showAddend(right, second);
        showTotal(swapEquation.totalField, results[0].total);
        swapPanel.hidden = false;
      }
      swapPanel.scrollIntoView({ block: 'nearest' });
      step.textContent = '两个加数顺时针换位。';
      await swapTenFrameAddends(left, right, signal);
      if (signal.aborted) return;
      swapOrder = [second, first];
      showAddend(left, second);
      showAddend(right, first);
      await emphasizeTeachingNumber(swapEquation.totalField, signal);
    }

    async function play(button, animation) {
      if (playback) return;
      playback = new window.AbortController();
      const { signal } = playback;
      button.setAttribute('aria-disabled', 'true');
      button.classList.add('disabled');
      replay.hidden = false;

      try {
        await animation(signal);
      } finally {
        if (!signal.aborted) {
          playback = null;
          const focusNextAction = shadowRoot.activeElement === next;
          render();
          if (focusNextAction && next.hidden) swap.focus();
        }
      }
    }

    next.onclick = () => {
      const result = results[round];
      if (!result) return;
      return play(next, async signal => {
        await playAddition(result, signal);
        if (signal.aborted) return;
        round += 1;
        if (round < results.length) restoreSourceDots();
      });
    };

    swap.onclick = () => {
      if (round === results.length) return play(swap, playSwap);
    };

    replay.onclick = () => {
      stopPlayback();
      resetDemo();
      next.focus();
    };

    get('change').onclick = loadExample;

    shadowRoot.host.addEventListener('study-cell-hide', () => {
      if (playback) {
        stopPlayback();
        if (round < results.length) {
          resetResult(results[round]);
          restoreSourceDots();
        }
        render();
      }
    });

    loadExample();
  }
};
