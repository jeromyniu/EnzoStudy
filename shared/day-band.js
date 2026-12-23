// 通用 24 小时环形时间盘：昼夜分段弧、游标、点按/拖动/键盘与松手吸附。
// 只认时刻与分段数据，不感知生活事件；拖动过程按「开始、预览、确认/取消、结束」通知页卡。
// dragHandles 可传入叠放在圆环上的按钮：轻点交给按钮自身 click，按住拖动则按圆环拨时间。
function mountDayBand(container, options = {}) {
  const DAY = 86400;
  const view = container.ownerDocument.defaultView;
  const DRAG_THRESHOLD = 8;
  const start = ClockCore.normalize(options.start ?? 6 * 3600);
  const span = options.span ?? DAY;
  const step = options.step ?? 3600;
  // 同心圆环：每环是一条 base 线，上方按时刻叠加彩色分段线；未传 rings 时兼容单个 segments 环。
  const rings = options.rings ?? [{radius: 39, width: 4.5, segments: options.segments ?? []}];
  const dragHandles = options.dragHandles ?? [];

  let current = ClockCore.normalize(options.value ?? start);
  let dragging = false;
  let pointerId = null;
  let gestureStartValue = current;
  let previewValue = current;
  let ringRect = null;
  let pending = null;          // 在 dragHandles 上按下但尚未超过拖动阈值：{pointerId, startX, startY}
  let suppressClick = false;   // 从按钮拖动圆环后吞掉紧随其后的 click，避免又切回事件时刻

  function relativeOf(seconds) {
    return ((ClockCore.normalize(seconds) - start) % DAY + DAY) % DAY;
  }

  function fromRelative(relative) {
    return ClockCore.normalize(start + relative);
  }

  function snapToBand(seconds) {
    const relative = relativeOf(seconds);
    return ClockCore.normalize(start + Math.round(relative / step) * step);
  }

  function segmentSpan(segment) {
    let from = ((segment.start - start) % DAY + DAY) % DAY;
    let to = ((segment.end - start) % DAY + DAY) % DAY;
    if (to <= from) to += DAY;
    from = Math.max(0, Math.min(span, from));
    to = Math.max(0, Math.min(span, to));
    return {
      left: span > 0 ? from / span * 100 : 0,
      width: span > 0 ? Math.max(0, to - from) / span * 100 : 0
    };
  }

  const ringsHtml = rings.map(ring => {
    const lineWidth = ring.width ?? 4.5;
    const segmentsHtml = (ring.segments ?? []).map(segment => {
      const box = segmentSpan(segment);
      const width = Math.min(100, box.width);
      return `<circle class="day-band-segment day-band-segment--${segment.tone}" cx="50" cy="50" r="${ring.radius}" pathLength="100" stroke-width="${lineWidth}" stroke-dasharray="${width.toFixed(3)} ${(100 - width).toFixed(3)}" stroke-dashoffset="${(-box.left).toFixed(3)}"></circle>`;
    }).join('');
    return `<circle class="day-band-base" cx="50" cy="50" r="${ring.radius}" stroke-width="${lineWidth}"></circle><g transform="rotate(-90 50 50)">${segmentsHtml}</g>`;
  }).join('');

  container.classList.add('day-band');
  container.setAttribute('role', 'slider');
  container.setAttribute('tabindex', '0');
  container.setAttribute('aria-label', options.label ?? '一天时间');
  container.setAttribute('aria-valuemin', '0');
  container.setAttribute('aria-valuemax', String(Math.round(span / 60)));
  container.innerHTML = `
    <div class="day-band-ring">
      <svg class="day-band-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        ${ringsHtml}
      </svg>
      <span class="day-band-cursor" aria-hidden="true"></span>
    </div>
  `;

  // 纯渲染：只更新游标角度与 aria，不触发任何回调。
  function updateVisual(seconds) {
    const relative = relativeOf(seconds);
    const angle = span > 0 ? relative / span * 360 : 0;
    container.style.setProperty('--angle', `${angle.toFixed(3)}deg`);
    container.setAttribute('aria-valuenow', String(Math.round(relative / 60)));
    container.setAttribute('aria-valuetext', options.formatValue ? options.formatValue(seconds) : '');
  }

  function pointerValue(event) {
    if (!ringRect || ringRect.width <= 0 || ringRect.height <= 0) return current;
    const centerX = ringRect.left + ringRect.width / 2;
    const centerY = ringRect.top + ringRect.height / 2;
    const dx = event.clientX - centerX;
    const dy = event.clientY - centerY;
    if (Math.hypot(dx, dy) < 1) return current;
    const angle = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
    return ClockCore.normalize(start + angle / 360 * span);
  }

  function applyPreview(seconds) {
    previewValue = seconds;
    updateVisual(previewValue);
    options.onPreview?.(previewValue);
  }

  function attachPointer() {
    view.addEventListener('pointermove', onPointerMove, true);
    view.addEventListener('pointerup', onPointerUp, true);
    view.addEventListener('pointercancel', onPointerCancel, true);
    view.addEventListener('blur', onWindowBlur);
  }

  function detachPointer() {
    view.removeEventListener('pointermove', onPointerMove, true);
    view.removeEventListener('pointerup', onPointerUp, true);
    view.removeEventListener('pointercancel', onPointerCancel, true);
    view.removeEventListener('blur', onWindowBlur);
  }

  function stopPointer() {
    dragging = false;
    pointerId = null;
    ringRect = null;
    pending = null;
    detachPointer();
  }

  function beginDrag(event, pointer) {
    dragging = true;
    pointerId = pointer;
    ringRect = container.getBoundingClientRect();
    gestureStartValue = current;
    previewValue = current;
    options.onGestureStart?.(gestureStartValue);
    applyPreview(pointerValue(event));
  }

  function onPointerDown(event) {
    if (event.button !== 0 || !event.isPrimary || dragging || pending) return;
    event.preventDefault();
    container.focus?.({preventScroll: true});
    attachPointer();
    beginDrag(event, event.pointerId);
  }

  function onHandlePointerDown(event) {
    if (event.button !== 0 || !event.isPrimary || dragging || pending) return;
    suppressClick = false;
    // 不 preventDefault：保留按钮聚焦与轻点 click；超过阈值才转为圆环拖动。
    pending = {pointerId: event.pointerId, startX: event.clientX, startY: event.clientY};
    attachPointer();
  }

  function onHandleClick(event) {
    if (!suppressClick) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function onPointerMove(event) {
    if (pending) {
      if (event.pointerId !== pending.pointerId) return;
      const distance = Math.hypot(event.clientX - pending.startX, event.clientY - pending.startY);
      if (distance < DRAG_THRESHOLD) return;
      if (event.cancelable) event.preventDefault();
      const pointer = pending.pointerId;
      pending = null;
      suppressClick = true;
      view.setTimeout(() => {
        suppressClick = false;
      }, 0);
      beginDrag(event, pointer);
      return;
    }
    if (!dragging || event.pointerId !== pointerId) return;
    if (event.cancelable) event.preventDefault();
    applyPreview(pointerValue(event));
  }

  function onPointerUp(event) {
    if (pending) {
      if (event.pointerId !== pending.pointerId) return;
      stopPointer();
      return;
    }
    if (!dragging || event.pointerId !== pointerId) return;
    const snapped = snapToBand(pointerValue(event));
    // 先解除回写限制，再确认吸附结果，最后结束手势；页卡回流 setValue 才会被接受。
    stopPointer();
    current = snapped;
    updateVisual(current);
    options.onConfirm?.(snapped);
    options.onGestureEnd?.();
  }

  function cancelPointer() {
    if (!dragging) return;
    stopPointer();
    previewValue = gestureStartValue;
    current = gestureStartValue;
    updateVisual(current);
    options.onCancel?.(gestureStartValue);
    options.onGestureEnd?.();
  }

  function onPointerCancel(event) {
    if (pending && event.pointerId === pending.pointerId) {
      stopPointer();
      return;
    }
    if (dragging && event.pointerId === pointerId) cancelPointer();
  }

  function onWindowBlur() {
    if (pending) {
      stopPointer();
      return;
    }
    if (dragging) cancelPointer();
  }

  container.addEventListener('pointerdown', onPointerDown);

  dragHandles.forEach(handle => {
    handle.addEventListener('pointerdown', onHandlePointerDown);
    handle.addEventListener('click', onHandleClick, true);
  });

  container.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    // 拖动或等待判定期间不响应方向键、Home、End，避免与拖动预览互相覆盖。
    if (dragging || pending) return;
    const relative = relativeOf(current);
    let nextRelative;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') nextRelative = relative + step;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') nextRelative = relative - step;
    else if (event.key === 'Home') nextRelative = 0;
    else if (event.key === 'End') nextRelative = span - step;
    else return;
    event.preventDefault();
    nextRelative = ((nextRelative % span) + span) % span;
    const next = fromRelative(nextRelative);
    current = next;
    updateVisual(current);
    options.onConfirm?.(next);
  });

  function setValue(seconds) {
    if (dragging) return;
    current = ClockCore.normalize(seconds);
    updateVisual(current);
  }

  function cancelDrag() {
    if (pending) stopPointer();
    if (dragging) cancelPointer();
  }

  updateVisual(current);

  return {
    setValue,
    cancelDrag,
    get value() {
      return current;
    }
  };
}
