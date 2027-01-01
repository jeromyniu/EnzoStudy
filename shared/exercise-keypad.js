const exerciseDigitOrder = '1234567890';

// 仅渲染协议允许的按键，触屏与实体键盘发送相同的动作。
function mountExerciseKeypad(root, {source, title = '', hint = '', symbolLabel, renderSymbol}) {
  let keys;
  source.onState(({symbols, maxDigit, allowConfirm, canConfirm}) => {
    const mode = symbols.length ? (symbols.includes('<') ? 'comparison' : 'symbols') :
      allowConfirm ? 'range' : 'digits';
    if (!keys || mode !== root.dataset.mode || keys.symbols.length !== symbols.length ||
        symbols.some((symbol, index) => symbol !== keys.symbols[index])) {
      root.dataset.mode = mode;
      keys = renderExerciseKeys(root, {source, title, hint, symbols, allowConfirm, symbolLabel, renderSymbol});
    }
    keys.numbers.forEach((button, digit) => { button.disabled = digit > maxDigit; });
    if (keys.next) keys.next.disabled = !canConfirm;
  });
  return {onKeyDown: event => keys.onKeyDown(event)};
}

function renderExerciseKeys(root, {source, title, hint, symbols, allowConfirm, symbolLabel, renderSymbol}) {
  const digits = !symbols.length;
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
  // 显示顺序与实体键、禁用范围使用的数值索引分开。
  const digitButtons = [];
  if (digits) {
    for (const value of exerciseDigitOrder) {
      const button = makeButton(value, 'btn key digit-key', '输入 ' + value,
        () => source.send({type: 'digit', value}));
      digitButtons[Number(value)] = button;
      numbers.appendChild(button);
    }
  }
  setTitle(title);
  root.textContent = '';
  root.appendChild(heading);
  if (digits) root.appendChild(numbers);
  if (symbols.length) {
    const operators = document.createElement('div');
    operators.className = 'op-keypad';
    const names = {'<': '小于', '=': '等于', '>': '大于', '+': '加', '−': '减'};
    for (const [i, symbol] of symbols.entries()) {
      const button = makeButton(symbol, 'btn op-key', symbolLabel?.(symbol, i) ?? ('输入符号 ' + (names[symbol] ?? symbol)),
        () => source.send({type: 'symbol', value: symbol}));
      renderSymbol?.(button, symbol);
      operators.appendChild(button);
    }
    root.appendChild(operators);
  }
  const clear = makeButton('⌫', 'btn key key-clear', '退格', () => source.send({type: 'backspace'}));
  (digits ? numbers : root).appendChild(clear);
  const next = allowConfirm && makeButton('下一格', 'btn key-next', '确认数字并跳到下一格',
    () => source.send({type: 'confirm'}));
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
    if (digits && /^[0-9]$/.test(key)) button = digitButtons[Number(key)];
    else if (symbols.includes(key)) button = root.querySelectorAll('.op-key')[symbols.indexOf(key)];
    else if (key === 'Backspace' || key === 'Delete') button = root.querySelector('.key-clear');
    else if (key === 'Enter' && next && !next.disabled && !event.composedPath()[0]?.matches?.('button')) button = next;
    if (!button) return;
    event.preventDefault();
    if (!event.repeat || key === 'Backspace') button.click();
  }

  return {symbols, numbers: digitButtons, next, onKeyDown};
}
