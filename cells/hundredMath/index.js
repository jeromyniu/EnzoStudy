cells.hundredMath = {
  styles: ['shared/lecture.css', 'shared/place-tray.css', 'shared/drag-move.css', 'cells/hundredMath/style.css'],
  template: cellTemplates.hundredMath,
  mount(root) {
    const board = root.querySelector('.hundred-board');
    const examples = root.querySelector('.examples');
    const total = root.getElementById('hundred-total');
    const go = root.getElementById('hundred-go');
    const next = root.getElementById('hundred-next');
    const previousGroups = [];
    let level = 0, group, index, steps, current, moved, motion;

    const expression = ([a, b]) => a + (b > 0 ? ' + ' : ' − ') + Math.abs(b);

    function pieces(unit, count, state = '', interactive = false) {
      if (!count) return '';
      const tens = unit === 'ten';
      const shape = tens
        ? `<span class="place-tray">${'<span class="ten-dot green"></span>'.repeat(10)}<span class="place-outline"></span></span>`
        : '<span class="ten-dot blue"></span>';
      const slot = interactive
        ? `<button type="button" class="piece" data-drag aria-label="移动 1 个${tens ? '十' : '一'}">${shape}</button>`
        : `<span class="piece">${shape}</span>`;
      return `<span class="pieces ${tens ? 'bundles' : 'dots'} ${state}" style="--columns:${Math.min(tens ? 3 : 5, count)}" ${interactive ? '' : 'aria-hidden="true"'}>${slot.repeat(count)}</span>`;
    }

    function movable(unit, amount, step) {
      if (step.exchange) {
        return `<button type="button" class="move-group" data-drag aria-label="${step.label}">${pieces(unit, amount, 'source')}</button>`;
      }
      return `<div class="move-group">${pieces(unit, amount, 'source', true)}</div>`;
    }

    function placeLabel(place, count) {
      if (place === 'one' && count >= 10) return count + ' 个一';
      return (place === 'ten' ? '十位' : '个位') + '　' + count;
    }

    function area(place, count, step) {
      const {from, to} = step;
      const unit = place;
      const source = from === place;
      const target = to === place;
      const amount = target && from === 'ten' && to === 'one' ? 10 :
        target && from === 'one' && to === 'ten' ? 1 : step.count;
      const resting = count - (source ? amount : 0);
      // 相同单位共用网格，落点与原有圆点连续排列。拆十时保留整组落点。
      const grid = target && (place === 'ten' || (place === 'one' && !step.exchange))
        ? `class="math-pieces pieces ${unit === 'ten' ? 'bundles' : 'dots'}" style="--columns:${Math.min(unit === 'ten' ? 3 : 5, resting + amount)}"`
        : 'class="math-pieces"';
      return `<div class="math-zone ${place}" role="group" aria-label="${placeLabel(place, count)}" ${target ? 'data-drop' : ''}>
        <div ${grid}>
          ${pieces(unit, resting)}
          ${source ? movable(unit, amount, step) : ''}
          ${target ? pieces(unit, amount, 'target') : ''}
        </div>
      </div>`;
    }

    // 先看完整算式。每个数单独一排，不预选要拆的十，也不画搬移落点。
    function operand(n, sign = '') {
      const state = sign === '−' ? 'vacant' : '';
      return `<div class="row-value">${sign}${n}</div>
        <div class="math-zone operand ${sign ? 'pending' : ''}" role="group" aria-label="${sign}${n}">
          ${pieces('ten', Math.floor(n / 10), state)}${pieces('one', n % 10, state)}
        </div>`;
    }

    // 加法下排显示剩余加数，减法下排固定显示减数，按个位、十位依次填满。
    function twoRows(a, b, step) {
      const value = step.tens * 10 + step.ones;
      const lower = b < 0 ? -b : a + b - value;
      const active = step.from === 'tray' ? step.to : step.to === 'tray' ? step.from : null;
      function pending(unit, count) {
        const add = active === unit && b > 0;
        const remove = active === unit && b < 0;
        const empty = b < 0 && step.from && (unit === 'ten' || step.exchange || active === 'one');
        const state = remove ? 'target' : empty ? 'vacant' : '';
        return `<div class="math-zone tray pending" data-unit="${unit}" role="group" aria-label="${placeLabel(unit, count)}"
          ${remove ? 'data-drop' : ''}>
          ${add ? movable(unit, count, step) : pieces(unit, count, state)}
        </div>`;
      }
      return `<div class="row-value">${value}</div>
        ${area('ten', step.tens, step)}${area('one', step.ones, step)}
        <div class="row-value tray"><strong>${b > 0 ? '＋' : '−'}</strong><span>${lower}</span></div>
        ${pending('ten', Math.floor(lower / 10))}${pending('one', lower % 10)}`;
    }

    function vertical(a, b, step) {
      const exchange = steps.slice(0, Math.max(0, current)).some(s => s.from !== 'tray' && s.to !== 'tray');
      const sign = b > 0 ? '+' : '−';
      const row = (op, t, u, extra = '') =>
        `<div class="math-line ${extra}"><span>${op}</span><b>${t}</b><b>${u}</b></div>`;
      const unitsDone = !step.from || (step.from === 'ten' && step.to === 'tray') ||
        (step.from === 'tray' && step.to === 'ten');
      return `<div class="vertical-math" aria-label="竖式">
        ${row('', '十', '个', 'place-label')}
        ${row('', exchange ? sign + '1' : '', exchange && b < 0 ? '+10' : '', 'carry-note')}
        ${row('', Math.floor(a / 10), a % 10)}
        ${row(sign, Math.floor(Math.abs(b) / 10), Math.abs(b) % 10)}
        ${row('', step.from ? '？' : step.tens, unitsDone ? step.ones : '？', 'result-line')}
      </div>`;
    }

    function showProgress(step) {
      if (step.exchange) {
        go.textContent = '▶ ' + step.label;
        return;
      }
      const add = step.from === 'tray';
      const place = add ? step.to : step.from;
      const count = (place === 'ten' ? step.tens : step.ones) + (add ? moved : -moved);
      board.querySelector('.' + place).setAttribute('aria-label', placeLabel(place, count));
      const valueLabel = board.querySelector('.row-value');
      if (valueLabel) {
        const [a, b] = group[index];
        const value = step.tens * 10 + step.ones + (add ? moved : -moved) * (place === 'ten' ? 10 : 1);
        valueLabel.textContent = value;
        if (add) board.querySelector('.row-value span').textContent = a + b - value;
        board.querySelector(`.pending[data-unit="${place}"]`).setAttribute('aria-label', placeLabel(place, step.count - moved));
      }
      go.textContent = '▶ ' + step.label(step.count - moved);
    }

    function showEquation(a, b, step) {
      if (level !== 1 || Math.abs(b) < 10 || !step.from) {
        total.textContent = expression(group[index]) + ' = ' + (step.from ? '？' : a + b);
        return;
      }
      // 个位换算完成后保留个位答案，接着看十位。
      const tens = !step.exchange && (step.from === 'ten' || step.to === 'ten');
      const digits = n => {
        const t = Math.floor(n / 10), u = n % 10;
        return tens ? `<u>${t}</u>${u}` : `${t}<u>${u}</u>`;
      };
      const answer = tens ? '?' + step.ones : '??';
      total.innerHTML = `${digits(a)} ${b > 0 ? '+' : '−'} ${digits(Math.abs(b))} = ${answer}`;
    }

    function render() {
      moved = 0;
      const preview = current < 0;
      const step = steps[preview ? 0 : current];
      const done = !preview && !step.from;
      const [a, b] = group[index];
      if (preview) total.textContent = expression(group[index]) + ' = ？';
      else showEquation(a, b, step);
      board.classList.toggle('subtract-pair', b < 0);
      const model = preview ? operand(a) + operand(Math.abs(b), b > 0 ? '＋' : '−') : twoRows(a, b, step);
      board.innerHTML = `<div class="place-model">${model}</div>${level === 2 ? vertical(a, b, step) : ''}`;
      // 结束时原位显示完成标记，下一题、重置和换题按钮不重排。
      go.disabled = done;
      go.classList.toggle('ui-button--primary', !done);
      if (done) {
        go.textContent = '✓';
        go.setAttribute('aria-label', '本题完成');
      } else {
        go.removeAttribute('aria-label');
        if (preview) go.textContent = '▶ 开始演示';
        else showProgress(step);
      }
      next.classList.toggle('ui-button--primary', done);
    }

    function cancel() {
      drag.cancel();
      motion?.abort();
      motion = null;
    }

    function choose(i) {
      cancel();
      index = i;
      current = -1;
      steps = hundredSteps(...group[index]);
      for (const button of examples.children) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.example) === index));
      }
      render();
    }

    function openGroup(i) {
      level = i;
      group = hundredExamples(i, previousGroups[i]);
      previousGroups[i] = group;
      for (const tab of root.querySelectorAll('[data-level]')) {
        tab.setAttribute('aria-pressed', String(Number(tab.dataset.level) === level));
      }
      examples.classList.toggle('paired', level === 0);
      examples.innerHTML = group.map((item, j) =>
        `<button type="button" class="btn ui-button" data-example="${j}">${expression(item).replaceAll(' ', '')}</button>`).join('');
      choose(0);
    }

    // 和跨十减法一样，手动一次搬一个，演示接着搬完本步剩余的部分。
    async function advance(selected, dropped = false) {
      const step = steps[current];
      if (motion || !step.from || selected?.disabled) return;
      if (!dropped) drag.cancel();
      motion = new AbortController();
      const {signal} = motion;
      const sources = [...board.querySelectorAll('[data-drag]')];
      if (step.to === 'tray') sources.reverse();
      const targets = board.querySelectorAll('.target .piece');
      go.disabled = true;
      for (const source of sources) source.disabled = true;

      for (const source of selected ? [selected] : sources) {
        // 十位整框移动，个位逐颗移动。合十和拆十把整组送到对侧后再换形。
        const token = source.firstElementChild;
        const target = step.exchange && step.to === 'one' ? board.querySelector('.target') : targets[moved];
        if (!dropped) {
          if (step.exchange && level === 1 && Math.abs(group[index][1]) >= 10) {
            await exchangeTenDots(token, target, signal);
          } else {
            await moveTenDot(token, target, undefined, signal);
          }
          if (signal.aborted) return;
        }
        if (step.exchange) break;

        // 保持原槽尺寸，下一颗出发时其余圆点及落点不会挪动。
        if (!dropped) source.appendChild(token);
        source.removeAttribute('data-drag');
        source.classList.add('moved');
        target.classList.add('filled');
        moved++;
        if (moved < step.count) showProgress(step);
      }
      motion = null;
      if (step.exchange || moved === step.count) {
        current++;
        render();
      } else {
        go.disabled = false;
        for (const source of board.querySelectorAll('[data-drag]')) source.disabled = false;
      }
      if (!dropped) {
        const focus = selected && moved ? board.querySelector('[data-drag]') : go.disabled ? next : go;
        focus.focus({preventScroll: true});
      }
    }

    const drag = mountDragMove(root, {
      touchLift: 0,
      canDrop: () => !motion,
      onDrop: source => advance(source, true)
    });
    root.querySelectorAll('[data-level]').forEach((tab, i) => {
      tab.onclick = () => openGroup(i);
    });
    examples.onclick = event => {
      const button = event.target.closest('[data-example]');
      if (button) choose(Number(button.dataset.example));
    };
    board.onclick = event => {
      const source = event.target.closest('[data-drag]') ?? event.target.closest('.move-group')?.querySelector('[data-drag]');
      if (source) advance(source);
    };
    go.onclick = () => {
      if (current < 0) {
        current = 0;
        render();
      } else advance();
    };
    next.onclick = () => {
      if (index + 1 < group.length) choose(index + 1);
      else openGroup(level);
    };
    root.getElementById('hundred-reset').onclick = () => choose(index);
    root.getElementById('hundred-shuffle').onclick = () => openGroup(level);
    root.host.addEventListener('study-cell-hide', () => {
      cancel();
      if (steps) render();
    });
    root.host.addEventListener('study-cell-open', () => openGroup(level));
  }
};
