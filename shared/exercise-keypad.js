// Renders keys and reports actions. The page owns the active field and answer rules.

function mountExerciseKeypad(root, {
  digits = true,
  symbols = [],
  title = '',
  hint = '',
  clearLabel = '⌫',
  onNext,
  onNumber,
  onSymbol,
  onClear
}) {
  const document = root.ownerDocument;
  const heading = document.createElement('div');
  heading.className = 'keypad-title';

  function setTitle(value) {
    heading.textContent = value;
    heading.hidden = !value;
  }

  function makeButton(label, classes, accessibleLabel, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = classes;
    button.textContent = label;
    button.setAttribute('aria-label', accessibleLabel);
    button.onclick = action;
    return button;
  }

  const numbers = document.createElement('div');
  numbers.className = 'keypad-grid';
  for (let number = 0; digits && number <= 9; number++) {
    numbers.appendChild(makeButton(String(number), 'btn key', '输入 ' + number,
      () => onNumber(number)));
  }

  setTitle(title);
  root.textContent = '';
  root.appendChild(heading);
  if (digits) root.appendChild(numbers);
  if (symbols.length) {
    const operators = document.createElement('div');
    operators.className = 'op-keypad';
    const names = {'<': '小于', '=': '等于', '>': '大于', '+': '加', '−': '减'};
    for (const symbol of symbols) {
      operators.appendChild(makeButton(symbol, 'btn op-key', '输入符号 ' + (names[symbol] ?? symbol),
        () => onSymbol(symbol)));
    }
    root.appendChild(operators);
  }
  if (onClear) {
    const clear = makeButton(clearLabel, 'btn key key-clear', clearLabel === '⌫' ? '退格' : '清除', onClear);
    (symbols.length || !digits ? root : numbers).appendChild(clear);
  }
  const next = onNext && makeButton('下一格', 'btn key-next', '确认数字并跳到下一格', onNext);
  if (next) numbers.appendChild(next);
  if (hint) {
    const footer = document.createElement('div');
    footer.className = 'keypad-foot';
    footer.textContent = hint;
    root.appendChild(footer);
  }

  function onKeyDown(event) {
    const key = event.key === '-' ? '−' : event.key;
    let button;
    if (digits && /^[0-9]$/.test(key)) button = numbers.children[Number(key)];
    else if (symbols.includes(key)) button = root.querySelectorAll('.op-key')[symbols.indexOf(key)];
    else if (key === 'Backspace' || key === 'Delete') button = root.querySelector('.key-clear');
    else if (key === 'Enter' && next && !next.disabled && !event.composedPath()[0]?.matches?.('button')) button = next;
    if (!button) return;
    event.preventDefault();
    if (!event.repeat || key === 'Backspace') button.click();
  }

  function setPrefix(prefix, limit) {
    if (!digits) return;
    if (next) next.disabled = !prefix;
    for (let i = 0; i <= 9; i++) numbers.children[i].disabled = Number(prefix + i) > limit;
  }
  return {setTitle, setPrefix, onKeyDown};
}
