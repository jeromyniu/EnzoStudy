// node tests/page_idle.js
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('../shared/page-idle.js'), 'utf8');

async function check(native) {
  const queue = [], log = [], errors = [];
  let visibility;
  const window = native ? {requestIdleCallback: fn => queue.push(fn)} : {};
  const document = {hidden: true, addEventListener: (_, fn) => { visibility = fn; }};
  const start = vm.runInNewContext(source + '\npageIdle.start', {
    window, document, console: {error: (_, error) => errors.push(error.message)},
    setTimeout: fn => queue.push(fn)
  });
  const listen = window.onPageIdle;
  const flush = () => queue.shift()(native ? {timeRemaining: () => 0} : undefined);
  listen(() => log.push('first'));
  listen(() => log.push('cancelled'))();
  listen(() => { throw new Error('sync'); });
  listen(async () => { throw new Error('async'); });
  listen(() => log.push('last'));
  start();
  assert.equal(queue.length, 0);
  document.hidden = false;
  visibility();
  visibility();
  assert.equal(queue.length, 1);
  flush();
  if (native) assert.deepEqual(log, ['first']);
  while (queue.length) flush();
  await new Promise(setImmediate);
  assert.deepEqual(errors, ['sync', 'async']);
  assert.deepEqual(log, ['first', 'last']);
  listen(() => log.push('late'));
  document.hidden = true;
  flush();
  assert.equal(log.length, 2);
  document.hidden = false;
  visibility();
  flush();
  assert.deepEqual(log, ['first', 'last', 'late']);
  assert.equal(queue.length, 0);
}

Promise.all([check(true), check(false)]).then(() => console.log('page idle OK'));
