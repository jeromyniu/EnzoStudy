// 只根据题面给出的数找规律。没有相邻已知数时，必为「数 □ 数 □ 数」。
function sequencePlan(items) {
  const known = items.flatMap((value, i) => typeof value === 'number' ? [i] : []);
  const left = known.find(i => known.includes(i + 1)) ?? known[0];
  const right = known.find(i => i > left);
  const step = (items[right] - items[left]) / (right - left);
  const filled = new Set(known);
  const moves = [];
  while (filled.size < items.length) {
    // 连续两空从靠近已知数的格子开始，优先从左邻接着数。
    const to = items.findIndex((_, i) => !filled.has(i) && (filled.has(i - 1) || filled.has(i + 1)));
    const from = filled.has(to - 1) ? to - 1 : to + 1;
    const checkFromRight = from < to && known.includes(to + 1);
    moves.push({from, to, check: checkFromRight ? [to + 1, to] : [to, from]});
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
    if (mode !== 'auto' || !pending) return;
    const button = pending;
    timer = setTimeout(() => {
      if (mode === 'auto' && pending === button && !root.host.hidden && button.isConnected) {
        pending = null;
        button.click();
      }
    }, button.classList.contains('seq-go') ? 1650 : 1100);
  }
  function ready(button) {
    pending = button;
    schedule();
  }
  function setMode(value) {
    mode = value;
    auto.textContent = mode === 'auto' ? 'Ⅱ 暂停' : mode === 'paused' ? '▶ 继续演示' :
      mode === 'done' ? '↻ 再演示' : '▶ 自动演示';
    manual.textContent = mode === 'done' ? '自己试一遍' : '自己动手';
    auto.setAttribute('aria-pressed', String(mode === 'auto'));
    manual.setAttribute('aria-pressed', String(mode === 'manual'));
    auto.classList.toggle('ui-button--primary', mode !== 'manual');
    manual.classList.toggle('ui-button--primary', mode === 'manual');
    stage.inert = footer.inert = mode === 'auto' || mode === 'paused';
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
    clearTimeout(timer);
    pending = null;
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
    const split = right - left === 2;
    const difference = Math.abs(second - first);
    const gap = Math.abs(step);
    const high = Math.max(first, second);
    const low = Math.min(first, second);
    const blanks = moves.map(move => move.to);
    const values = items.map(v => typeof v === 'number' ? v : null);
    const slots = get('.seq-row');
    slots.innerHTML = items.map(() => '<b></b>').join('');
    const cells = [...slots.children];

    function scene(title, focus, restart, mask = -1) {
      stop();
      controller = new AbortController();
      replay = restart;
      get('strong').textContent = title;
      cells.forEach((cell, i) => {
        cell.textContent = i === mask ? '?' : values[i] ?? '□';
        delete cell.dataset.arrow;
        cell.className = focus.includes(i) ? 'active' : '';
      });
      stage.replaceChildren();
      footer.replaceChildren();
      hint.textContent = '';
      return controller.signal;
    }
    function next(label, action) {
      footer.innerHTML = '<button type="button" class="btn ui-button ui-button--primary seq-go"></button>';
      const button = footer.firstChild;
      button.textContent = label;
      button.onclick = action;
      ready(button);
      if (mode === 'manual') button.focus({preventScroll: true});
    }
    const growing = second > first;
    const directionText = growing ? '变大 ↗' : '变小 ↘';
    const order = growing ? '后面的数 − 前面的数' : '前面的数 − 后面的数';
    function pair(interactive) {
      const tag = interactive ? 'button' : 'b';
      return `<div class="seq-pair">
        <${tag}><small>前面</small><span>${first}</span></${tag}>
        <div class="seq-trend">→</div>
        <${tag}><small>后面</small><span>${second}</span></${tag}>
      </div>`;
    }
    function compare() {
      const signal = scene('① 看变化', [left, right], compare);
      for (let i = left; i < right; i++) cells[i].dataset.arrow = '→';
      hint.textContent = '从 ' + first + ' 到 ' + second + '，变大还是变小？';
      stage.innerHTML = pair(false) + `<div class="seq-rule"></div>
        <div class="seq-choices"><button class="seq-compare">变大 ↗</button>
        <button class="seq-compare">变小 ↘</button></div>`;
      const buttons = [...stage.querySelectorAll('button')];
      const numbers = [...stage.querySelectorAll('.seq-pair span')];
      revealTeachingOutlines(numbers, signal);
      ready(buttons[growing ? 0 : 1]);
      buttons.forEach((button, i) => {
        button.onclick = () => {
          if ((i === 0) !== growing) {
            const sameTens = high >= 10 && Math.floor(first / 10) === Math.floor(second / 10);
            hint.textContent = sameTens ? '十位一样，从左到右看个位' :
              String(first).length !== String(second).length ? '位数多的数大' :
              high >= 10 ? '先比十位' : '从左到右再看一遍';
            get('.seq-rule').textContent = (sameTens ? first % 10 : first) +
              (growing ? ' ＜ ' : ' ＞ ') + (sameTens ? second % 10 : second);
            emphasizeTeachingNumber(numbers[1], signal);
            return;
          }
          buttons.forEach(b => { b.disabled = true; });
          button.classList.add('more');
          hint.textContent = second + ' 比 ' + first + (growing ? ' 大' : ' 小');
          get('.seq-trend').textContent = growing ? '↗' : '↘';
          get('.seq-rule').textContent = growing ? '后面的数大' : '前面的数大';
          emphasizeTeachingNumber(numbers[growing ? 1 : 0], signal);
          next('谁减谁？ →', subtract);
        };
      });
    }
    function subtract() {
      const signal = scene('② 谁减谁', [left, right], subtract);
      for (let i = left; i < right; i++) cells[i].dataset.arrow = '→';
      stage.innerHTML = pair(true) + `<div class="seq-rule"></div>
        <div class="seq-equation"><b>□</b> − <b>□</b> = <b>?</b></div>`;
      get('.seq-trend').textContent = directionText;
      const parts = stage.querySelectorAll('.seq-equation b');
      const choices = [...stage.querySelectorAll('.seq-pair button')];
      const bigIndex = growing ? 1 : 0;
      const bigSide = growing ? '后面' : '前面';
      hint.textContent = '大数放在减号前，点哪个数？';
      get('.seq-rule').textContent = bigSide + '的数大';
      let placed = 0;
      parts[0].classList.add('waiting');
      ready(choices[bigIndex]);
      choices.forEach((button, i) => {
        button.onclick = async () => {
          if (!placed && i !== bigIndex) {
            hint.textContent = high + ' 比 ' + low + ' 大，先点 ' + high;
            emphasizeTeachingNumber(choices[bigIndex], signal);
            return;
          }
          ready(null);
          choices.forEach(b => { b.disabled = true; });
          button.classList.add('more');
          const slot = parts[placed];
          await flyTeachingNumber(button.querySelector('span'), slot, signal);
          if (signal.aborted) return;
          slot.textContent = i === 0 ? first : second;
          slot.classList.remove('waiting');
          placed++;
          if (placed === 1) {
            hint.textContent = '再点小的数，放在减号后';
            get('.seq-rule').textContent = order;
            parts[1].classList.add('waiting');
            choices[1 - i].disabled = false;
            ready(choices[1 - i]);
            if (mode === 'manual') choices[1 - i].focus({preventScroll: true});
          } else {
            parts[2].textContent = difference;
            if (split) {
              hint.textContent = '走两格，一共相差 ' + difference;
              emphasizeTeachingNumber(parts[2], signal);
              next('一格差几？ →', splitDifference);
              return;
            }
            hint.textContent = '相差 ' + gap + '，每次' + (growing ? '多 ' : '少 ') + gap;
            emphasizeTeachingNumber(parts[2], signal);
            next('伸手指 →', stretch);
          }
        };
      });
    }
    function splitDifference() {
      const signal = scene('② 一格差几', [left, right], splitDifference);
      const change = (growing ? '＋' : '−') + gap;
      hint.textContent = '两格一样长，把 ' + difference + ' 分成一样多的两份';
      stage.innerHTML = `<div class="seq-equation">${difference} ＝ ${gap} ＋ ${gap}</div>
        <div class="seq-split"><b>${first}</b><span>${change} →</span><b>□</b><span>${change} →</span><b>${second}</b></div>
        <div class="seq-rule">每格${growing ? '多' : '少'} ${gap}</div>`;
      revealTeachingOutlines([...stage.querySelectorAll('.seq-split span')], signal);
      next('伸手指 →', stretch);
    }
    // 手掌和指尖共用固定坐标。伸出的数量只在准备阶段改变。
    function hand(raised) {
      return `<div class="seq-hand">
        <svg viewBox="0 0 280 224" aria-hidden="true">
          <path d="M76 213 L76 195 Q50 171 31 146 Q8 115 28 109 Q41 103 67 131
            L67 109 Q67 96 82 96 H232 Q258 96 258 121 V147 Q258 174 226 195 V213 Z"/>
          <rect x="219" y="90" width="40" height="56" rx="20"/>
        </svg>
        ${[0,1,2].map(i => `<button class="seq-finger ${i < raised ? 'up' : ''}"
          style="--x:${67 + i * 51}px;--y:${[25,8,23][i]}px" disabled
          aria-label="第 ${i+1} 根手指"><span>○</span></button>`).join('')}
      </div>`;
    }
    function stretch() {
      const signal = scene('③ 伸手指', [left, right], stretch);
      hint.textContent = '每格差 ' + gap + '，伸出 ' + gap + ' 根手指';
      stage.innerHTML = `<div class="seq-equation">${split ? difference + ' = ' + gap + ' ＋ ' : high + ' − ' + low + ' = '}<b>${gap}</b></div>
        ${hand(0)}<button class="seq-raise">伸一根</button>`;
      const fingers = stage.querySelectorAll('.seq-finger');
      const button = get('.seq-raise');
      let raised = 0;
      ready(button);
      button.onclick = () => {
        const finger = fingers[raised++];
        finger.classList.add('up');
        revealTeachingOutlines([finger], signal);
        button.textContent = '已伸 ' + raised + ' 根' + (raised < gap ? '，再伸一根' : ' ✓');
        if (raised === gap) {
          button.disabled = true;
          hint.textContent = gap + ' 根手指，数 ' + gap + ' 次';
          if (split) next('填第一个空 →', () => walk('fill', 0));
          else next('先数一遍 →', () => walk('demo', 0));
        } else ready(button);
      };
    }

    function walk(phase, index) {
      const demo = phase === 'demo';
      const check = phase === 'check';
      const move = moves[index];
      const [from, to] = demo ? [left, right] : check ? move.check : [move.from, move.to];
      const origin = values[from];
      const backwards = from > to;
      const direction = Math.sign(step) * (backwards ? -1 : 1);
      if (phase === 'fill') values[to] = null;
      const replayWalk = () => walk(phase, index);
      const signal = scene(check ? '⑤ 反过来检查' : demo ? '④ 先数一遍' : '④ 接着数',
        [from, to], replayWalk, check && to === move.to ? to : -1);
      cells[from].dataset.arrow = backwards ? '←' : '→';
      const path = Array.from({length: gap + 1}, (_, i) => origin + direction * i);
      const arrow = direction > 0 ? '往大数 →' : '← 往小数';
      const original = step > 0 ? '＋' : '−';
      const operation = (direction > 0 ? '＋' : '−') + gap;
      const labels = direction > 0 ? path : [...path].reverse();
      stage.innerHTML = `<div class="seq-rule">${backwards ? original + gap + '  ↶  ' : ''}${operation}　${arrow}</div>
        <div class="seq-line">${labels.map(n => `<b data-n="${n}">${n}</b>`).join('')}<i></i></div>
        <div class="seq-ten-change"></div>${hand(gap)}`;
      const ticks = path.map(n => get('[data-n="' + n + '"]'));
      const cursor = get('.seq-line i');
      const fingers = [...stage.querySelectorAll('.seq-finger.up')];
      const change = get('.seq-ten-change');
      let count = 0, busy = false;
      hint.textContent = backwards && !check ? '空格在左边，从 ' + origin + ' 反过来数' :
        origin + ' 是起点，手指还没亮';
      ticks[0].dataset.caption = '起点';
      cursor.style.left = ticks[0].offsetLeft + 'px';
      function prompt() {
        const finger = fingers[count];
        finger.classList.add('ready');
        finger.innerHTML = '<span>○</span><em aria-hidden="true">☝️</em>';
        emphasizeTeachingNumber(finger.querySelector('em'), signal);
        finger.disabled = false;
        ready(finger);
        if (mode === 'manual') finger.focus({preventScroll: true});
      }
      async function advance() {
        if (busy || signal.aborted || count >= gap) return;
        busy = true;
        ready(null);
        const finger = fingers[count];
        finger.disabled = true;
        finger.classList.remove('ready');
        finger.querySelector('em')?.remove();
        const a = path[count], b = path[count + 1];
        hint.textContent = a + (direction > 0 ? ' 再多 1' : ' 再少 1');
        change.replaceChildren();
        if (Math.floor(a / 10) !== Math.floor(b / 10)) {
          const ten = '<span class="seq-ten">' + '<i class="ten-dot"></i>'.repeat(10) + '</span>';
          const loose = '<i class="ten-dot blue"></i>'.repeat(9) + '<i class="ten-dot blue last"></i>';
          change.innerHTML = direction < 0 ? ten + ' → ' + loose : loose + ' → ' + ten;
          hint.textContent = direction < 0 ? a + ' 拆开一组，还是 ' + a : '添 1 个，凑满 10 个';
          const last = change.querySelector('.last');
          const bundle = change.querySelector('.seq-ten');
          if (direction > 0) {
            bundle.style.visibility = 'hidden';
            await revealTeachingOutlines([last], signal);
            if (signal.aborted) return;
            bundle.style.visibility = '';
            await revealTeachingOutlines([bundle], signal);
          } else {
            await revealTeachingOutlines([...change.querySelectorAll('.blue')], signal);
          }
          if (signal.aborted) return;
          if (direction < 0) {
            last.classList.add('removed');
            hint.textContent = '拿走 1 个，还剩 9 个散点';
          }
        }
        await moveSequenceMarker(cursor, ticks[count], ticks[count + 1], signal);
        if (signal.aborted) return;
        count++;
        cursor.style.left = ticks[count].offsetLeft + 'px';
        ticks[count].dataset.caption = ['','①','②','③'][count];
        finger.classList.add('lit');
        finger.firstChild.textContent = b;
        finger.firstChild.classList.toggle('hundred', b === 100);
        finger.setAttribute('aria-label', '第 ' + count + ' 根已亮，' + b);
        hint.textContent = '数到 ' + b + '，亮了 ' + count + ' 根';
        await emphasizeTeachingNumber(finger.firstChild, signal);
        if (signal.aborted) return;
        busy = false;
        if (count < gap) {
          prompt();
          return;
        }
        if (demo) {
          hint.textContent = '全亮了，正好到 ' + b;
          next('填第 ' + (moves[0].to + 1) + ' 格 →', () => walk('fill', 0));
        } else if (check) {
          const expected = values[to];
          if (expected !== b) {
            hint.textContent = b + ' ≠ ' + expected;
            next('再数一遍 ↻', () => walk('fill', index));
            return;
          }
          cells[to].textContent = expected;
          hint.textContent = b + ' ＝ ' + expected + '　✓ 对上了';
          cells[to].classList.add('checked');
          await emphasizeTeachingNumber(cells[to], signal);
          if (signal.aborted) return;
          if (index === 0) next('再检查一个 →', () => walk('check', 1));
          else {
            const played = mode !== 'manual';
            setMode('done');
            replay = restart;
            hint.textContent = '两处都对上了 ✓';
            footer.textContent = played ? '演示结束' : '完成 ✓';
          }
        } else {
          hint.textContent = '手指全亮了，点最后一个数';
          finger.disabled = false;
          finger.classList.add('ready');
          finger.setAttribute('aria-label', '填入 ' + b);
          ready(finger);
          if (mode === 'manual') finger.focus({preventScroll: true});
          finger.onclick = async () => {
            ready(null);
            finger.disabled = true;
            await flyTeachingNumber(finger.firstChild, cells[to], signal);
            if (signal.aborted) return;
            values[to] = b;
            cells[to].textContent = b;
            hint.textContent = origin + (direction > 0 ? ' ＋ ' : ' − ') + gap + ' ＝ ' + b;
            if (index === 0) next('下一个空 →', () => walk('fill', 1));
            else next('反过来检查 ↶', () => walk('check', 0));
          };
        }
      }
      fingers.forEach(finger => { finger.onclick = advance; });
      prompt();
      if (demo) emphasizeTeachingNumber(ticks[0], signal);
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
  styles: ['shared/lecture.css', 'shared/pages/sequence.css'],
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
