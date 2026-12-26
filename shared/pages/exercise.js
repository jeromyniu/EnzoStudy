// 两排圆点按列对齐。配对与增减圆点只用于思考，只有答案框参与判分。
function renderQuantityRelation({kind, base, gap}, input) {
  const compare = kind === 'difference';
  const more = kind === 'more';
  const answer = compare ? gap : base + (more ? gap : -gap);
  const top = compare ? base + gap : base;
  const prompt = compare ? '相差' :
    `<span class="quantity-piece" aria-label="上排"></span> 比 <span class="quantity-base" aria-label="下排"></span> ${more ? '多' : '少'} ${gap}`;
  const columns = Array.from({length: 9}, (_, i) => {
    const pair = compare && i < base;
    const tag = pair ? 'button' : 'span';
    const attrs = pair ? `type="button" data-pair aria-pressed="false" aria-label="第 ${i + 1} 对"` : '';
    return `<${tag} class="quantity-column" ${attrs}>
      <span class="quantity-piece" ${i >= top ? 'hidden' : ''}></span>
      <span class="quantity-base" ${i >= base ? 'hidden' : ''}></span>
    </${tag}>`;
  });
  return `<div class="quantity-card" data-exercise-question data-exercise-question-background>
    <div class="quantity-head"><strong>${prompt}</strong>${compare ? input(answer) : ''}</div>
    <div class="quantity-board">
      <div class="quantity-columns">${columns.join('')}</div>
      <div class="quantity-counts"><span>${compare ? top : input(answer)}</span><span>${base}</span></div>
    </div>
    <div class="quantity-tools">${compare ? '点一对，连起来' :
      '<button type="button" class="btn ui-button" data-adjust="-1" aria-label="上排拿走一颗">−</button>' +
      `<button type="button" class="btn ui-button" data-adjust="1" aria-label="上排添一颗" ${top === columns.length ? 'disabled' : ''}>＋</button>`}</div>
  </div>`;
}

function adjustQuantity(button) {
  if (button.hasAttribute('data-pair')) {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    return;
  }
  const card = button.closest('.quantity-card');
  const pieces = card.querySelectorAll('.quantity-column .quantity-piece');
  const count = [...pieces].filter(piece => !piece.hidden).length + Number(button.dataset.adjust);
  pieces.forEach((piece, i) => { piece.hidden = i >= count; });
  card.querySelector('[data-adjust="-1"]').disabled = count === 0;
  card.querySelector('[data-adjust="1"]').disabled = count === pieces.length;
}

// 登记答案的顺序与输入格的 DOM 顺序一致。{sum} 表示两个加数都由孩子填写。
function renderExerciseQuestion(type, question, number, fields, {showUnderline = false} = {}) {
  const sum = type === 'equation' && !Array.isArray(question) ? question.sum : undefined;
  if (sum !== undefined) question = [{}, '+', {}, '=', sum];
  if (type === 'comparison') {
    const [left, right] = question;
    question = [left, {answer: left === right ? '=' : left < right ? '<' : '>'}, right];
  }
  let blank = 0;
  function input(expected, pictureAddend = false, digits) {
    if (typeof expected === 'number') digits ??= String(expected).length;
    const index = fields.length;
    fields.push({question: number, type, expected, digits, sum, pictureAddend, value: ''});
    const symbolClass = typeof expected === 'string' ? ' op-input' : '';
    return `<input class="form-control ans-input${symbolClass}${showUnderline ? ' ans-underline' : ''}" id="box-${index}" data-index="${index}"
      ${digits ? `data-digits="${digits}"` : ''} ${digits === 2 ? 'placeholder="_ _"' : ''}
      type="text" readonly inputmode="none" aria-label="第 ${number} 题第 ${++blank} 空">`;
  }

  if (type === 'relation') return renderQuantityRelation(question, input);
  if (type === 'picture') {
    const {left, right, operation, fixedEquals} = question;
    const addition = operation === '+';
    const total = left + right;
    const equation = addition ? [left, '+', right, '=', total] : [total, '−', right, '=', left];
    const dots = '<span class="dot"></span>'.repeat(left);
    const others = (addition ? '<span class="dot"></span>' : '<span class="dot removed"></span>').repeat(right);
    const description = addition ? `左边 ${left} 个，右边 ${right} 个` : `共 ${total} 个，划去 ${right} 个`;
    return `<div class="visual-q" data-exercise-question="multiple" data-exercise-question-background>
      <div class="objects" role="img" aria-label="${esc(description)}">${dots}<span class="gap"></span>${others}</div>
      <div class="brace-line" aria-hidden="true"><span>?</span></div>
      <div class="equation">${equation.map((value, i) => fixedEquals && i === 3 ? '=' : input(value, addition && (i === 0 || i === 2))).join('')}</div>
    </div>`;
  }

  const terms = question.map(term => typeof term === 'object' ? input(term.answer, false, term.digits) : esc(term));
  if (type === 'bond') {
    const numbers = terms.map((term, i) => typeof question[i] === 'object' ? term : numberBondNumber(term));
    return `<div data-exercise-question>${numberBondTemplate(...numbers)}</div>`;
  }
  if (type === 'sequence') {
    const cells = terms.map(term => `<div class="cell">${term}</div>`);
    return `<div class="pattern-row" data-exercise-question="multiple" data-exercise-static-selection>${cells.join('')}</div>`;
  }

  const operators = {'+': '加', '−': '减', '=': '等于'};
  const spoken = question.map(term => typeof term === 'object' ? '空格' : operators[term] ?? term);
  const equation = terms.map((term, i) => {
    if (typeof question[i] === 'object') return term;
    return `<span${i % 2 ? ' class="op"' : ''}>${term}</span>`;
  });
  return `<div class="calc-item" data-exercise-question="${blank > 1 ? 'multiple' : ''}"
    data-exercise-question-background role="group" aria-label="第 ${number} 题，${esc(spoken.join(' '))}">
    ${equation.join('')}
  </div>`;
}

function hasSequenceReview(content) {
  return (content.sections ?? [content]).some(section => section.type === 'sequence' && section.explainAfterSubmit);
}

function mountSequenceReview(root) {
  const template = document.createElement('template');
  template.innerHTML = sequenceTemplate({showNext: false});
  const panel = template.content.firstElementChild;
  const guide = mountSequenceGuide(root, panel);
  const dialog = mountStudyDialog(root, {title: '解题思路', content: panel, onClose: guide.stop});
  return {
    dialog,
    attach(grid, items) {
      grid.classList.add('with-review');
      [...grid.children].forEach((row, i) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'review-row';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn ui-button review-trigger';
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-label', '第 ' + (i + 1) + ' 排解题思路');
        button.textContent = '解题思路';
        row.replaceWith(wrapper);
        wrapper.append(row, button);
        button.onclick = () => {
          if (!grid.closest('[data-graded]')) return;
          dialog.show(button);
          guide.start(items[i]);
        };
      });
    }
  };
}

pageTypes.exercise = function exercisePage(config, content) {
  const withReview = hasSequenceReview(content);
  const sections = content.sections ?? [content];
  const maxAnswer = content.maxAnswer ?? exerciseAnswerMax;
  if (!Number.isInteger(maxAnswer) || maxAnswer < 0 || maxAnswer > exerciseAnswerMax) {
    throw new Error(`「${config.title}」的 maxAnswer 必须是 0～${exerciseAnswerMax} 的整数`);
  }
  const continuous = !!content.continuous;
  const byQuestion = content.scoreBy === 'question';
  const symbols = content.symbols ?? (sections.some(section => section.type === 'picture') ? ['+', '−', '='] : []);
  const grids = {equation: 'calc-grid', comparison: 'calc-grid comparison-grid', bond: 'split-grid', sequence: 'pattern-grid', picture: 'visual-grid', relation: 'quantity-grid'};
  for (const {type = 'equation', questions} of sections) {
    if (!Object.hasOwn(grids, type) || !(Array.isArray(questions) || typeof questions === 'function')) {
      throw new Error(`「${config.title}」的题型或题目数据无效：${type}`);
    }
  }
  const template = `
    <div class="layout exercise-buttons">
      <div class="main">
        <form class="exercise-panel card${content.colorOnly ? ' color-only' : ''}" aria-label="${esc(config.title)}">
          ${sections.map(({title = config.title, type = 'equation'}) => `
            <section class="exercise-section">
              <h2 class="section-title">${esc(title)}</h2>
              <div class="${grids[type]}" data-questions></div>
            </section>`).join('')}
          <div class="controls">
            <button class="btn ui-button ui-button--submit" data-submit type="submit">${byQuestion ? '提交' : '↑ 提交'}</button>
            <button class="btn ui-button" data-new-batch type="button">${byQuestion ? '换一组' : '↻ 换一批题'}</button>
            ${withReview ? '<button type="button" class="btn ui-button review-jump">↑ 找规律解题思路</button>' : ''}
          </div>
          <div class="${content.colorOnly ? 'visually-hidden' : 'score'}" id="score" role="status"></div>
        </form>
      </div>
      <div class="side"><div class="keypad" id="exercise-keypad"></div></div>
    </div>`;

  return {
    styles: ['shared/exercise-keypad.css', 'shared/exercise-layout.css', 'shared/number-bond.css',
      'shared/exercise-answer.css', 'shared/pages/exercise.css',
      ...(withReview ? ['shared/study-dialog.css', 'shared/lecture.css', 'shared/pages/sequence.css'] : [])],
    template,
    mount(root) {
      const form = root.querySelector('form');
      const review = withReview ? mountSequenceReview(root) : null;
      form.querySelector('.review-jump')?.addEventListener('click', () => {
        const button = form.querySelector('.review-row:has(.wrong) .review-trigger') ??
          form.querySelector('.review-trigger');
        button?.scrollIntoView({block: 'center', behavior: 'instant'});
        button?.focus({preventScroll: true});
      });
      const {source, target} = createExerciseInputChannel();
      const keypad = mountExerciseKeypad(root.getElementById('exercise-keypad'), {source});
      const selection = mountExerciseAnswers(form, {
        target,
        wrap: true,
        canInput: () => !review?.dialog.open,
        stayOnEdit: content.stayOnEdit,
        onWrite: replaceValue,
        maxNumber: input => fields[input.dataset.index].sum === undefined ? null : maxAnswer,
        symbolsFor(input) {
          const field = fields[input.dataset.index];
          if (field.type === 'comparison') return ['<', '=', '>'];
          return typeof field.expected === 'string' ? symbols : [];
        },
        onMove(next, {reveal = true} = {}) {
          if (!next) submit.setAttribute('data-ready', '');
          if (reveal && !root.host.hidden) revealNextAnswer(next ?? submit);
        }
      });
      form.addEventListener('click', event => {
        const button = event.target.closest('[data-pair], [data-adjust]');
        if (!button) return;
        selection.select(button.closest('.quantity-card').querySelector('.ans-input'));
        adjustQuantity(button);
      });
      const score = root.getElementById('score');
      const submit = form.querySelector('[data-submit]');
      const change = form.querySelector('[data-new-batch]');
      const containers = form.querySelectorAll('[data-questions]');
      const fields = [];
      const side = root.querySelector('.side');

      function showScore(text, solved = false) {
        if (review) form.toggleAttribute('data-graded', !!text);
        score.textContent = text;
        submit.classList.toggle('ui-button--submit', !(byQuestion && solved));
        change.classList.toggle('ui-button--primary', byQuestion && solved);
      }

      function newBatch() {
        review?.dialog.close();
        submit.removeAttribute('data-ready');
        fields.length = 0;
        selection.select(null);
        let number = 0;
        sections.forEach(({type = 'equation', questions}, index) => {
          const items = typeof questions === 'function' ? questions() : questions;
          if (type === 'equation') {
            for (const item of items) {
              if (Array.isArray(item)) continue;
              if (!Number.isInteger(item?.sum) || item.sum < 0 || item.sum > 2 * maxAnswer) {
                throw new Error(`「${config.title}」的目标和超出两个加数的范围`);
              }
            }
          }
          const grid = containers[index];
          grid.classList.toggle('long-equations', type === 'equation' && items.some(item => !Array.isArray(item) || item.length > 5));
          grid.innerHTML = items.map(item => renderExerciseQuestion(type, item, ++number, fields, sections[index])).join('');
          if (type === 'sequence' && sections[index].explainAfterSubmit) review.attach(grid, items);
        });
        selection.select(form.querySelector('.ans-input'));
        if (selection.active && !root.host.hidden) revealNextAnswer(selection.active);
        showScore('');
      }

      function revealNextAnswer(next) {
        // 仅在自动跳格超出可见题区时跟随，窄屏需扣除底部键盘。
        const anchor = continuous ? next.closest('[data-exercise-question]') ?? next : next;
        const answer = anchor.getBoundingClientRect();
        const pad = side.getBoundingClientRect();
        const host = root.host.getBoundingClientRect();
        const bottom = Math.min(window.innerHeight, host.bottom, pad.left < answer.right ? pad.top : Infinity);
        if (answer.bottom > bottom || answer.top < Math.max(0, host.top)) {
          anchor.scrollIntoView({behavior: 'instant', block: 'center', inline: 'nearest'});
        }
      }

      function replaceValue(active, value) {
        const field = fields[active.dataset.index];
        active.value = field.value = value;
        active.toggleAttribute('data-partial', !!value && value.length < field.digits);
        submit.removeAttribute('data-ready');
        const linked = field.sum !== undefined || field.pictureAddend;
        const affected = linked
          ? active.closest('[data-exercise-question]').querySelectorAll('.ans-input') : [active];
        for (const input of affected) {
          if (field.pictureAddend && !fields[input.dataset.index].pictureAddend) continue;
          input.classList.remove('correct', 'wrong');
          input.removeAttribute('aria-invalid');
        }
        showScore('');
      }

      form.addEventListener('submit', event => {
        event.preventDefault();
        submit.removeAttribute('data-ready');
        const {results, correct, total, unanswered} = gradeExerciseFields(fields, content.scoreBy, maxAnswer);
        for (const input of form.querySelectorAll('.ans-input')) {
          const result = results[input.dataset.index];
          input.classList.toggle('correct', result === 'correct');
          input.classList.toggle('wrong', result === 'wrong');
          input.setAttribute('aria-invalid', String(result === 'wrong'));
        }
        if (byQuestion) {
          const missing = unanswered ? ` · 漏填 ${unanswered} 空` : '';
          showScore(`答对 ${correct}/${total} 题${missing}`, correct === total);
        } else {
          showScore(`得分：${correct} / ${total}`);
          if (sections.length > 1) {
            score.style.color = correct === total ? 'var(--success)' :
              correct >= total * 0.7 ? 'var(--warning-text)' : 'var(--text-muted)';
          }
        }
      });

      root.host.addEventListener('study-cell-open', () => {
        if (selection.active && window.innerWidth <= 820) revealNextAnswer(selection.active);
      });
      change.addEventListener('click', newBatch);
      newBatch();
      return {
        onKeyDown(event) {
          if (review?.dialog.open) return;
          keypad.onKeyDown(event);
          if (event.key.toLowerCase() === 'r' && !event.repeat) newBatch();
        }
      };
    }
  };
};

pageTypes.exercise.dependencies = content => hasSequenceReview(content)
  ? ['shared/study-dialog.js', 'shared/pages/sequence.js'] : [];
