// 首屏就绪后，每次订阅在可见的空闲时段执行一次。晚注册的模块也能收到通知。
const pageIdle = (() => {
  const pending = new Set();
  let ready = false;
  let scheduled = false;

  function schedule() {
    if (!ready || scheduled || !pending.size || document.hidden) return;
    scheduled = true;
    if (window.requestIdleCallback) window.requestIdleCallback(flush, {timeout: 2000});
    else setTimeout(flush, 300);
  }

  function flush(deadline) {
    scheduled = false;
    if (document.hidden) return;
    for (const task of [...pending]) {
      if (!pending.delete(task)) continue;
      try {
        Promise.resolve(task.run(deadline)).catch(report);
      } catch (error) {
        report(error);
      }
      if (deadline && deadline.timeRemaining() < 1) break;
    }
    schedule();
  }

  function report(error) {
    console.error('页面空闲任务失败', error);
  }

  document.addEventListener('visibilitychange', schedule);
  return {
    start() { ready = true; schedule(); },
    subscribe(run) {
      const task = {run};
      pending.add(task);
      schedule();
      return () => pending.delete(task);
    }
  };
})();

window.onPageIdle = pageIdle.subscribe;
