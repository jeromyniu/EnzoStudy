function mountExerciseAnswers(root, {selectOnBackground = true, wrap = false, onSelect} = {}) {
  const questionSelector = '[data-exercise-question]';
  const inputSelector = '.ans-input:not(:disabled)';
  const isBlank = input => input.value.trim() === '' || input.value.length < Number(input.dataset.digits);
  let active = null;

  function select(input) {
    if (input === active) return;
    active?.classList.remove('selected');
    active = input;
    active?.classList.add('selected');
    onSelect?.(active);
  }

  function selectNext(input = active) {
    const inputs = [...root.querySelectorAll(`${questionSelector} ${inputSelector}`)];
    const next = inputs.slice(inputs.indexOf(input) + 1).find(isBlank) ?? (wrap ? inputs.find(isBlank) : null);
    if (next) select(next);
    return next;
  }

  root.addEventListener('focusin', event => {
    const input = event.target;
    if (input.matches(inputSelector) && input.closest(questionSelector)) select(input);
  });

  root.addEventListener('click', event => {
    const target = event.target;
    const question = target.closest?.(questionSelector);
    if (!question || !root.contains(question)) return;
    if (target.matches(inputSelector)) {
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
