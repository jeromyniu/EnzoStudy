cells.twoDigitAddSub = {
  styles: ['shared/lecture.css', 'shared/drag-move.css', 'cells/twoDigitAddSub/style.css'],
  template: cellTemplates.twoDigitAddSub,
  mount(root) {
    const view = root.ownerDocument.defaultView;
    const total = root.getElementById('two-total');
    const board = root.getElementById('two-board');
    const tabs = root.querySelector('.two-tabs');
    const stage = root.getElementById('two-stage');
    const wires = root.getElementById('two-wires');
    const stampsRow = root.querySelector('.two-stamps');
    const stampButtons = [...stampsRow.querySelectorAll('[data-stamp]')];
    const clear = root.getElementById('two-clear');
    const status = root.getElementById('two-status');
    const go = root.getElementById('two-go');
    const next = root.getElementById('two-next');
    const page = root.querySelector('.lecture-page');
    const COLUMNS = ['ten', 'one'];
    const STEPS = ['one', 'ten'];
    const PLACE_NAME = {ten: '十位', one: '个位'};
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const previousProblems = [];
    let group, index, marks, mistakes, stamp, phase, stepIndex, dropped, assigned, computed, placed, inputDrawn, outputDrawn, motion, busy, hintTimer;

    const glyph = place => place === 'ten'
      ? '<span class="stamp-icon bundle" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'
      : '<span class="stamp-icon dot" aria-hidden="true"></span>';
    const currentDigits = () => twoDigitDigits(...group[index]);
    const currentPlace = () => phase === 'step' && stepIndex < STEPS.length ? STEPS[stepIndex] : null;
    const placeStep = place => twoDigitSteps(...group[index]).find(step => step.place === place);
    const rowDone = place => Boolean(computed?.[place]);
    const digitPlaced = place => Boolean(placed?.[place]);
    const expressionLabel = ([a, b]) => `${a} ${b > 0 ? '+' : '−'} ${Math.abs(b)}`;

    const isPlus = () => group[index][1] > 0;
    const digitByKey = key => currentDigits().find(item => item.key === key);
    const isAssigned = (place, key) => assigned?.[place]?.left === key || assigned?.[place]?.right === key;
    const otherSide = side => side === 'left' ? 'right' : 'left';

    // 加法两条来源线可互换；减法仍需按原来的左右顺序。
    function pendingDigit(place, key) {
      if (phase !== 'step' || currentPlace() !== place || computed?.[place]) return false;
      if (isAssigned(place, key)) return false;
      if (isPlus()) return ['left', 'right'].some(side => !dropped?.[place]?.[side]);
      const side = inputPairs(place).find(([item]) => item === key)?.[1];
      return Boolean(side) && !dropped?.[place]?.[side];
    }

    function valueFor(place, side) {
      const key = assigned?.[place]?.[side];
      if (key === 'implicit') return 0;
      if (key) return digitByKey(key)?.value ?? '';
      return '';
    }

    function implicitFor(place, side) {
      const key = assigned?.[place]?.[side];
      if (key === 'implicit') return true;
      if (key) return false;
      return side === 'right' && Boolean(placeStep(place).implicit);
    }

    function announce(text) {
      status.textContent = text;
    }

    function hintStamps() {
      stampsRow.setAttribute('data-hint', '');
      view.clearTimeout(hintTimer);
      hintTimer = view.setTimeout(() => stampsRow.removeAttribute('data-hint'), 900);
    }

    function renderTabs() {
      tabs.innerHTML = group.map((item, i) =>
        `<button type="button" class="btn ui-button two-tab" data-problem="${i}" aria-pressed="${i === index}">${expressionLabel(item)}</button>`).join('');
    }

    function renderExpression() {
      const [a, b] = group[index];
      const abs = Math.abs(b);
      const plus = b > 0;
      const digits = Object.fromEntries(currentDigits().map(digit => [digit.key, digit]));
      const digitHtml = key => {
        const digit = digits[key];
        const marked = marks[key] === digit.place;
        const draggable = pendingDigit(digit.place, key);
        const baseLabel = marked
          ? `${digit.number} 的数字 ${digit.value}，已标为${PLACE_NAME[digit.place]}`
          : `${digit.number} 的数字 ${digit.value}，还没标记`;
        const label = draggable ? `${baseLabel}，拖到下面的${PLACE_NAME[digit.place]}算式` : baseLabel;
        const tag = marked
          ? `<span class="two-tag ${digit.place}"><i aria-hidden="true"></i>${PLACE_NAME[digit.place]}</span>`
          : '';
        return `<span class="two-digit-wrap" data-drop data-digit="${key}">
          <span class="mark-slot">${tag}</span>
          <button type="button" class="two-digit${marked ? ' is-marked ' + digit.place : ''}" data-digit="${key}"${draggable ? ' data-drag' : ''} aria-label="${label}">${digit.value}</button>
        </span>`;
      };
      const resultHtml = ['ten', 'one'].map(place => {
        const done = digitPlaced(place);
        const value = done ? placeStep(place).result : '?';
        return `<span class="result-digit ${place}${done ? ' is-done' : ''}" data-result="${place}" data-drop aria-label="${PLACE_NAME[place]}的得数">${value}</span>`;
      }).join('');
      const done = phase === 'done';
      total.dataset.a = String(a);
      total.dataset.b = String(b);
      total.setAttribute('aria-label', done
        ? `算式 ${a} ${plus ? '加' : '减'} ${abs} 等于 ${a + b}`
        : `算式 ${a} ${plus ? '加' : '减'} ${abs}`);
      const bHtml = abs >= 10 ? digitHtml('b-ten') + digitHtml('b-one') : digitHtml('b-one');
      total.innerHTML = `<span class="two-number">${digitHtml('a-ten')}${digitHtml('a-one')}</span>` +
        `<span class="two-op" aria-hidden="true"> ${plus ? '+' : '−'} </span>` +
        `<span class="two-number">${bHtml}</span>` +
        `<span class="two-op" aria-hidden="true"> = </span>` +
        `<span class="two-result" aria-label="得数">${resultHtml}</span>`;
    }

    function renderStamps() {
      const inMark = phase === 'mark';
      stampsRow.classList.toggle('is-hidden', !inMark);
      for (const button of stampButtons) {
        button.disabled = !inMark;
        button.setAttribute('aria-pressed', String(inMark && stamp === button.dataset.stamp));
      }
      clear.disabled = !inMark || !Object.keys(marks).length;
      if (inMark && stamp) page.dataset.activeStamp = stamp;
      else delete page.dataset.activeStamp;
    }

    function cardHtml(place) {
      const step = placeStep(place);
      const plus = group[index][1] > 0;
      const position = STEPS.indexOf(place);
      const isActive = phase === 'step' && position === stepIndex;
      const filledSide = side => Boolean(dropped?.[place]?.[side]);
      const ready = filledSide('left') && filledSide('right');
      const computedDone = rowDone(place);
      const sign = plus ? '+' : '−';
      const source = side => {
        const classes = ['card-src', side];
        if (!filledSide(side)) classes.push('is-empty');
        if (implicitFor(place, side)) classes.push('is-implicit');
        const value = valueFor(place, side);
        return `<span class="${classes.join(' ')}" data-drop aria-hidden="true">${value === '' ? '' : String(value)}</span>`;
      };
      const resultDraggable = phase === 'step' && computedDone && !digitPlaced(place);
      const label = ready
        ? `${PLACE_NAME[place]}：${step.left} ${plus ? '加' : '减'} ${step.right} 等于 ${computedDone ? step.result : '几'}`
        : `${PLACE_NAME[place]}算式，等待数字`;
      return `<section class="place-card ${place}${isActive ? ' is-active' : ''}${computedDone ? ' is-done' : ''}" data-place="${place}" aria-label="${label}">
        <span class="place-badge">${glyph(place)}<span>${PLACE_NAME[place]}</span></span>
        <div class="card-flow" aria-hidden="true">
          ${source('left')}
          <span class="card-op">${sign}</span>
          ${source('right')}
          <span class="card-op">=</span>
          <span class="card-result" data-drop${resultDraggable ? ' data-drag' : ''}>${computedDone ? step.result : '?'}</span>
        </div>
      </section>`;
    }

    function renderWork() {
      board.dataset.phase = phase;
      board.innerHTML = COLUMNS.map(cardHtml).join('');
    }

    // Fill one slot in place as soon as its digit lands, so the first digit is
    // visible before the next digit starts moving; the implicit 0 of a one-digit
    // second operand appears together with the tens digit.
    function markDropped(place, side, key) {
      assigned[place] = assigned[place] || {};
      dropped[place] = dropped[place] || {};
      assigned[place][side] = key;
      dropped[place][side] = true;
      const absB = Math.abs(group[index][1]);
      if (place === 'ten' && absB < 10) {
        const other = otherSide(side);
        assigned[place][other] = 'implicit';
        dropped[place][other] = true;
      }
      const card = board.querySelector(`.place-card[data-place="${place}"]`);
      if (!card) return;
      const plus = group[index][1] > 0;
      for (const which of ['left', 'right']) {
        if (!dropped[place][which]) continue;
        const slot = card.querySelector(`.card-src.${which}`);
        if (!slot) continue;
        slot.classList.remove('is-empty');
        slot.classList.toggle('is-implicit', assigned[place][which] === 'implicit');
        slot.textContent = String(valueFor(place, which));
      }
      if (dropped[place].left && dropped[place].right) {
        const left = valueFor(place, 'left');
        const right = valueFor(place, 'right');
        card.setAttribute('aria-label', `${PLACE_NAME[place]}：${left} ${plus ? '加' : '减'} ${right} 等于 几`);
      }
    }

    function renderActions() {
      if (phase === 'mark') {
        go.disabled = true;
        go.classList.remove('ui-button--primary');
        go.textContent = '先标数位';
        go.setAttribute('aria-label', '先标出十位和个位');
      } else if (phase === 'step') {
        go.disabled = busy;
        go.classList.toggle('ui-button--primary', !busy);
        go.textContent = busy ? '…' : `▶ 算${PLACE_NAME[currentPlace()]}`;
        go.setAttribute('aria-label', `演示${PLACE_NAME[currentPlace()]}的计算`);
      } else {
        go.disabled = true;
        go.classList.remove('ui-button--primary');
        go.textContent = '✓';
        go.setAttribute('aria-label', '本题完成');
      }
      next.classList.toggle('ui-button--primary', phase === 'done');
    }

    function digitAnchor(key) {
      const element = total.querySelector(`.two-digit[data-digit="${key}"]`);
      if (!element) return null;
      const stageRect = stage.getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      return {x: rect.left + rect.width / 2 - stageRect.left, y: rect.bottom - stageRect.top + 2};
    }

    // Aim each source arrow at the outer edge of its slot, a few pixels above
    // the card border, so the two arrowheads of one card stay apart.
    function cardTileAnchor(place, side) {
      const card = board.querySelector(`.place-card[data-place="${place}"]`);
      const tile = card?.querySelector(`.card-src.${side}`);
      if (!card || !tile) return null;
      const stageRect = stage.getBoundingClientRect();
      const rect = tile.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const inset = Math.min(10, rect.width * 0.2);
      const x = side === 'left' ? rect.left + inset : rect.right - inset;
      return {x: x - stageRect.left, y: cardRect.top - stageRect.top - 6};
    }

    // Start the result arrow above the result slot, not at the card corner, so
    // it never crosses the source arrows landing on the same card.
    function cardResultAnchor(place) {
      const card = board.querySelector(`.place-card[data-place="${place}"]`);
      const tile = card?.querySelector('.card-result');
      if (!card || !tile) return null;
      const stageRect = stage.getBoundingClientRect();
      const rect = tile.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      return {x: rect.left + rect.width / 2 - stageRect.left, y: cardRect.top - stageRect.top - 6};
    }

    function resultAnchor(place) {
      const element = total.querySelector(`.result-digit[data-result="${place}"]`);
      if (!element) return null;
      const stageRect = stage.getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      return {x: rect.left + rect.width / 2 - stageRect.left, y: rect.bottom - stageRect.top + 2};
    }

    // One sweeping curve for both directions, so source arrows and the result
    // arrow share the same shape.
    function wireCurve(start, end) {
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      return {
        c1: {x: start.x + dx * 0.25, y: start.y + dy * 0.65},
        c2: {x: end.x - dx * 0.2, y: end.y - dy * 0.35}
      };
    }

    function wirePathD(start, end) {
      const {c1, c2} = wireCurve(start, end);
      return `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`;
    }

    function inputPairs(place) {
      const tens = place === 'ten';
      const absB = Math.abs(group[index][1]);
      const pairs = [[tens ? 'a-ten' : 'a-one', 'left']];
      if (!(tens && absB < 10)) pairs.push([tens ? 'b-ten' : 'b-one', 'right']);
      return pairs;
    }

    function centerInStage(element) {
      const stageRect = stage.getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      return {x: rect.left + rect.width / 2 - stageRect.left, y: rect.top + rect.height / 2 - stageRect.top};
    }

    function curvePoints(start, end, steps = 24) {
      const {c1, c2} = wireCurve(start, end);
      const points = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        points.push({
          x: u * u * u * start.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * end.x,
          y: u * u * u * start.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * end.y
        });
      }
      return points;
    }

    function outputSpec(place) {
      const start = cardResultAnchor(place);
      const end = resultAnchor(place);
      return start && end ? wirePathD(start, end) : null;
    }

    function addWire(d, place) {
      const halo = root.ownerDocument.createElementNS(SVG_NS, 'path');
      halo.setAttribute('d', d);
      halo.setAttribute('class', 'wire-halo');
      wires.append(halo);
      const wire = root.ownerDocument.createElementNS(SVG_NS, 'path');
      wire.setAttribute('d', d);
      wire.setAttribute('class', `wire ${place}`);
      wire.setAttribute('marker-end', `url(#two-arrow-${place})`);
      wires.append(wire);
      return {halo, wire};
    }

    function clearWires() {
      for (const path of wires.querySelectorAll('path.wire, path.wire-halo')) path.remove();
    }

    function drawWires() {
      clearWires();
      if (!group) return;
      const stageRect = stage.getBoundingClientRect();
      if (!stageRect.width) return;
      wires.setAttribute('viewBox', `0 0 ${Math.round(stageRect.width)} ${Math.round(stageRect.height)}`);
      for (const place of ['one', 'ten']) {
        for (const side of ['left', 'right']) {
          const key = assigned?.[place]?.[side];
          if (!key || key === 'implicit' || !inputDrawn?.[place]?.[side]) continue;
          const start = digitAnchor(key);
          const end = cardTileAnchor(place, side);
          if (start && end) addWire(wirePathD(start, end), place);
        }
        if (outputDrawn?.[place]) {
          const d = outputSpec(place);
          if (d) addWire(d, place);
        }
      }
    }

    function render() {
      renderExpression();
      renderStamps();
      renderWork();
      renderActions();
      drawWires();
    }

    function announceStep() {
      if (phase === 'done') {
        const [a, b] = group[index];
        announce(`算完了：${a} ${b > 0 ? '加' : '减'} ${Math.abs(b)} 等于 ${a + b}`);
        return;
      }
      if (phase !== 'step') return;
      const place = STEPS[stepIndex];
      const step = placeStep(place);
      const plus = group[index][1] > 0;
      announce(`算${PLACE_NAME[place]}：${step.left} ${plus ? '加' : '减'} ${step.right}`);
    }

    function startCalculation() {
      stepIndex = 0;
      dropped = {one: {left: false, right: false}, ten: {left: false, right: false}};
      assigned = {one: {left: null, right: null}, ten: {left: null, right: null}};
      computed = {one: false, ten: false};
      placed = {one: false, ten: false};
      inputDrawn = {one: {left: false, right: false}, ten: {left: false, right: false}};
      outputDrawn = {one: false, ten: false};
      phase = 'step';
      render();
      announceStep();
    }

    function shake(element) {
      if (!element) return;
      element.removeAttribute('data-answer-shake');
      void element.offsetWidth;
      element.setAttribute('data-answer-shake', '');
      element.addEventListener('animationend', () => element.removeAttribute('data-answer-shake'), {once: true});
    }

    function flashWrong(key) {
      shake(total.querySelector(`.two-digit-wrap[data-digit="${key}"]`));
    }

    function stampDigit(key, chosen) {
      if (phase !== 'mark' || !chosen) return false;
      const digits = currentDigits();
      const digit = digits.find(item => item.key === key);
      if (!digit || marks[key]) return false;
      if (digit.place !== chosen) {
        mistakes[key] = (mistakes[key] ?? 0) + 1;
        flashWrong(key);
        announce(mistakes[key] >= 2
          ? `${digit.value} 在${PLACE_NAME[digit.place]}，再试试`
          : `再想一想，${digit.value} 是哪一位`);
        return false;
      }
      marks[key] = chosen;
      mistakes[key] = 0;
      const left = digits.length - Object.keys(marks).length;
      if (!left) {
        startCalculation();
        return true;
      }
      render();
      announce(`${digit.value} 是${PLACE_NAME[chosen]}，还剩 ${left} 个数字`);
      return true;
    }

    async function runPlace(place) {
      if (busy || motion || phase !== 'step' || currentPlace() !== place) return;
      motion = new AbortController();
      busy = true;
      const {signal} = motion;
      const stop = () => {
        if (motion?.signal !== signal) return;
        motion = null;
        busy = false;
        drawWires();
      };
      renderActions();
      for (const [key, canonical] of inputPairs(place)) {
        if (isAssigned(place, key)) continue;
        const side = isPlus() && dropped?.[place]?.[canonical]
          ? otherSide(canonical)
          : canonical;
        const start = digitAnchor(key);
        const end = cardTileAnchor(place, side);
        if (start && end) {
          const {halo, wire} = addWire(wirePathD(start, end), place);
          await Promise.all([drawTeachingWire(halo, signal), drawTeachingWire(wire, signal)]);
          if (signal.aborted) {
            stop();
            return;
          }
          inputDrawn[place][side] = true;
        }
        const source = total.querySelector(`.two-digit[data-digit="${key}"]`);
        const target = board.querySelector(`.place-card[data-place="${place}"] .card-src.${side}`);
        if (source && target) {
          const points = curvePoints(centerInStage(source), centerInStage(target));
          await moveTeachingNumberAlong(points, source, target, stage, signal);
          if (signal.aborted) {
            stop();
            return;
          }
          markDropped(place, side, key);
        }
      }
      inputDrawn[place] = {left: true, right: true};
      computed[place] = true;
      render();
      const output = outputSpec(place);
      if (output) {
        const {halo, wire} = addWire(output, place);
        await Promise.all([drawTeachingWire(halo, signal), drawTeachingWire(wire, signal)]);
        if (signal.aborted) {
          stop();
          return;
        }
      }
      const resultSlot = board.querySelector(`.place-card[data-place="${place}"] .card-result`);
      const targetDigit = total.querySelector(`.result-digit[data-result="${place}"]`);
      if (resultSlot && targetDigit) {
        const points = curvePoints(centerInStage(resultSlot), centerInStage(targetDigit));
        await moveTeachingNumberAlong(points, resultSlot, targetDigit, stage, signal);
        if (signal.aborted) {
          stop();
          return;
        }
      }
      outputDrawn[place] = true;
      placed[place] = true;
      stepIndex++;
      if (stepIndex >= STEPS.length) phase = 'done';
      render();
      const resultDigit = total.querySelector(`.result-digit[data-result="${place}"]`);
      if (resultDigit) await emphasizeTeachingNumber(resultDigit, signal);
      if (signal.aborted) {
        stop();
        return;
      }
      motion = null;
      busy = false;
      render();
      announceStep();
      if (phase === 'done') next.focus({preventScroll: true});
      else go.focus({preventScroll: true});
    }

    // Manual drag of a source digit. 加法两条来源可互换，减法仍按左右顺序；
    // 落进任一空槽后立即填入，两个空槽都填好时直接显示结果。
    function dropDigit(source, target) {
      if (busy || motion || phase !== 'step') return;
      const place = currentPlace();
      if (!place) return;
      const key = source.dataset.digit;
      const digit = digitByKey(key);
      const card = board.querySelector(`.place-card[data-place="${place}"]`);
      const side = target.classList.contains('left') ? 'left'
        : target.classList.contains('right') ? 'right' : null;
      const validTarget = card && target.closest('.place-card') === card &&
        target.matches('.card-src[data-drop]') && side && !dropped?.[place]?.[side];
      if (!digit || digit.place !== place || !pendingDigit(place, key) || !validTarget) {
        shake(target);
        announce('放错位置了，拖到下面的空格里');
        return;
      }
      const canonical = inputPairs(place).find(([item]) => item === key)?.[1];
      if (!isPlus() && side !== canonical) {
        shake(target);
        announce('放错位置了，拖到对应的空格里');
        return;
      }
      inputDrawn[place][side] = true;
      markDropped(place, side, key);
      const filled = dropped[place].left && dropped[place].right;
      if (filled) computed[place] = true;
      render();
      const step = placeStep(place);
      const plus = group[index][1] > 0;
      announce(filled
        ? `${PLACE_NAME[place]}：${step.left} ${plus ? '加' : '减'} ${step.right} 等于 ${step.result}`
        : `${PLACE_NAME[place]}放对一个数字，再拖另一个数字`);
    }

    async function placeResultByDrag(place) {
      motion = new AbortController();
      const {signal} = motion;
      busy = true;
      outputDrawn[place] = true;
      placed[place] = true;
      stepIndex++;
      if (stepIndex >= STEPS.length) phase = 'done';
      render();
      announceStep();
      const resultDigit = total.querySelector(`.result-digit[data-result="${place}"]`);
      if (resultDigit) await emphasizeTeachingNumber(resultDigit, signal);
      if (signal.aborted || motion?.signal !== signal) return;
      motion = null;
      busy = false;
      render();
      if (phase === 'done') next.focus({preventScroll: true});
      else go.focus({preventScroll: true});
    }

    // Manual drag of the step-expression result into the answer place of the
    // original expression; a wrong place shakes that place instead.
    function dropResult(source, target) {
      if (busy || motion || phase !== 'step') return;
      const place = source.closest('.place-card')?.dataset.place;
      const expected = place && total.querySelector(`.result-digit[data-result="${place}"]`);
      if (place && place === currentPlace() && computed?.[place] && !placed?.[place] && target === expected) {
        placeResultByDrag(place);
        return;
      }
      shake(target);
      announce('放错位置了，拖到得数对应的数位');
    }

    function cancel() {
      drag.cancel();
      if (motion) {
        motion.abort();
        motion = null;
      }
      busy = false;
      view.clearTimeout(hintTimer);
      stampsRow.removeAttribute('data-hint');
    }

    function choose(i) {
      cancel();
      index = i;
      marks = {};
      mistakes = {};
      stamp = null;
      phase = 'mark';
      stepIndex = 0;
      dropped = null;
      assigned = null;
      computed = null;
      placed = null;
      inputDrawn = null;
      outputDrawn = null;
      renderTabs();
      render();
      const [a, b] = group[index];
      announce(`第 ${index + 1} 题：${a} ${b > 0 ? '加' : '减'} ${Math.abs(b)}。先标出十位和个位`);
    }

    function openGroup() {
      cancel();
      group = twoDigitProblems(previousProblems);
      previousProblems.push(...group);
      if (previousProblems.length > 8) previousProblems.splice(0, previousProblems.length - 8);
      choose(0);
    }

    const SLOT_TARGETS = '.card-src[data-drop], .card-result[data-drop], .result-digit[data-drop]';
    const drag = mountDragMove(root, {
      touchLift: 0,
      canDrag: source => {
        if (busy || motion) return false;
        if (phase === 'mark') return source.matches('[data-stamp]');
        if (phase !== 'step') return false;
        if (source.matches('.two-digit')) {
          const place = currentPlace();
          const key = source.dataset.digit;
          return Boolean(place) && pendingDigit(place, key);
        }
        if (source.matches('.card-result')) {
          const place = source.closest('.place-card')?.dataset.place;
          return place === currentPlace() && Boolean(computed?.[place]) && !placed?.[place];
        }
        return false;
      },
      canDrop: (source, target) => {
        if (busy || motion) return false;
        if (phase === 'mark') return source.matches('[data-stamp]') && target.matches('.two-digit-wrap[data-drop]');
        if (phase !== 'step') return false;
        if (source.matches('.two-digit') || source.matches('.card-result')) return target.matches(SLOT_TARGETS);
        return false;
      },
      onDrop: (source, target) => {
        if (source.matches('[data-stamp]')) {
          const chosen = source.dataset.stamp;
          stamp = chosen;
          renderStamps();
          stampDigit(target.dataset.digit, chosen);
          return;
        }
        if (source.matches('.two-digit')) {
          dropDigit(source, target);
          return;
        }
        if (source.matches('.card-result')) dropResult(source, target);
      }
    });

    for (const button of stampButtons) {
      button.addEventListener('click', () => {
        if (phase !== 'mark') return;
        const chosen = button.dataset.stamp;
        stamp = stamp === chosen ? null : chosen;
        renderStamps();
        if (stamp) announce(`选了${PLACE_NAME[stamp]}印章`);
      });
    }
    clear.onclick = () => {
      if (phase !== 'mark') return;
      cancel();
      marks = {};
      mistakes = {};
      stamp = null;
      render();
      announce('标记清空了，重新标');
    };
    tabs.addEventListener('click', event => {
      const button = event.target.closest('[data-problem]');
      if (!button) return;
      const nextIndex = Number(button.dataset.problem);
      if (nextIndex !== index) choose(nextIndex);
    });
    total.addEventListener('click', event => {
      const button = event.target.closest('.two-digit');
      if (!button || phase !== 'mark') return;
      const key = button.dataset.digit;
      if (marks[key]) return;
      if (!stamp) {
        hintStamps();
        announce('先选一个印章，再点数字');
        return;
      }
      stampDigit(key, stamp);
    });
    board.addEventListener('click', event => {
      if (phase === 'step' && !busy && !motion && event.target.closest('.place-card.is-active')) runPlace(currentPlace());
    });
    go.onclick = () => runPlace(currentPlace());
    root.getElementById('two-reset').onclick = () => {
      if (group) choose(index);
    };
    next.onclick = () => {
      if (!group) return;
      if (index + 1 < group.length) choose(index + 1);
      else openGroup();
    };
    root.getElementById('two-shuffle').onclick = () => openGroup();
    root.host.addEventListener('study-cell-hide', () => {
      cancel();
      if (group) {
        busy = false;
        render();
      }
    });
    root.host.addEventListener('study-cell-open', () => openGroup());
    if (typeof view.ResizeObserver === 'function') {
      new view.ResizeObserver(() => {
        if (group && !motion) drawWires();
      }).observe(stage);
    }
  }
};
