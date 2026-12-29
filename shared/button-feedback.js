// Each teaching area owns one cue. Pass the pending action only while waiting for a manual tap.
function createTapCue(scope, selector = 'button') {
  let current, visual;

  function clear() {
    current?.removeEventListener('click', clear, true);
    visual?.removeAttribute('data-tap-cue');
    current = visual = null;
  }

  function update(expected) {
    const targets = expected ? [...scope.querySelectorAll(selector)].filter(el =>
      !el.matches(':disabled') && !el.closest('[hidden], [inert], [aria-disabled="true"]')
    ) : [];
    const next = targets.length === 1 && targets[0] === expected ? expected : null;
    const part = next && (next.querySelector('[data-tap-cue-part]') || next);
    if (current === next && visual === part) return;
    clear();
    if (!next) return;
    current = next;
    visual = part;
    visual.setAttribute('data-tap-cue', '');
    current.addEventListener('click', clear, true);
  }

  return {update, clear};
}
