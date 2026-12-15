// Renders keys and reports actions. The page owns the active field and answer rules.
const exerciseKeypadMax = 20;

function mountExerciseKeypad(root, {
  maxNumber,
  symbols = [],
  title = '',
  hint = '',
  clearLabel = '清除',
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
  const lastNumber = maxNumber === null ? -1 : maxNumber > 10 ? exerciseKeypadMax : maxNumber;
  for (let number = 0; number <= lastNumber; number++) {
    numbers.appendChild(makeButton(String(number), 'btn key', '输入 ' + number,
      () => onNumber(number)));
  }

  setTitle(title);
  root.textContent = '';
  root.appendChild(heading);
  if (lastNumber >= 0) root.appendChild(numbers);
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
    (symbols.length || lastNumber < 0 ? root : numbers).appendChild(clear);
  }
  if (hint) {
    const footer = document.createElement('div');
    footer.className = 'keypad-foot';
    footer.textContent = hint;
    root.appendChild(footer);
  }

  let currentLimit = lastNumber;
  function setNumberLimit(limit = lastNumber) {
    if (currentLimit === limit) return;
    currentLimit = limit;
    for (let number = 0; number <= lastNumber; number++) {
      numbers.children[number].disabled = number > limit;
    }
  }
  return {setTitle, setNumberLimit};
}
