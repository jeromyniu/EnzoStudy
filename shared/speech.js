// 每个页卡独立持有一个播放器。引擎只负责一次播放，超时、抢占和迟到回调统一处理。
function createSpeechPlayer(win, {engine = createSpeechEngine(win), onState = () => {}} = {}) {
  let current;
  function finish(job, state) {
    if (current !== job) return;
    current = null;
    win.clearTimeout(job.timer);
    // cancel 可能同步触发 onerror，也可能等下一次 play 之后才回调。
    if (state !== 'done') job.controller.abort();
    onState(state);
  }
  function stop() {
    if (current) finish(current, 'idle');
  }
  function play({text, lang = 'zh-CN', rate = 1, clip}) {
    stop();
    if (!text?.trim()) return onState('empty');
    const job = {controller:new AbortController()};
    current = job;
    const fail = () => finish(job, 'error');
    const events = {
      signal:job.controller.signal,
      started() {
        if (current !== job || job.started) return;
        job.started = true;
        win.clearTimeout(job.timer);
        job.timer = win.setTimeout(fail, 10000 + text.length * 900);
        onState('playing', lang);
      },
      done:() => finish(job, 'done'),
      unsupported:() => finish(job, 'unsupported'),
      fail
    };
    job.timer = win.setTimeout(fail, 12000);
    onState('loading');
    if (current !== job) return;
    try {
      // 同步调用以保留触摸手势授权，同时接住异步引擎的加载失败。
      Promise.resolve(engine({text, lang, rate, clip}, events)).catch(fail);
    } catch {
      fail();
    }
  }
  return {play, stop};
}
