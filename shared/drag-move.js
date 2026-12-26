// Mount once per ShadowRoot. Sources and destinations use data-drag and data-drop.
// The caller owns the move itself and can reject a destination before it is highlighted.
function mountDragMove(root, {canDrop, canDrag, onDrop, onTargetChange, showGhost, touchLift = 46, hitTest, cancelOnResize = false}) {
  const view = root.ownerDocument.defaultView;
  const threshold = 8;
  const settleDuration = 180;
  let gesture = null;
  let settling = null;
  let suppressClick = false;

  root.addEventListener('pointerdown', begin, true);
  root.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) {
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  root.host.addEventListener('study-cell-hide', cancel);

  function begin(event) {
    if (gesture || !event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    const source = event.target.closest('[data-drag]');
    if (!source || source.disabled || (canDrag && !canDrag(source))) return;
    clearSettling();
    gesture = {
      source, id: event.pointerId, startX: event.clientX, startY: event.clientY,
      lift: event.pointerType === 'touch' ? touchLift : 0, started: false,
      ghost: null, target: null, from: null, restoreScroll: null
    };
    view.addEventListener('pointermove', move, {capture: true, passive: false});
    view.addEventListener('pointerup', end, true);
    view.addEventListener('pointercancel', cancelPointer, true);
    view.addEventListener('blur', cancel);
    if (cancelOnResize) view.addEventListener('resize', cancel);
  }

  function move(event) {
    if (event.pointerId !== gesture?.id) return;
    if (!gesture.started) {
      const distance = Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY);
      if (distance < threshold) return;
      startMove();
    }
    if (event.cancelable) event.preventDefault();
    updateTarget(event);
  }

  function fixedOrigin() {
    const probe = root.ownerDocument.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;';
    root.append(probe);
    const rect = probe.getBoundingClientRect();
    probe.remove();
    return {x: rect.left, y: rect.top};
  }

  function startMove() {
    const {source} = gesture;
    gesture.started = true;
    gesture.from = source.getBoundingClientRect();
    // 宿主启用容器 containment 时，Shadow DOM 内的 fixed 以宿主为包含块。
    // 量出真实原点，避免拖影与指针错位。
    gesture.fixedOrigin = fixedOrigin();
    gesture.restoreScroll = lockScroll();
    if (showGhost?.(source) === false) {
      gesture.lift = 0;
      return;
    }

    const ghost = root.ownerDocument.createElement('div');
    const copy = source.cloneNode(true);
    ghost.className = 'study-drag-ghost';
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.width = `${gesture.from.width}px`;
    ghost.style.height = `${gesture.from.height}px`;
    for (const node of [copy, ...copy.querySelectorAll('[id]')]) node.removeAttribute('id');
    copy.removeAttribute('data-drag');
    copy.removeAttribute('data-drop');
    ghost.append(copy);
    root.append(ghost);
    source.setAttribute('data-drag-origin', '');
    gesture.ghost = ghost;
  }

  function updateTarget(event) {
    const {source, lift, ghost} = gesture;
    const x = event.clientX;
    const y = event.clientY - lift;
    if (ghost) positionGhost(gesture, x, y);

    let match = null;
    let smallestArea = Infinity;
    const matches = [];
    for (const target of root.querySelectorAll('[data-drop]')) {
      if (target.disabled || (canDrop && !canDrop(source, target))) continue;
      if (hitTest) {
        // 命中规则由页卡提供（如按 SVG 本地坐标做轮廓命中），高亮与提交共用。
        if (!hitTest(target, x, y)) continue;
        matches.push(target);
        const rect = target.getBoundingClientRect();
        const area = rect.width * rect.height;
        if (area < smallestArea) {
          match = target;
          smallestArea = area;
        }
      } else {
        const rect = target.getBoundingClientRect();
        const area = rect.width * rect.height;
        if (area > 0 && area < smallestArea &&
            x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
          match = target;
          smallestArea = area;
        }
      }
    }
    // 靠近边界时优先保持上一个有效目标，避免来回闪动。
    if (matches.includes(gesture.target)) match = gesture.target;
    if (match !== gesture.target) {
      gesture.target?.removeAttribute('data-drag-over');
      match?.setAttribute('data-drag-over', '');
      gesture.target = match;
      onTargetChange?.(source, match);
    }
  }

  function end(event) {
    if (event.pointerId !== gesture?.id) return;
    if (!gesture.started) {
      // A quick swipe can report its first displacement on pointerup.
      const distance = Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY);
      if (distance >= threshold) startMove();
    }
    if (!gesture.started) {
      detach();
      return;
    }

    updateTarget(event);
    const current = gesture;
    const destination = current.target?.getBoundingClientRect() ?? current.from;
    // 先同步取得判定结果，再决定拖影去向：false 回原位，旧调用方不返回值时保持落位。
    const result = current.target ? onDrop?.(current.source, current.target) : undefined;
    suppressClick = true;
    detach();
    settleGhost(current, result === false ? current.from : destination);
  }

  function positionGhost(current, x, y) {
    const origin = current.fixedOrigin ?? {x: 0, y: 0};
    const left = x - origin.x - current.from.width / 2;
    const top = y - origin.y - current.from.height / 2;
    current.ghost.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  }

  function settleGhost(current, destination) {
    const {ghost} = current;
    if (!ghost) return;
    // Commit the last drag position before starting the settling transition.
    ghost.getBoundingClientRect();
    ghost.classList.add('study-drag-settling');
    positionGhost(current, destination.left + destination.width / 2, destination.top + destination.height / 2);
    settling = {ghost, timeout: view.setTimeout(clearSettling, settleDuration)};
  }

  function detach() {
    const {source, target, started, restoreScroll} = gesture;
    gesture = null;
    view.removeEventListener('pointermove', move, true);
    view.removeEventListener('pointerup', end, true);
    view.removeEventListener('pointercancel', cancelPointer, true);
    view.removeEventListener('blur', cancel);
    if (cancelOnResize) view.removeEventListener('resize', cancel);
    restoreScroll?.();
    source.removeAttribute('data-drag-origin');
    target?.removeAttribute('data-drag-over');
    if (started) onTargetChange?.(source, null);
  }

  function cancelPointer(event) {
    if (event.pointerId === gesture?.id) cancel();
  }

  function cancel() {
    clearSettling();
    if (!gesture) return;
    suppressClick = gesture.started;
    gesture.ghost?.remove();
    detach();
  }

  function clearSettling() {
    if (!settling) return;
    view.clearTimeout(settling.timeout);
    settling.ghost.remove();
    settling = null;
  }

  function lockScroll() {
    const host = root.host;
    // 窄屏由整页滚动。给 html 改 overflow 会把滚动位置归零，导致指尖和落点错开。
    // 触屏已由 data-drag 的 touch-action 限制，在这里单独拦截滚轮。
    if (host.scrollHeight <= host.clientHeight) {
      const preventWheel = event => event.preventDefault();
      view.addEventListener('wheel', preventWheel, {passive: false});
      return () => view.removeEventListener('wheel', preventWheel);
    }
    const {style} = host;
    const properties = ['overflow-x', 'overflow-y'];
    const previous = properties.map(property => ({
      property, value: style.getPropertyValue(property), priority: style.getPropertyPriority(property)
    }));
    style.setProperty('overflow', 'hidden', 'important');
    return () => {
      style.removeProperty('overflow');
      for (const {property, value, priority} of previous) {
        if (value) style.setProperty(property, value, priority);
      }
    };
  }

  return {cancel};
}
