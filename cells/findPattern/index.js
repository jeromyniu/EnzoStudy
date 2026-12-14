cells.findPattern = {
  styles: ['shared/drag-move.css', 'cells/findPattern/style.css'],
  template: cellTemplates.findPattern,
  mount(root) {
    const page = root.querySelector('.pattern-page');
    const title = root.querySelector('[data-pattern-title]');
    const hint = root.querySelector('[data-pattern-hint]');
    const step = root.querySelector('[data-pattern-step]');
    const dots = root.querySelector('[data-pattern-dots]');
    const part = root.querySelector('[data-pattern-part]');
    const board = root.querySelector('[data-pattern-board]');
    const tray = root.querySelector('[data-pattern-tray]');
    const feedback = root.querySelector('[data-pattern-feedback]');
    const previous = root.querySelector('[data-pattern-nav="previous"]');
    const next = root.querySelector('[data-pattern-nav="next"]');
    const retry = root.querySelector('[data-pattern-nav="retry"]');

    const questionTemplates = PATTERN_LEVELS.flatMap((level, levelIndex) => {
      const parts = level.questions ?? [level];
      return parts.map((part, partIndex) => ({...level, ...part, levelIndex, partIndex, partCount: parts.length}));
    });
    let questions = questionTemplates.map(template => createPatternQuestion(template));
    let rounds = questions.map(createPatternRound);
    let questionIndex = 0;
    let question = questions[questionIndex];
    let round = rounds[questionIndex];

    const drag = mountDragMove(root, {
      showGhost: source => !source.hasAttribute('data-group'),
      canDrop(source, target) {
        if (round.complete) return false;
        return source.hasAttribute('data-group') ? target.hasAttribute('data-group')
          : target.hasAttribute('data-slot') && round.tray.includes(Number(source.dataset.item));
      },
      onTargetChange(source, target) {
        if (!source.hasAttribute('data-group')) return;
        if (target) {
          paintGroup(patternSpan(Number(source.dataset.group), Number(target.dataset.group)));
        } else {
          paintGroup(round.range, page.dataset.result);
        }
      },
      onDrop(source, target) {
        if (source.hasAttribute('data-group')) {
          submitRange(Number(source.dataset.group), Number(target.dataset.group));
        } else {
          place(Number(source.dataset.item), Number(target.dataset.slot));
        }
      }
    });

    root.addEventListener('contextmenu', event => event.preventDefault());
    root.addEventListener('dblclick', event => event.preventDefault());

    for (const type of ['animationend', 'animationcancel']) {
      root.addEventListener(type, event => {
        if (event.animationName === 'answer-shake') event.target.removeAttribute('data-answer-shake');
      });
    }
    root.host.addEventListener('study-cell-hide', () => {
      for (const answer of page.querySelectorAll('[data-answer-shake]')) {
        answer.removeAttribute('data-answer-shake');
      }
    });

    root.addEventListener('keydown', event => {
      const bead = event.target.closest('[data-group]');
      if (!bead || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      const destination = Number(bead.dataset.group) + direction;
      board.querySelector(`[data-group="${destination}"]`)?.focus();
      event.preventDefault();
    });

    root.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const {patternNav, group, item, slot, choice} = button.dataset;
      if (patternNav) {
        if (patternNav === 'previous') showQuestion(questionIndex - 1);
        if (patternNav === 'retry') {
          const variant = createPatternQuestion(questionTemplates[questionIndex], question);
          questions[questionIndex] = variant;
          rounds[questionIndex] = createPatternRound(variant);
          showQuestion(questionIndex);
        }
        if (patternNav === 'next') {
          if (questionIndex === questions.length - 1) {
            questions = questionTemplates.map((template, index) => createPatternQuestion(template, questions[index]));
            rounds = questions.map(createPatternRound);
            showQuestion(0);
          } else {
            showQuestion(questionIndex + 1);
          }
        }
        return;
      }
      if (round.complete) return;

      if (group !== undefined) {
        const index = Number(group);
        if (round.anchor === null) {
          round.anchor = index;
          round.range = [index, index];
          round.judgment = null;
          render();
        } else {
          submitRange(round.anchor, index);
        }
      } else if (item !== undefined) {
        const index = Number(item);
        round.selected = round.selected === index ? null : index;
        // Keyboard activation can jump directly from the tray to the answer area.
        const destination = event.detail === 0 && round.selected !== null
          ? Math.max(0, round.placed.indexOf(null)) : null;
        render(destination === null ? null : `slot-${destination}`);
      } else if (slot !== undefined) {
        const index = Number(slot);
        if (round.selected !== null) {
          place(round.selected, index);
        } else if (round.placed[index] !== null) {
          const itemIndex = round.placed[index];
          if (!question.reusable) round.tray.push(itemIndex);
          round.placed[index] = null;
          round.judgment = null;
          render(`slot-${index}`);
        }
      } else if (choice !== undefined) {
        round.choice = Number(choice);
        if (question.type === 'removeOne') {
          const remaining = question.sequence.filter((_, index) => index !== round.choice);
          round.period = findPatternPeriod(remaining);
          judge(round.period > 0);
        } else {
          judge(round.choice === question.answerIndex);
        }
      }
    });

    function showQuestion(index) {
      drag.cancel();
      questionIndex = index;
      question = questions[index];
      round = rounds[index];
      render();
      title.focus({preventScroll: true});
    }

    function submitRange(start, end) {
      const [first, last] = patternSpan(start, end);
      round.anchor = null;
      round.range = [first, last];
      const {sequence, period} = question;
      const selection = sequence.slice(first, last + 1);
      judge(selection.length === period && first % period === 0 &&
        selection.every((bead, index) => bead === sequence[index]));
    }

    function place(item, slot) {
      if (!round.tray.includes(item) || round.complete) return;
      const old = round.placed[slot];
      if (old === item) {
        round.selected = null;
        render(`slot-${slot}`);
        return;
      }
      if (!question.reusable) {
        round.tray.splice(round.tray.indexOf(item), 1);
        if (old !== null) round.tray.push(old);
      }
      round.placed[slot] = item;
      round.selected = null;
      round.judgment = null;

      if (round.placed.includes(null)) {
        render(`slot-${slot}`);
        return;
      }
      const wrongSlots = question.answers.flatMap((expected, index) =>
        question.tray[round.placed[index]] === expected ? [] : [index]);
      judge(wrongSlots.length === 0, wrongSlots, `slot-${slot}`);
    }

    function judge(correct, wrongSlots = [], focusKey = null) {
      round.complete = correct;
      if (correct) {
        round.judgment = {message: `答对了！${question.say}`, wrongSlots};
      } else {
        round.attempts += 1;
        const position = wrongSlots.length > 0 && question.answers.length > 1
          ? `再看看第 ${wrongSlots[0] + 1} 格。` : '';
        round.judgment = {
          message: position + question.wrong + (round.attempts >= 2 ? question.say : ''),
          wrongSlots
        };
      }
      render(focusKey, !correct);
    }

    function render(focusKey = null, shakeWrong = false) {
      const focused = root.activeElement;
      const moveFocus = board.contains(focused) || tray.contains(focused);
      const key = focusKey ?? focused?.dataset.focus;
      title.textContent = question.title;
      hint.textContent = question.hint ?? question.accessibleHint ?? '';
      hint.classList.toggle('visually-hidden', !question.hint);
      const {levelIndex, partIndex, partCount} = question;
      step.textContent = `第 ${levelIndex + 1} 关 / 共 ${PATTERN_LEVELS.length} 关`;
      part.hidden = partCount === 1;
      part.textContent = partCount > 1 ? `第 ${partIndex + 1} / ${partCount} 小题` : '';
      dots.innerHTML = PATTERN_LEVELS.map((_, index) => {
        const complete = rounds.every((item, roundIndex) => questions[roundIndex].levelIndex !== index || item.complete);
        const state = index === levelIndex ? ' is-current' : complete ? ' is-done' : '';
        return `<span class="pattern-dot${state}"></span>`;
      }).join('');

      board.innerHTML = renderBoard();
      const choices = question.choices;
      tray.hidden = !question.tray && !choices;
      if (!tray.hidden) {
        tray.setAttribute('aria-label', choices ? '答案选项' : '托盘');
        tray.innerHTML = choices ? choices.map((payload, index) => choiceButton(payload, index)).join('')
          : round.tray.map(trayButton).join('');
      } else {
        tray.replaceChildren();
      }

      const result = round.complete ? 'correct' : round.judgment ? 'wrong' : '';
      page.dataset.result = result;
      if (question.type === 'group') paintGroup(round.range, result);
      if (shakeWrong) {
        for (const answer of page.querySelectorAll('[data-pattern-state="wrong"]')) {
          answer.setAttribute('data-answer-shake', '');
        }
      }
      const status = round.judgment?.message ??
        (round.anchor === null ? '' : `已选第 ${round.anchor + 1} 颗。再点这一组的最后一颗。`);
      if (feedback.textContent !== status) feedback.textContent = status;

      previous.disabled = questionIndex === 0;
      previous.textContent = partIndex > 0 ? '上一小题' : '上一关';
      retry.textContent = question.type === 'wall' ? '重做本关' : '换一题';
      next.disabled = !round.complete;
      next.textContent = questionIndex === questions.length - 1 ? '重新开始'
        : partIndex + 1 < partCount ? '下一小题' : '下一关';
      if (moveFocus && round.complete) {
        next.focus({preventScroll: true});
      } else if (key && (focusKey || moveFocus)) {
        root.querySelector(`[data-focus="${key}"]`)?.focus({preventScroll: true});
      }
    }

    function renderBoard() {
      switch (question.type) {
        case 'group':
          return renderGroup();
        case 'error':
          return renderPatternSequence(question.sequence.map(choiceButton));
        case 'whichDiffers':
          return renderRows();
        case 'removeOne':
          return renderRemoval();
        case 'hidden': {
          const preview = question.answers.map((_, index) => {
            const item = round.placed[index];
            return item === null ? '<span class="pattern-preview-empty"></span>' : staticTile(question.tray[item]);
          }).join('');
          const slotCount = question.answers.length;
          return `<div class="pattern-hidden-board" style="--pattern-before: ${question.before.length}fr;
            --pattern-box: ${slotCount}fr; --pattern-after: ${question.after.length}fr; --pattern-box-count: ${slotCount}">
            <div class="pattern-hidden-before">${renderPatternSequence(question.before.map(payload => staticTile(payload)))}</div>
            <div class="pattern-box-preview" aria-hidden="true">${preview}</div>
            <div class="pattern-hidden-after">${renderPatternSequence(question.after.map(payload => staticTile(payload)))}</div>
            <div class="pattern-box-slots" role="group" aria-label="盒子里的 ${slotCount} 个位置">${question.answers.map((_, i) => slotButton(i)).join('')}</div>
          </div>`;
        }
        case 'symbol':
          return `${renderPatternSequence(question.sequence.map(payload => staticTile(payload)))}
            <span class="pattern-symbol-arrow" aria-hidden="true">↓</span>
            <div class="pattern-symbol-slots" style="--pattern-symbol-count: ${question.answers.length}">
              ${question.answers.map((_, index) => slotButton(index)).join('')}
            </div>`;
        case 'wall':
          return `<div class="pattern-wall">
            ${slotButton(2, ' pattern-wall-top')}
            ${slotButton(0, ' pattern-wall-middle-left')}${slotButton(1, ' pattern-wall-middle-right')}
            ${[3, 4, 5].map((num, i) => `<span class="pattern-tile pattern-brick pattern-wall-base-${i}">${num}</span>`).join('')}
          </div>`;
        case 'nth':
          return renderPatternSequence([...question.sequence.map(payload => staticTile(payload)), '<span class="pattern-tile pattern-ellipsis" aria-label="继续排列">…</span>']);
        default: {
          let slot = 0;
          return renderPatternSequence(question.sequence.map(payload => payload === null ? slotButton(slot++) : staticTile(payload)));
        }
      }
    }

    function slotButton(index, extraClass = '') {
      const item = round.placed[index];
      const filled = item !== null;
      const payload = filled ? question.tray[item] : null;
      const state = round.complete ? 'correct' : round.judgment?.wrongSlots.includes(index) ? 'wrong' : '';
      const className = `pattern-tile pattern-slot${filled ? ' is-filled' : ''}${question.type === 'wall' ? ' pattern-brick' : ''}${extraClass}`;
      const empty = question.type === 'paint' ? renderPatternIcon(`${question.beadShape}|`, ' is-unpainted') : '';
      const description = filled ? describePatternTile(payload, question.type !== 'fill') : question.type === 'paint' ? '待涂' : '空位';
      return `<button class="${className}" type="button" data-slot="${index}" data-focus="slot-${index}"
        data-pattern-state="${state}" ${round.complete ? 'disabled' : 'data-drop'}
        aria-label="第 ${index + 1} 格，${description}">${filled ? renderPatternIcon(payload, '', question.beadShape) : empty}</button>`;
    }

    function trayButton(item) {
      const payload = question.tray[item];
      return `<button class="pattern-tile pattern-option" type="button" data-item="${item}" data-focus="item-${item}"
        ${round.complete ? 'disabled' : 'data-drag'} aria-pressed="${round.selected === item}"
        aria-describedby="pattern-hint"
        aria-label="${describePatternTile(payload, !['fill', 'symbol', 'wall'].includes(question.type))}">${renderPatternIcon(payload, '', question.beadShape)}</button>`;
    }

    function choiceButton(payload, index) {
      const isSelected = round.choice === index;
      const state = isSelected ? (round.complete ? 'correct' : 'wrong') : '';
      let label = describePatternTile(payload, true);
      if (question.type === 'error') label = `第 ${index + 1} 个，${describePatternTile(payload)}`;
      if (question.type === 'removeOne') label = `第 ${index + 1} 颗，${label}`;
      return `<button class="pattern-tile pattern-choice" type="button" data-choice="${index}" data-focus="choice-${index}"
        data-pattern-state="${state}" aria-pressed="${isSelected}" aria-label="${label}" ${round.complete ? 'disabled' : ''}>${renderPatternIcon(payload)}</button>`;
    }

    function renderRows() {
      return `<div class="pattern-rows">${question.rows.map((row, index) => {
        const selected = round.choice === index;
        const state = selected ? (round.complete ? 'correct' : 'wrong') : '';
        const beads = row.map(payload => `<span class="pattern-tile">${renderPatternIcon(payload)}</span>`);
        const names = row.map(payload => describePatternTile(payload, true)).join('、');
        return `<button class="pattern-row" type="button" data-choice="${index}" data-focus="choice-${index}"
          data-pattern-state="${state}" aria-pressed="${selected}" aria-label="第 ${index + 1} 排，${names}"
          ${round.complete ? 'disabled' : ''}>
          <span class="pattern-row-number" aria-hidden="true">${['①', '②', '③'][index]}</span>
          <span class="pattern-row-beads" aria-hidden="true">${renderPatternSequence(beads)}</span>
        </button>`;
      }).join('')}</div>`;
    }

    function renderRemoval() {
      if (!round.complete) {
        return `<div class="pattern-removal-string">${renderPatternSequence(question.sequence.map(choiceButton))}</div>`;
      }
      const original = question.sequence.map((payload, index) => {
        if (index !== round.choice) return staticTile(payload);
        return `<span class="pattern-tile pattern-removed-tile" role="img"
          aria-label="已去掉第 ${index + 1} 颗${describePatternTile(payload, true)}">
          <span class="study-move-removed">${renderPatternIcon(payload)}</span>
        </span>`;
      });
      const remaining = question.sequence.filter((_, index) => index !== round.choice);
      const groups = remaining.map((payload, index) =>
        staticTile(payload, index > 0 && index % round.period === 0 ? ' pattern-group-divider' : ''));
      return `<div class="pattern-removal-string">${renderPatternSequence(original)}</div>
        <div class="pattern-removal-result" role="group" aria-label="去掉后，每 ${round.period} 颗一组">
          <span class="pattern-symbol-arrow" aria-hidden="true">↓</span>
          ${renderPatternSequence(groups)}
        </div>`;
    }

    function renderGroup() {
      const sample = question.demoShapes.map(shape => `${shape}|`);
      const demo = repeatPattern(sample, sample.length * 3);
      const names = question.demoShapes.map(shape => PATTERN_SHAPE_NAMES[shape]);
      const demoBeads = demo.map((payload, index) => `<span class="pattern-group-bead"
        style="--pattern-position: ${index + 1}">${renderPatternIcon(payload)}</span>`).join('');
      const taskBeads = question.sequence.map((payload, index) => {
        const cue = index === 0 ? `<span class="pattern-group-cue" data-group-cue
          aria-hidden="true">${renderPatternHand()}</span>` : '';
        return `<button class="pattern-tile pattern-group pattern-group-bead" type="button"
          style="--pattern-position: ${index + 1}" data-group="${index}" data-focus="group-${index}"
          ${round.complete ? 'disabled' : 'data-drag data-drop'}
          aria-label="第 ${index + 1} 颗，${describePatternTile(payload, true)}"
          aria-describedby="pattern-hint" aria-pressed="${inPatternRange(index, round.range)}">${renderPatternIcon(payload)}${cue}</button>`;
      }).join('');
      return `<div class="pattern-group-example" role="img"
          aria-label="示范：${names.join('、')}，${sample.length} 个一组。从第一个拖到最后一个，圈出一组。">
          <span class="pattern-group-caption" aria-hidden="true">示范</span>
          <div class="pattern-group-track" style="--pattern-columns: ${demo.length}" aria-hidden="true">
            <span class="pattern-group-frame" style="--pattern-first: 1; --pattern-end: ${sample.length + 1}"></span>
            ${demoBeads}
            <div class="pattern-example-gesture" style="--pattern-demo-count: ${sample.length}">
              ${renderPatternHand()}
              <svg class="pattern-gesture-arrow" viewBox="0 0 32 24" aria-hidden="true">
                <path d="M3 12h24m-7-6 7 6-7 6"/>
              </svg>
            </div>
          </div>
        </div>
        <div class="pattern-group-exercise">
          <span class="pattern-group-caption">轮到你</span>
          <div class="pattern-group-track" style="--pattern-columns: ${question.sequence.length}">
            <span class="pattern-group-frame" data-group-frame hidden aria-hidden="true"></span>
            ${taskBeads}
          </div>
        </div>`;
    }

    function paintGroup(range, state = '') {
      const frame = board.querySelector('[data-group-frame]');
      frame.hidden = !range;
      board.querySelector('[data-group-cue]').hidden = !!range && state !== 'wrong';
      if (!range) return;
      frame.style.setProperty('--pattern-first', range[0] + 1);
      frame.style.setProperty('--pattern-end', range[1] + 2);
      frame.dataset.patternState = state;
    }

    function staticTile(payload, extraClass = '') {
      const usesFill = ['group', 'paint', 'hidden', 'nth', 'removeOne'].includes(question.type);
      return `<span class="pattern-tile${extraClass}" role="img" aria-label="${describePatternTile(payload, usesFill)}">${renderPatternIcon(payload)}</span>`;
    }

    render();
  }
};

function createPatternRound(question) {
  return {
    tray: question.tray?.map((_, index) => index) ?? [],
    placed: Array(question.answers?.length ?? 0).fill(null),
    selected: null, anchor: null, range: null, choice: null, period: 0,
    judgment: null, attempts: 0, complete: false
  };
}

function findPatternPeriod(sequence) {
  for (let period = 1; period <= sequence.length / 2; period += 1) {
    if (sequence.length % period === 0 && sequence.every((bead, index) => bead === sequence[index % period])) {
      return period;
    }
  }
  return 0;
}

function patternSpan(a, b) {
  return [Math.min(a, b), Math.max(a, b)];
}

function inPatternRange(index, range) {
  return !!range && index >= range[0] && index <= range[1];
}

function renderPatternSequence(items) {
  return `<span class="pattern-sequence" style="--pattern-columns: ${items.length}">${items.join('')}</span>`;
}

function describePatternTile(payload, usesFill = false) {
  const [kind, value] = payload.split(':');
  if (kind === 'n' || kind === 'sym') return value;
  if (kind === 'fill') return PATTERN_FILL_NAMES[value];
  const [shape, fill] = payload.split('|');
  const name = PATTERN_SHAPE_NAMES[shape];
  return usesFill ? `${PATTERN_FILL_NAMES[fill || 'outline']}${name}珠` : name;
}

function renderPatternHand() {
  return `<svg class="pattern-gesture-hand" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8 13V4a1.5 1.5 0 0 1 3 0v6l1.1-.8a1.5 1.5 0 0 1 2.1.4l.3.5.7-.3a1.5 1.5 0 0 1 2 .8l.2.4.7-.2a1.5 1.5 0 0 1 1.9 1.5V16a6 6 0 0 1-6 6h-1.2a5 5 0 0 1-3.9-1.9l-4.5-5.6a1.5 1.5 0 0 1 2.2-2l1.4 1.3"/>
  </svg>`;
}

function renderPatternIcon(payload, extraClass = '', beadShape = 'circle') {
  const [kind, value] = payload.split(':');
  if (kind === 'n' || kind === 'sym') return `<span class="pattern-character" aria-hidden="true">${value}</span>`;
  const [shape, fill] = kind === 'fill' ? [beadShape, value] : payload.split('|');
  const geometry = {
    circle: '<circle cx="12" cy="12" r="8.5"/>',
    triangle: '<polygon points="12,3 21,20 3,20"/>',
    square: '<rect x="4" y="4" width="16" height="16" rx="1.2"/>',
    star: '<polygon points="12,2.5 14.8,8.4 21.5,9.2 16.7,13.8 17.8,20.4 12,17.2 6.2,20.4 7.3,13.8 2.5,9.2 9.2,8.4"/>',
    diamond: '<polygon points="12,2.6 21,12 12,21.4 3,12"/>'
  };
  const core = fill === 'accent' ? '<circle class="pattern-bead-core" cx="12" cy="12" r="2.7"/>' : '';
  return `<svg class="pattern-bead is-${fill || 'outline'}${extraClass}" viewBox="0 0 24 24" aria-hidden="true"
    focusable="false">${geometry[shape]}${core}</svg>`;
}
