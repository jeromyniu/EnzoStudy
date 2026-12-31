pageTypes['ten-frame'] = function tenFramePage(config, content) {
  const examples = content.examples();
  const subtract = examples[0].take !== undefined;
  const prefix = subtract ? 'subtract' : 'ten';
  const algorithms = content.algorithms?.length
    ? content.algorithms
    : [{label: '', steps: problem => content.steps(problem)}];
  const template = lectureTemplate(esc(config.title), {
    content: `
      <p class="ten-total" id="${prefix}-total"></p>
      <p id="${prefix}-step" role="status"></p>
      <div class="lecture-diagram ${subtract ? '' : 'make-ten-diagram'}">
        <div><div class="ten-frame" id="${prefix}-frame" role="${subtract ? 'group' : 'img'}"></div></div>
        ${subtract ? '' : `<div class="make-ten-plus" aria-hidden="true">
          <div class="make-ten-plus-horizontal"></div>
          <div class="make-ten-plus-vertical"></div>
        </div>`}
        <div>
          ${subtract ? '<p class="subtract-label">十格框外</p>' : ''}
          <div class="ten-tray" id="${prefix}-outside" role="${subtract ? 'group' : 'img'}"></div>
        </div>
        ${subtract ? `<div>
          <p class="subtract-label" id="subtract-removed-label"></p>
          <div class="ten-tray subtract-removed" id="subtract-removed" role="img" data-drop></div>
        </div>` : ''}
      </div>`,
    actions: `
      <button class="btn ui-button ui-button--primary" id="${prefix}-move" type="button"></button>
      <button class="btn ui-button ui-button--primary" id="${prefix}-result" type="button" hidden></button>
      <button class="btn ui-button" id="${prefix}-reset" type="button">重置</button>
      <button class="btn ui-button" id="${prefix}-new" type="button">换一题</button>
      ${algorithms.length > 1 ? `<button class="btn ui-button" id="${prefix}-algorithm" type="button"></button>` : ''}`
  });

  return {
    styles: ['shared/lecture.css', 'shared/pages/ten-frame.css', ...(subtract ? ['shared/drag-move.css'] : [])],
    template,
    mount(root) {
      const get = id => root.getElementById(prefix + '-' + id);
      const page = root.querySelector('.lecture-page');
      const frame = get('frame');
      const outside = get('outside');
      const removed = get('removed');
      const move = get('move');
      const result = get('result');
      const reset = get('reset');
      const next = get('new');
      const algorithmButton = get('algorithm');
      let problem, steps, stage, moved, playback;
      let algorithmIndex = 0;

      const algorithm = () => algorithms[algorithmIndex];

      function updateAlgorithm() {
        if (!algorithmButton) return;
        const target = algorithms[(algorithmIndex + 1) % algorithms.length];
        algorithmButton.textContent = `换用：${target.label}`;
        algorithmButton.setAttribute('aria-label', `换用${target.label}`);
        page.dataset.algorithm = algorithm().id ?? '';
      }

      function focusAction() {
        if (!root.host.hidden) root.querySelector('.actions button:not([hidden])').focus();
      }

      function fill(container, count, dots, color) {
        container.replaceChildren(...Array.from({length: count}, (_, index) =>
          makeTenCell(root.ownerDocument, index < dots ? color : '', subtract && container !== removed)));
      }

      function labelCounts() {
        const count = container => container.querySelectorAll('.ten-dot').length;
        frame.setAttribute('aria-label', `十格框里有 ${count(frame)} 个圆点`);
        outside.setAttribute('aria-label', `十格框外有 ${count(outside)} 个圆点`);
        if (removed) {
          const progress = `已拿走 ${count(removed)} / ${problem.take} 个`;
          get('removed-label').textContent = '拿走的圆点 · ' + progress;
          removed.setAttribute('aria-label', progress);
        }
      }

      // 步骤可用 from 指明本步从哪一组搬圆点；旧步骤默认先框外、后框内。
      function activeGroup() {
        if (!subtract) return null;
        const step = steps[stage];
        if (step.from === 'frame') return frame;
        if (step.from === 'outside') return outside;
        return step.move ? (stage === 0 ? outside : frame) : null;
      }

      function sourceDot(group) {
        if (group === frame) return Array.from(frame.querySelectorAll('.ten-dot')).pop();
        if (group === outside) return outside.querySelector('.ten-dot');
        return outside.querySelector('.ten-dot') ?? Array.from(frame.querySelectorAll('.ten-dot')).pop();
      }

      function setControlsDisabled(disabled) {
        for (const button of [move, result, reset, next, algorithmButton]) {
          if (button) button.disabled = disabled;
        }
      }

      function updateTargets() {
        if (!subtract) return;
        const active = activeGroup();
        for (const group of [frame, outside]) {
          for (const [index, cell] of [...group.children].entries()) {
            cell.disabled = !!playback || stage === steps.length - 1 || group !== active || !cell.firstElementChild;
            cell.toggleAttribute('data-drag', !cell.disabled);
            cell.setAttribute('aria-label', `${group === frame ? '框内' : '框外'}第 ${index + 1} 格，${cell.firstElementChild ? '圆点' : '空'}`);
          }
        }
        for (const slot of removed.children) slot.toggleAttribute('data-drop', !slot.firstElementChild);
      }

      // 保留普通文本步骤，凑十法可为框内、框外数量标注来源。
      function stepText(value) {
        if (!Array.isArray(value)) return esc(value);
        return value.map(part => {
          if (part.position) return '<span class="ten-right">右边</span><span class="ten-below">下面</span>';
          if (part.inside != null) return `<span class="ten-inside">${esc(part.inside)}</span>`;
          if (part.outside != null) return `<span class="ten-outside">${esc(part.outside)}</span>`;
          return esc(part);
        }).join('');
      }

      function renderStep() {
        updateTargets();
        const step = steps[stage];
        get('step').innerHTML = stepText(step.message);
        get('total').innerHTML = stepText(step.equation).replace('？', '<span class="ten-unknown">？</span>');
        const last = stage === steps.length - 1;
        move.hidden = last || !step.move;
        result.hidden = last || !!step.move || !step.action;
        const button = step.move ? move : result;
        button.textContent = typeof step.action === 'function' ? step.action(step.move - moved) : step.action ?? '';
      }

      function resetProblem() {
        drag?.cancel();
        stage = moved = 0;
        fill(frame, 10, problem.inside, 'green');
        fill(outside, problem.outside, problem.outside, 'blue');
        if (removed) fill(removed, problem.take, 0);
        labelCounts();
        renderStep();
      }

      function newProblem() {
        const choices = examples.length > 1 ? examples.filter(item => item !== problem) : examples;
        problem = choices[exerciseRandomInt(0, choices.length - 1)];
        steps = algorithm().steps(problem);
        resetProblem();
      }

      // 手动一次移一颗，原来的演示按钮只播放当前步骤剩余的部分。
      async function advance(cell, target) {
        if (playback || stage >= steps.length - 1 || cell?.disabled) return;
        if (!target) drag?.cancel();
        const required = steps[stage].move ?? 0;
        const count = cell ? 1 : required - moved;
        playback = new AbortController();
        const {signal} = playback;
        setControlsDisabled(true);
        updateTargets();
        try {
          for (let i = 0; i < count; i++) {
            const source = cell?.firstElementChild ?? sourceDot(activeGroup());
            const destination = target && target !== removed ? target : (removed ?? frame).querySelector('.ten-cell:empty');
            // 拖放组件已播放跟手和落位动画，直接将原圆点放入目标格。
            if (target) destination.appendChild(source);
            else await moveTenDot(source, destination, undefined, signal);
            if (signal.aborted) return;
            moved++;
            labelCounts();
          }
          if (moved === required) {
            stage++;
            moved = 0;
          }
        } finally {
          playback = null;
          setControlsDisabled(false);
          if (signal.aborted && !subtract) resetProblem();
          else renderStep();
          if (!cell) focusAction();
          else if (!target && !root.host.hidden) (root.querySelector('[data-drag]') ?? reset).focus({preventScroll: true});
        }
      }

      const drag = subtract ? mountDragMove(root, {
        touchLift: 0,
        canDrop: source => !playback && !source.disabled,
        onDrop: advance
      }) : null;
      if (subtract) {
        frame.onclick = outside.onclick = event => {
          const cell = event.target.closest('[data-drag]');
          if (cell) advance(cell);
        };
      }
      root.host.addEventListener('study-cell-hide', () => playback?.abort());
      move.onclick = result.onclick = () => advance();
      reset.onclick = () => {
        resetProblem();
        focusAction();
      };
      next.onclick = newProblem;
      if (algorithmButton) {
        algorithmButton.onclick = () => {
          if (playback) return;
          algorithmIndex = (algorithmIndex + 1) % algorithms.length;
          steps = algorithm().steps(problem);
          updateAlgorithm();
          resetProblem();
        };
      }
      updateAlgorithm();
      newProblem();
    }
  };
};
