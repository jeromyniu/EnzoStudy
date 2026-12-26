function mountExerciseAnswers(root, {
  target, selectOnBackground = true, wrap = false, stayOnEdit = false, onWrite, onMove,
  maxNumber, symbolsFor, canInput = () => true
} = {}) {
  const questionSelector = '[data-exercise-question]';
  const inputSelector = '.ans-input:not(:disabled)';
  const isBlank = input => input.value.trim() === '' || input.value.length < Number(input.dataset.digits);
  const inputs = () => [...root.querySelectorAll(`${questionSelector} ${inputSelector}`)];
  let active = null;
  let editing = false;
  const trail = [];
  let prefix = '';

  function updatePrefix(value) {
    prefix = value;
    const limit = active ? maxNumber?.(active) : null;
    target?.publish({
      symbols: active ? symbolsFor?.(active) : [],
      maxDigit: limit == null ? 9 : Math.min(9, limit - Number(prefix) * 10),
      allowConfirm: limit >= 10,
      canConfirm: !!prefix
    });
  }

  function select(input, automatic = false) {
    if (input === active) return;
    const followFocus = automatic && active?.matches(':focus');
    active?.classList.remove('selected');
    active = input;
    // 手动选中完整答案才进入改答。删空仍保留状态，自动回退则继续原作答流程。
    editing = stayOnEdit && !automatic && !!input && !isBlank(input);
    active?.classList.add('selected');
    if (!automatic) trail.length = 0;
    updatePrefix('');
    if (followFocus) active?.focus({preventScroll: true});
  }

  function selectNext(input = active) {
    const all = inputs();
    const next = all.slice(all.indexOf(input) + 1).find(isBlank) ?? (wrap ? all.find(isBlank) : null);
    if (next) {
      trail.push(input);
      select(next, true);
    }
    onMove?.(next);
    return next;
  }

  // 固定位数按长度跳格。多解题仅在当前值还能追加数字时等待确认。
  function write(key) {
    if (!active) return;
    const digits = Number(active.dataset.digits);
    const limit = maxNumber?.(active);
    const append = digits && active.value.length < digits;
    const value = (append ? active.value : prefix) + key;
    if (limit != null && Number(value) > limit) return;
    onWrite(active, value);
    if (value.length < digits) return;
    if (limit != null && Number(value) > 0 && Number(value) * 10 <= limit) {
      updatePrefix(value);
      return;
    }
    confirm();
  }

  function confirm() {
    if (prefix) updatePrefix('');
    if (editing) {
      if (!inputs().some(isBlank)) onMove?.(null, {reveal: false});
      return;
    }
    // 全部填完后，继续在最后一格输入也属于改答。
    if (!selectNext() && stayOnEdit) {
      editing = true;
      trail.length = 0;
    }
  }

  function backspace() {
    if (!active) return;
    if (!active.value && trail.length) {
      select(trail.pop(), true);
      onMove?.(active);
    }
    const value = active.value.slice(0, -1);
    onWrite(active, value);
    if (maxNumber?.(active) != null) updatePrefix(value);
  }

  target?.onAction(({type, value}) => {
    if (!active || !canInput()) return;
    if (type === 'digit' || type === 'symbol') write(value);
    else if (type === 'backspace') backspace();
    else if (type === 'confirm' && prefix) confirm();
  });

  root.addEventListener('focusin', event => {
    const input = event.target;
    if (input.matches(inputSelector) && input.closest(questionSelector)) select(input);
  });

  root.addEventListener('click', event => {
    const target = event.target;
    const question = target.closest?.(questionSelector);
    if (!question || !root.contains(question)) return;
    if (target.matches(inputSelector)) {
      trail.length = 0;
      select(target);
      return;
    }
    if (!selectOnBackground || target.closest('button, a[href], input, select, textarea, summary, [contenteditable]')) return;
    const inputs = [...question.querySelectorAll(inputSelector)];
    const input = inputs.find(isBlank) ?? inputs[0];
    if (!input) return;
    select(input);
    input.focus({ preventScroll: true });
  });

  return {
    get active() { return active; },
    select,
    selectNext
  };
}
