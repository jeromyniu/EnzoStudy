// 钟面组件：以 24 小时秒数 T 为唯一正式时刻。手势期间只保存起点、累计角度和预览值，
// 预览不改 T；松手确认一次；取消恢复起点。三针角度全部由 ClockCore 从时刻推导。
function mountClock(container, options = {}) {
  const document = container.ownerDocument;
  const view = document.defaultView;
  const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const DRAG_THRESHOLD = 8;
  const SNAP_DURATION = 180;
  const EPSILON = 1e-6;

  function pointerAngle(clientX, clientY, centerX, centerY) {
    return (Math.atan2(clientX - centerX, centerY - clientY) * 180 / Math.PI + 360) % 360;
  }

  // 把角度差归一到 (-180°, 180°]，用于跨 12 点时仍保留方向和圈数。
  function normalizeSignedDelta(delta) {
    return ((delta + 540) % 360 + 360) % 360 - 180;
  }

  function normalizeDegrees(degrees) {
    return ((degrees % 360) + 360) % 360;
  }

  let T = ClockCore.normalize(options.time ?? 3 * 3600);
  let displayed = T;
  let paused = false;
  let autoSeconds = false;
  let showSeconds = options.showSeconds !== false;
  let secondTimer = 0;
  let gesture = null;
  let preview = null;              // 外部手势的预览来源 {source}
  const externalGestures = new Set();

  function emit(payload) {
    options.onTimeChange?.(payload);
  }

  function canAutoRun() {
    return autoSeconds && showSeconds && !paused && !gesture && externalGestures.size === 0;
  }

  function clearSecondTimer() {
    if (!secondTimer) return;
    view.clearTimeout(secondTimer);
    secondTimer = 0;
  }

  function scheduleSecond() {
    clearSecondTimer();
    if (!canAutoRun()) return;
    secondTimer = view.setTimeout(tickSecond, 1000);
  }

  function tickSecond() {
    secondTimer = 0;
    if (!canAutoRun()) return;
    commit(T + 1, 'auto');
    if (canAutoRun()) secondTimer = view.setTimeout(tickSecond, 1000);
  }

  // ----- 钟面 DOM -----
  const center = 110;
  const dotRing = 100.8;
  const dotRadius = 2.6;
  const secondDotRing = 103;
  const secondDotRadius = 2.2;
  const ticks = Array.from({length: 60}, (_, index) => {
    const major = index % 5 === 0;
    const inner = major ? 99 : 100.8;
    const outer = 102.4;
    return `<line class="clock-tick${major ? ' clock-tick--major' : ''}" x1="${center}" y1="${center - outer}" x2="${center}" y2="${center - inner}" transform="rotate(${index * 6} ${center} ${center})"></line>`;
  }).join('');

  container.innerHTML = `
    <svg class="clock-dial" viewBox="0 0 220 220" aria-hidden="true" focusable="false">
      <circle class="clock-rim" cx="${center}" cy="${center}" r="103.2"></circle>
      ${ticks}
      <circle class="clock-dot clock-dot--hour" cx="${center}" cy="${center - dotRing}" r="${dotRadius}"></circle>
      <circle class="clock-dot clock-dot--minute" cx="${center}" cy="${center - dotRing}" r="${dotRadius}"></circle>
      <circle class="clock-dot clock-dot--second" cx="${center}" cy="${center - secondDotRing}" r="${secondDotRadius}"></circle>
    </svg>
    ${HOURS.map(value => `<span class="clock-number" aria-hidden="true" style="--hour:${value}"><span class="clock-number-text">${value}</span></span>`).join('')}
    <button type="button" class="clock-hand clock-hand--minute" aria-label="分针"><span class="clock-hand-bar"></span></button>
    <button type="button" class="clock-hand clock-hand--hour" aria-label="时针"><span class="clock-hand-bar"></span></button>
    <span class="clock-hand clock-hand--second" aria-hidden="true"><span class="clock-hand-bar"></span></span>
    <span class="clock-pin" aria-hidden="true"></span>
  `;

  const hourHand = container.querySelector('.clock-hand--hour');
  const minuteHand = container.querySelector('.clock-hand--minute');
  const secondHand = container.querySelector('.clock-hand--second');
  const hourDot = container.querySelector('.clock-dot--hour');
  const minuteDot = container.querySelector('.clock-dot--minute');
  const secondDot = container.querySelector('.clock-dot--second');

  function setDotAngle(dot, degrees) {
    dot.setAttribute('transform', `rotate(${degrees} ${center} ${center})`);
  }

  const handAnimations = new Map();

  function stopHandAnimation(hand) {
    const running = handAnimations.get(hand);
    if (running) {
      running.cancel();
      handAnimations.delete(hand);
    }
  }

  function cancelAllAnimations() {
    for (const hand of [hourHand, minuteHand, secondHand]) stopHandAnimation(hand);
  }

  function setHandAngle(hand, degrees) {
    stopHandAnimation(hand);
    hand.style.setProperty('--angle', `${degrees}deg`);
  }

  // 表现层吸附动画：只负责显示从 from 到 to 的收拢，不读写时刻、不触发回调。
  function animateHand(hand, fromDegrees, toDegrees) {
    if (typeof hand.animate !== 'function') return;
    stopHandAnimation(hand);
    const from = normalizeDegrees(fromDegrees);
    const to = normalizeDegrees(toDegrees);
    const delta = normalizeSignedDelta(to - from);
    if (Math.abs(delta) < 0.5) return;
    const animation = hand.animate(
      [{transform: `rotate(${from}deg)`}, {transform: `rotate(${from + delta}deg)`}],
      {duration: SNAP_DURATION, easing: 'ease-out'}
    );
    handAnimations.set(hand, animation);
    const clear = () => {
      if (handAnimations.get(hand) === animation) handAnimations.delete(hand);
    };
    animation.finished.then(clear, clear);
  }

  function updateClockLabel(seconds) {
    container.setAttribute('aria-label', `钟面显示 ${ClockCore.describe(seconds)}`);
  }

  // 唯一渲染出口：只更新钟面外观，不改正式 T、不触发回调。
  function render(seconds) {
    const value = ClockCore.normalize(seconds);
    const angle = ClockCore.angles(value);
    setHandAngle(hourHand, angle.hour);
    setHandAngle(minuteHand, angle.minute);
    setHandAngle(secondHand, angle.second);
    setDotAngle(hourDot, angle.hour);
    setDotAngle(minuteDot, angle.minute);
    setDotAngle(secondDot, angle.second);
    updateClockLabel(value);
    displayed = value;
  }

  function renderHourOnly(degrees) {
    stopHandAnimation(hourHand);
    hourHand.style.setProperty('--angle', `${degrees}deg`);
    setDotAngle(hourDot, degrees);
  }

  // 确认：写入正式 T，一次手势或操作只触发一次 commit 回调。
  // 若最终值与正式 T 相同，但此前显示过不同的预览值，仍需重绘并回调恢复显示。
  function commit(next, source) {
    const value = ClockCore.normalize(next);
    const previousT = T;
    const changed = Math.abs(value - previousT) >= EPSILON;
    const displayDiffers = Math.abs(value - displayed) >= EPSILON;
    T = value;
    preview = null;
    if (changed || displayDiffers) {
      render(T);
      emit({time: T, source, phase: 'commit'});
    }
  }

  // ----- 指针手势 -----
  function centerOfClock() {
    const rect = container.getBoundingClientRect();
    return {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2};
  }

  function onPointerMove(event) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    updateGesture(gesture, event);
  }

  function onPointerUp(event) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    updateGesture(gesture, event);
    const current = gesture;
    if (!current) return;
    if (current.kind === 'hour') finishHourGesture(current);
    else if (current.kind === 'minute') finishMinuteGesture(current);
    else finishSecondGesture(current);
  }

  function onPointerCancel(event) {
    if (gesture && event.pointerId === gesture.pointerId) cancelCurrentGesture();
  }

  function onWindowBlur() {
    if (gesture) cancelCurrentGesture();
  }

  function attachWindow() {
    view.addEventListener('pointermove', onPointerMove, true);
    view.addEventListener('pointerup', onPointerUp, true);
    view.addEventListener('pointercancel', onPointerCancel, true);
    view.addEventListener('blur', onWindowBlur);
  }

  function detachWindow() {
    view.removeEventListener('pointermove', onPointerMove, true);
    view.removeEventListener('pointerup', onPointerUp, true);
    view.removeEventListener('pointercancel', onPointerCancel, true);
    view.removeEventListener('blur', onWindowBlur);
  }

  function endGesture() {
    gesture = null;
    detachWindow();
  }

  function startGesture(kind, event) {
    if (event.button !== 0 || !event.isPrimary || gesture || externalGestures.size) return;
    if (kind === 'second' && !showSeconds) return;
    const centerPoint = centerOfClock();
    clearSecondTimer();
    cancelAllAnimations();
    render(T);
    gesture = {
      kind,
      pointerId: event.pointerId,
      startT: T,
      startX: event.clientX,
      startY: event.clientY,
      centerX: centerPoint.x,
      centerY: centerPoint.y,
      lastAngle: pointerAngle(event.clientX, event.clientY, centerPoint.x, centerPoint.y),
      accumDeg: 0,
      startHourAngle: ClockCore.angles(T).hour,
      moved: false
    };
    attachWindow();
  }

  function updateGesture(current, event) {
    // 三根指针都先过拖动阈值；未达阈值视为轻点，不累积角度、不触发磁吸或提交。
    // 首次越过阈值时仍从最初按下的角度累计，后续慢速小幅移动不会丢失。
    if (!current.moved) {
      const distance = Math.hypot(event.clientX - current.startX, event.clientY - current.startY);
      if (distance < DRAG_THRESHOLD) return;
      current.moved = true;
    }
    if (event.cancelable) event.preventDefault();
    const angle = pointerAngle(event.clientX, event.clientY, current.centerX, current.centerY);
    const delta = normalizeSignedDelta(angle - current.lastAngle);
    current.lastAngle = angle;
    if (!delta) return;
    current.accumDeg += delta;

    if (current.kind === 'hour') {
      renderHourOnly(current.startHourAngle + current.accumDeg);
      return;
    }
    if (current.kind === 'minute') {
      // 每一步都从 startT 与累计角度重算；磁吸只作用于预览，不清空 accumDeg。
      const raw = ClockCore.normalize(current.startT + current.accumDeg * 10);
      applyPreview(ClockCore.magnetMinute(raw), 'minute');
      return;
    }
    const raw = ClockCore.normalize(current.startT + current.accumDeg / 6);
    applyPreview(raw, 'second');
  }

  function applyPreview(value, source) {
    render(value);
    emit({time: value, source, phase: 'preview'});
  }

  function finishHourGesture(current) {
    const moved = current.moved;
    const startT = current.startT;
    const accumDeg = current.accumDeg;
    const startAngle = current.startHourAngle;
    const startAngles = ClockCore.angles(startT);
    const oldHourVisual = normalizeDegrees(startAngle + accumDeg);
    endGesture();
    if (!moved) {
      scheduleSecond();
      return;
    }
    const finalT = ClockCore.snapHour(startT, accumDeg);
    // 先提交正式时刻，再从旧视觉位置播放收拢动画；动画不写时间。
    commit(finalT, 'hour');
    render(T);
    const target = ClockCore.angles(T);
    animateHand(hourHand, oldHourVisual, target.hour);
    animateHand(minuteHand, startAngles.minute, target.minute);
    animateHand(secondHand, startAngles.second, target.second);
    scheduleSecond();
  }

  function finishMinuteGesture(current) {
    const moved = current.moved;
    endGesture();
    if (!moved) {
      scheduleSecond();
      return;
    }
    const finalT = ClockCore.magnetMinute(ClockCore.normalize(current.startT + current.accumDeg * 10));
    commit(finalT, 'minute');
    scheduleSecond();
  }

  function finishSecondGesture(current) {
    const moved = current.moved;
    const raw = ClockCore.normalize(current.startT + current.accumDeg / 6);
    const finalT = ClockCore.normalize(Math.round(raw));
    const fromAngle = ClockCore.angles(raw).second;
    endGesture();
    if (!moved) {
      scheduleSecond();
      return;
    }
    commit(finalT, 'second');
    render(T);
    animateHand(secondHand, fromAngle, ClockCore.angles(T).second);
    scheduleSecond();
  }

  // 取消：丢弃手势临时值，按正式 T 重绘并回调 cancel；正式 T 未被修改，无需回滚。
  function cancelCurrentGesture() {
    if (!gesture) return;
    const kind = gesture.kind;
    endGesture();
    render(T);
    emit({time: T, source: kind, phase: 'cancel'});
    scheduleSecond();
  }

  // ----- 外部手势（时间带等） -----
  function beginExternalGesture(source) {
    externalGestures.add(source);
    clearSecondTimer();
  }

  function endExternalGesture(source) {
    externalGestures.delete(source);
    scheduleSecond();
  }

  function previewTime(seconds, {source = 'external'} = {}) {
    const value = ClockCore.normalize(seconds);
    preview = {source};
    render(value);
    emit({time: value, source, phase: 'preview'});
  }

  function cancelExternalGesture(source) {
    if (!preview) return;
    if (source != null && preview.source !== source) return;
    const sourceName = source ?? preview.source;
    preview = null;
    render(T);
    emit({time: T, source: sourceName, phase: 'cancel'});
  }

  function setTime(seconds, {source = 'external', animate = false} = {}) {
    const value = ClockCore.normalize(seconds);
    if (animate) {
      const from = ClockCore.angles(displayed);
      commit(value, source);
      render(T);
      const to = ClockCore.angles(T);
      animateHand(hourHand, from.hour, to.hour);
      animateHand(minuteHand, from.minute, to.minute);
      animateHand(secondHand, from.second, to.second);
      return;
    }
    commit(value, source);
  }

  function cancelDrag() {
    if (gesture) cancelCurrentGesture();
    if (preview) cancelExternalGesture();
    cancelAllAnimations();
    render(T);
  }

  function setPaused(value) {
    paused = !!value;
    if (paused) clearSecondTimer();
    else scheduleSecond();
  }

  function setAutoSeconds(enabled) {
    autoSeconds = !!enabled;
    if (!autoSeconds) {
      clearSecondTimer();
      return;
    }
    scheduleSecond();
  }

  // 显示/隐藏秒针：隐藏时同时隐藏刻度圆点上的秒针点，取消进行中的秒针手势并停止自动走秒。
  function setShowSeconds(enabled) {
    showSeconds = !!enabled;
    container.classList.toggle('clock--no-seconds', !showSeconds);
    if (!showSeconds) {
      if (gesture && gesture.kind === 'second') cancelCurrentGesture();
      autoSeconds = false;
      clearSecondTimer();
      return;
    }
    if (autoSeconds) scheduleSecond();
  }

  // ----- 事件绑定 -----
  hourHand.addEventListener('pointerdown', event => startGesture('hour', event));
  minuteHand.addEventListener('pointerdown', event => startGesture('minute', event));
  secondHand.addEventListener('pointerdown', event => startGesture('second', event));

  minuteHand.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const step = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -30
      : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 30 : 0;
    if (!step) return;
    event.preventDefault();
    if (gesture) return;
    cancelAllAnimations();
    commit(ClockCore.normalize(T + step * 10), 'minute');
  });

  // 初始状态：只渲染，不触发回调；页卡挂载完成后自行调用一次 render。
  container.classList.add('clock');
  container.classList.toggle('clock--no-seconds', !showSeconds);
  hourHand.setAttribute('aria-label', '时针，短，拖动拨动');
  minuteHand.setAttribute('aria-label', '分针，长，拖动或按方向键每次转 30 度');
  render(T);

  return {
    cancelDrag,
    setPaused,
    setAutoSeconds,
    setShowSeconds,
    setTime,
    previewTime,
    beginExternalGesture,
    cancelExternalGesture,
    endExternalGesture,
    get showSeconds() {
      return showSeconds;
    },
    get time() {
      return T;
    }
  };
}
