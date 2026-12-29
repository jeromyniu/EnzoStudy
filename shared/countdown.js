// 每个页卡有独立的作答时钟。用实际经过的毫秒判定截止，只在显示秒数改变时刷新。
function mountCountdown(root, label, {onExpire, pauseOnHide = false, format = seconds => '剩余 ' + seconds + ' 秒'}) {
  let duration = 0;
  let startedAt = 0;
  let pausedAt = null;
  let timer;

  function elapsed() {
    return Math.min(duration, (pausedAt ?? performance.now()) - startedAt);
  }

  function stop() {
    clearTimeout(timer);
    duration = 0;
    pausedAt = null;
    label.textContent = '';
  }

  function tick() {
    const remaining = duration - elapsed();
    if (remaining <= 0) {
      // 回调可能立刻开始下一题，先结束本轮。
      stop();
      onExpire();
      return;
    }
    const seconds = Math.ceil(remaining / 1000);
    label.textContent = format(seconds);
    timer = setTimeout(tick, remaining - (seconds - 1) * 1000);
  }

  function start(milliseconds) {
    stop();
    duration = milliseconds;
    startedAt = performance.now();
    tick();
  }

  root.host.addEventListener('study-cell-hide', () => {
    if (!pauseOnHide) {
      stop();
    } else if (duration && pausedAt === null) {
      pausedAt = performance.now();
      clearTimeout(timer);
    }
  });
  root.host.addEventListener('study-cell-open', () => {
    if (pausedAt === null) return;
    startedAt += performance.now() - pausedAt;
    pausedAt = null;
    tick();
  });

  return {
    start,
    stop,
    get active() { return duration > 0; },
    get paused() { return pausedAt !== null; },
    get elapsed() { return elapsed(); },
    get expired() { return duration > 0 && elapsed() >= duration; }
  };
}
