// 从题面找一对相邻已知数，直接相减得到往右走一级的变化。
function sequencePlan(items) {
  const known = items.flatMap((value, i) => typeof value === 'number' ? [i] : []);
  const left = known.find(i => known.includes(i + 1));
  if (left === undefined) throw new Error('找规律题需要两个相邻的已知数');
  const right = left + 1;
  const step = items[right] - items[left];
  const filled = new Set(known);
  const moves = [];
  while (filled.size < items.length) {
    // 连续两空从靠近已知数的格子开始，优先从左邻接着数。
    const to = items.findIndex((_, i) => !filled.has(i) && (filled.has(i - 1) || filled.has(i + 1)));
    const from = filled.has(to - 1) ? to - 1 : to + 1;
    moves.push({from, to});
    filled.add(to);
  }
  return {left, right, step, moves};
}

// 讲台独立出题，演示和动手共用当前例题。
function mountSequenceGuide(root, panel = root.querySelector('.lecture-page')) {
  panel.classList.add('seq');
  const get = selector => panel.querySelector(selector);
  const stage = get('.seq-stage');
  const hint = get('.seq-hint');
  const footer = get('footer');
  let controller, replay;
  const auto = get('[data-auto]');
  const manual = get('[data-manual]');
  let timer, pending, mode, restart;
  // 每次只排一个动作。动画落定后，当前步骤才交出下一个可操作的按钮。
  function schedule() {
    clearTimeout(timer);
    get('[data-tap-cue]')?.removeAttribute('data-tap-cue');
    // 两个数都能点时让孩子自己判断，不提示正确选项。
    if (mode === 'manual' && pending) {
      const targets = panel.querySelectorAll('.seq-row button:enabled');
      if (targets.length === 1 && targets[0] === pending.button) {
        const target = targets[0];
        const cue = target.matches('.seq-arrow') ? target.querySelector('span') : target;
        cue.setAttribute('data-tap-cue', '');
      }
    }
    if (mode !== 'auto' || !pending) return;
    const {button, action} = pending;
    timer = setTimeout(() => {
      if (mode === 'auto' && pending?.button === button && !root.host.hidden && button.isConnected) {
        pending = null;
        action();
      }
    }, button.classList.contains('seq-go') ? 1650 : 1100);
  }
  function ready(button, action = () => button.click()) {
    pending = button ? {button, action} : null;
    schedule();
  }
  let pausedAnimations = [];
  function setMode(value) {
    if (value === 'paused') {
      pausedAnimations = panel.getAnimations({subtree:true}).filter(a =>
        a.playState === 'running' && !('transitionProperty' in a));
      pausedAnimations.forEach(a => a.pause());
    } else if (mode === 'paused') {
      pausedAnimations.forEach(a => { if (a.playState === 'paused') a.play(); });
      pausedAnimations = [];
    }
    mode = value;
    auto.textContent = mode === 'auto' ? 'Ⅱ 暂停' : mode === 'paused' ? '▶ 继续演示' :
      mode === 'done' ? '↻ 再演示' : '▶ 自动演示';
    manual.textContent = mode === 'done' ? '自己试一遍' : '自己动手';
    auto.setAttribute('aria-pressed', String(mode === 'auto'));
    manual.setAttribute('aria-pressed', String(mode === 'manual'));
    auto.classList.toggle('ui-button--primary', mode !== 'manual');
    manual.classList.toggle('ui-button--primary', mode === 'manual');
    get('.seq-row').inert = stage.inert = footer.inert = mode === 'auto' || mode === 'paused';
    schedule();
  }
  auto.onclick = () => {
    const finished = mode === 'done';
    setMode(mode === 'auto' ? 'paused' : 'auto');
    if (finished) restart();
  };
  manual.onclick = () => {
    const finished = mode === 'done';
    setMode('manual');
    if (finished) restart();
  };
  function stop() {
    ready(null);
    pausedAnimations = [];
    controller?.abort();
    controller = null;
    replay = null;
  }
  get('[data-replay]').onclick = () => replay?.();
  root.host.addEventListener('study-cell-hide', stop);

  function start(items) {
    setMode('manual');
    const {left, right, step, moves} = sequencePlan(items);
    const first = items[left], second = items[right];
    const gap = Math.abs(step);
    const high = Math.max(first, second);
    const low = Math.min(first, second);
    const blanks = moves.map(move => move.to);
    const values = items.map(v => typeof v === 'number' ? v : null);
    const known = values.flatMap((v, i) => v === null ? [] : [i]);
    const growing = step > 0;
    const sign = n => (n > 0 ? '＋' : '−') + Math.abs(n);
    const level = i => growing ? i : 4 - i;
    const slots = get('.seq-row');
    slots.innerHTML = items.map((_, i) =>
      `<button type="button" class="seq-tile" style="--level:${level(i)}"><b></b></button>`).join('');
    const tiles = [...slots.children];
    const cells = tiles.map(tile => tile.firstChild);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const animate = (fn, ...args) => reduced.matches ? Promise.resolve() : fn(...args);
    const arrows = tiles.slice(1).map((_, i) => {
      const arrow = document.createElement('button');
      arrow.type = 'button';
      arrow.className = 'seq-arrow';
      arrow.style.left = (10 + 20 * i) + '%';
      arrow.style.setProperty('--level', Math.min(level(i), level(i + 1)));
      arrow.innerHTML = '<svg viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden="true"><path/></svg><span></span>';
      // 原题的箭头始终从左指向右。逆运算只在下方算式中进行。
      const start = growing ? 61 : 45, end = growing ? 45 : 61;
      arrow.querySelector('path').setAttribute('d', `M6 ${start} Q50 -34 94 ${end} l1 -13 M94 ${end} l-13 -5`);
      slots.append(arrow);
      return arrow;
    });

    function scene(title, focus, restartScene, showArrows = false) {
      stop();
      controller = new AbortController();
      replay = restartScene;
      get('strong').textContent = title;
      tiles.forEach((tile, i) => {
        tile.disabled = true;
        tile.onclick = null;
        tile.classList.toggle('raised', restartScene !== compare);
        tile.classList.toggle('blank', values[i] === null);
        tile.classList.toggle('active', focus.includes(i));
        tile.classList.toggle('operand', restartScene !== compare && focus.includes(i) && values[i] !== null);
        tile.classList.remove('filled');
        cells[i].textContent = values[i] ?? '?';
      });
      arrows.forEach(arrow => {
        arrow.lastChild.textContent = sign(step);
        arrow.hidden = !showArrows;
        arrow.removeAttribute('aria-label');
        if (showArrows) arrow.setAttribute('aria-label', '向右' + sign(step));
        arrow.disabled = true;
        arrow.onclick = null;
        arrow.classList.remove('current');
      });
      stage.replaceChildren();
      footer.replaceChildren();
      hint.textContent = '';
      return controller.signal;
    }
    function prompt(button, action) {
      button.disabled = false;
      button.onclick = () => {
        ready(null);
        button.disabled = true;
        action();
      };
      ready(button);
      if (mode === 'manual') button.focus({preventScroll:true});
    }
    function next(label, action) {
      footer.innerHTML = '<button type="button" class="btn ui-button ui-button--primary seq-go"></button>';
      footer.firstChild.textContent = label;
      prompt(footer.firstChild, action);
    }
    async function transfer(source, slot, signal) {
      const value = source.textContent;
      await animate(flyTeachingNumber, source, slot, signal, value, {keepSourceColor:true});
      if (signal.aborted) return;
      slot.textContent = value;
      slot.classList.remove('waiting');
      // 颜色跟随来源，逆向移项时也不依赖数字在算式中的位置。
      if (slot.closest('.seq-equation') && source.closest('.operand, .seq-arrow.current')) {
        slot.classList.add('operand');
      }
    }
    function compare() {
      const signal = scene('① 看变化', known, compare);
      hint.textContent = '跳过问号，从左往右看，是上楼梯还是下楼梯？';
      stage.innerHTML = `<div class="seq-rule"></div><div class="seq-choices">
        <button class="seq-compare">上楼梯 ↗</button><button class="seq-compare">下楼梯 ↘</button></div>`;
      const rule = get('.seq-rule');
      const numbers = known.map(i => values[i]);
      const relation = growing ? ' ＜ ' : ' ＞ ';
      rule.textContent = numbers.join('　');
      const choices = [...stage.querySelectorAll('button')];
      ready(choices[growing ? 0 : 1]);
      choices.forEach((button, index) => {
        button.onclick = async () => {
          if ((index === 0) !== growing) {
            const [a, b] = numbers;
            hint.textContent = String(a).length !== String(b).length ? '位数多的数大' :
              Math.floor(a / 10) !== Math.floor(b / 10) ? '先比十位' :
              a >= 10 ? '十位一样，再比个位' : '再看看前两个数';
            rule.textContent = numbers.join(relation);
            return;
          }
          ready(null);
          choices.forEach(b => { b.disabled = true; });
          button.classList.add('more');
          for (const [j, i] of known.entries()) {
            if (signal.aborted) return;
            rule.textContent = numbers.slice(0, j + 1).join(relation);
            hint.textContent = j ? numbers[j] + ' 比 ' + numbers[j-1] + (growing ? ' 大' : ' 小') : '先看 ' + numbers[0];
            tiles.forEach((tile, k) => tile.classList.toggle('active', k === i));
            if (reduced.matches) tiles[i].classList.add('raised');
            else await raiseSequenceTile(tiles[i], signal);
          }
          if (signal.aborted) return;
          hint.textContent = growing ? '往右越来越大，上楼梯' : '往右越来越小，下楼梯';
          tiles.forEach(tile => tile.classList.remove('active'));
          await Promise.all(blanks.map(i => reduced.matches ? tiles[i].classList.add('raised') : raiseSequenceTile(tiles[i], signal)));
          if (!signal.aborted) next('这一级相差几？ →', subtract);
        };
      });
    }
    async function subtract() {
      const signal = scene('② 找差值', [left, right], subtract);
      const question = first + ' 和 ' + second + ' 相差几？';
      hint.textContent = question + '箭头上的问号就是它们的差值';
      const arrow = arrows[left];
      arrow.hidden = false;
      arrow.classList.add('current');
      arrow.lastChild.textContent = '?';
      await animate(drawTeachingWire, arrow.querySelector('path'), signal);
      if (signal.aborted) return;
      hint.textContent = question + '算差值，先点大数';
      stage.innerHTML = '<div class="seq-equation"><b class="waiting">?</b> − <b>?</b> = <b>?</b></div><div class="seq-rule"></div>';
      get('.seq-rule').textContent = '大数 − 小数 = 差值';
      const [a, b, result] = stage.querySelectorAll('b');
      const big = growing ? right : left, small = growing ? left : right;
      tiles[small].disabled = false;
      tiles[small].onclick = () => {
        hint.textContent = high + ' 比 ' + low + ' 大，先点 ' + high;
        get('.seq-rule').textContent = high + ' ＞ ' + low;
      };
      prompt(tiles[big], async () => {
        tiles[small].disabled = true;
        await transfer(cells[big], a, signal);
        if (signal.aborted) return;
        b.classList.add('waiting');
        get('.seq-rule').textContent = '大数 − 小数 = 差值';
        hint.textContent = '再点小数，放在减号后';
        prompt(tiles[small], async () => {
          await transfer(cells[small], b, signal);
          if (signal.aborted) return;
          result.textContent = gap;
          get('.seq-rule').textContent = '';
          hint.textContent = first + ' 和 ' + second + ' 相差 ' + gap;
          await animate(emphasizeTeachingNumber, result, signal);
          if (signal.aborted) return;
          await showSteps(signal, result);
        });
      });
    }
    async function showSteps(signal, result) {
      hint.textContent = '往右走一级，每次' + (growing ? '加 ' : '减 ') + gap;
      // 保留最先算出的标记。其余位置由远到近填，避免移动副本盖住已落位的数字。
      const original = arrows[left].lastChild;
      original.textContent = '';
      await transfer(result, original, signal);
      if (signal.aborted) return;
      original.textContent = sign(step);
      hint.textContent = '每一级都一样，往右都' + (growing ? '加 ' : '减 ') + gap;
      const others = [...arrows.keys()].filter(i => i !== left)
        .sort((a, b) => Math.abs(b - left) - Math.abs(a - left));
      for (const i of others) {
        if (signal.aborted) return;
        const arrow = arrows[i];
        arrow.hidden = false;
        arrow.classList.add('current');
        const label = arrow.lastChild;
        label.textContent = '';
        await animate(drawTeachingWire, arrow.firstChild.firstChild, signal);
        if (signal.aborted) return;
        await transfer(original, label, signal);
        if (signal.aborted) return;
        arrow.classList.remove('current');
      }
      arrows[left].classList.remove('current');
      next('填第一个空 →', () => fill(0));
    }

    function fill(index) {
      const {from, to} = moves[index];
      const delta = (to - from) * step;
      const answer = values[from] + delta;
      values[to] = null;
      const signal = scene('③ 算一算，填空格', [from, to], () => fill(index), true);
      const edge = Math.min(from, to);
      const arrow = arrows[edge];
      arrow.classList.add('current');
      stage.innerHTML = '<div class="seq-equation"><b class="waiting">?</b><b>…</b> = <b>?</b></div><div class="seq-work"></div>';
      const [start, change, result] = stage.querySelectorAll('b');

      // 左边是空格时，先沿题目原来的箭头读出「? − 3 = 60」，再从 60 往回走。
      if (from > to) {
        hint.textContent = '先从左往右看，点空格';
        prompt(tiles[to], async () => {
          await transfer(cells[to], start, signal);
          if (signal.aborted) return;
          hint.textContent = '点箭头，往右走一级，' + (step > 0 ? '加 ' : '减 ') + gap;
          change.classList.add('waiting');
          prompt(arrow, async () => {
            await transfer(arrow.lastChild, change, signal);
            if (signal.aborted) return;
            result.classList.add('waiting');
            hint.textContent = '走到几？点右边的数';
            prompt(tiles[from], async () => {
              await transfer(cells[from], result, signal);
              if (signal.aborted) return;
              hint.textContent = '几' + (step > 0 ? '加 ' : '减 ') + gap + ' 等于 ' + values[from] + '？';
              next('反过来算 ↶', reverseEquation);
            });
          });
        });
      } else {
        hint.textContent = '点 ' + values[from] + '，往右走一级';
        prompt(tiles[from], async () => {
          await transfer(cells[from], start, signal);
          if (signal.aborted) return;
          chooseChange();
        });
      }

      async function reverseEquation() {
        footer.replaceChildren();
        hint.textContent = '从 ' + values[from] + ' 往左走，回到空格';
        change.textContent = '…';
        start.textContent = '';
        await transfer(result, start, signal);
        if (signal.aborted) return;
        result.classList.remove('operand');
        result.textContent = '?';
        hint.textContent = step < 0 ? '往右减了 ' + gap + '，往回算要加回来' : '往右加了 ' + gap + '，往回算要减掉';
        change.textContent = sign(delta);
        await animate(revealTeachingOutlines, [change], signal);
        if (signal.aborted) return;
        askAnswer();
      }

      function chooseChange() {
        hint.textContent = '往右走，' + (delta > 0 ? '加 ' : '减 ') + gap + '，点箭头';
        change.classList.add('waiting');
        prompt(arrow, async () => {
          await transfer(arrow.lastChild, change, signal);
          if (signal.aborted) return;
          askAnswer();
        });
      }

      function askAnswer() {
        hint.textContent = '算一算，填入得数';
        result.classList.add('waiting');
        const work = get('.seq-work');
        work.innerHTML = '<div class="keypad"></div>';
        const {source, target} = createExerciseInputChannel();
        const keypad = mountExerciseKeypad(work.firstChild, {source});
        let digits = '';
        ready(work, finish);
        if (mode === 'manual') work.querySelector('button').focus({preventScroll:true});
        panel.addEventListener('keydown', e => {
          if (mode === 'manual' && pending?.button === work && !e.ctrlKey && !e.metaKey && !e.altKey) keypad.onKeyDown(e);
        }, {signal});
        target.onAction(action => {
          if (mode !== 'manual' || pending?.button !== work) return;
          if (action.type === 'backspace') digits = digits.slice(0, -1);
          else digits = (result.hasAttribute('aria-invalid') ? '' : digits) + action.value;
          result.textContent = digits || '?';
          if (digits === String(answer)) finish();
          else if (!String(answer).startsWith(digits)) {
            hint.textContent = '再试试，从 ' + values[from] + (delta > 0 ? ' 加 ' : ' 减 ') + gap;
            result.setAttribute('aria-invalid','true');
          } else {
            result.removeAttribute('aria-invalid');
            hint.textContent = '算一算，填入得数';
          }
        });
      }
      async function finish() {
        ready(null);
        get('.seq-work').replaceChildren();
        result.className = 'answer';
        result.removeAttribute('aria-invalid');
        result.textContent = answer;
        hint.textContent = '把 ' + answer + ' 送进空格';
        await transfer(result, cells[to], signal);
        if (signal.aborted) return;
        values[to] = answer;
        tiles[to].classList.remove('blank');
        tiles[to].classList.add('filled');
        hint.textContent = '第 ' + (to + 1) + ' 格填 ' + answer + ' ✓';
        if (index + 1 < moves.length) {
          next('下一个空 →', () => fill(index + 1));
        } else {
          setMode('done');
          replay = restart;
          footer.textContent = '两个空都填好了 ✓';
        }
      }
    }
    restart = () => {
      if (mode === 'done') setMode('auto');
      blanks.forEach(i => { values[i] = null; });
      compare();
    };
    compare();
  }
  return {start, stop};
}

function sequenceTemplate({showNext = true} = {}) {
  return lectureTemplate('找规律填数字', {
    content: `<header><strong></strong></header>
      <div class="seq-row"></div><div class="seq-hint" role="status"></div>
      <div class="seq-stage"></div><footer></footer>`,
    actions: `
      <button type="button" class="btn ui-button" data-auto>▶ 自动演示</button>
      <button type="button" class="btn ui-button" data-manual>自己动手</button>
      <button type="button" class="btn ui-button" data-replay>↻ 重看</button>
      ${showNext ? '<button type="button" class="btn ui-button" data-next>下一题 →</button>' : ''}`
  });
}

pageTypes.sequence = (config, content) => ({
  styles: ['shared/exercise-keypad.css', 'shared/lecture.css', 'shared/pages/sequence.css'],
  template: sequenceTemplate(),
  mount(root) {
    const guide = mountSequenceGuide(root);
    const next = root.querySelector('[data-next]');
    let batch = [], current;
    function show() {
      guide.start(current);
    }
    next.onclick = () => {
      if (!batch.length) batch = content.questions();
      current = batch.pop();
      show();
    };
    root.host.addEventListener('study-cell-open', () => current ? show() : next.click());
  }
});
