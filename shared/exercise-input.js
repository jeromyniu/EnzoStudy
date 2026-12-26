// 每次挂载创建独立通道。同步传递纯数据，不共享组件实例、DOM 或答案。
// action: {type: 'digit' | 'symbol', value: string} 或 {type: 'backspace' | 'confirm'}
// state:  {symbols: string[], maxDigit: number, allowConfirm: boolean, canConfirm: boolean}
function createExerciseInputChannel() {
  const events = new EventTarget();
  const listen = (name, receive) => events.addEventListener(name, event => receive(event.detail));
  const send = (name, message) => events.dispatchEvent(new CustomEvent(name, {detail: Object.freeze(message)}));
  let state = Object.freeze({symbols: Object.freeze([]), maxDigit: 9, allowConfirm: false, canConfirm: false});

  return {
    source: {
      send({type, value}) {
        if (type === 'digit' && !state.symbols.length && typeof value === 'string' &&
            /^[0-9]$/.test(value) && Number(value) <= state.maxDigit) send('action', {type, value});
        else if (type === 'symbol' && state.symbols.includes(value)) send('action', {type, value});
        else if (type === 'backspace' || (type === 'confirm' && state.canConfirm)) send('action', {type});
      },
      onState(receive) {
        listen('state', receive);
        receive(state);
      }
    },
    target: {
      onAction: receive => listen('action', receive),
      publish({symbols = [], maxDigit = 9, allowConfirm = false, canConfirm = false}) {
        state = {symbols: Object.freeze([...symbols]), maxDigit, allowConfirm, canConfirm};
        send('state', state);
      }
    }
  };
}
