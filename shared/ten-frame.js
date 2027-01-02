function makeTenCell(document, color, interactive = false) {
  const cell = document.createElement(interactive ? 'button' : 'span');
  cell.className = 'ten-cell';
  if (interactive) cell.type = 'button';
  else cell.setAttribute('aria-hidden', 'true');
  if (color) {
    const dot = document.createElement('span');
    dot.className = 'ten-dot ' + color;
    cell.appendChild(dot);
  }
  return cell;
}

async function moveTenDot(dot, destination, duration = 850, signal) {
  if (signal?.aborted) return;
  const window = dot.ownerDocument.defaultView;
  const start = dot.getBoundingClientRect();
  const end = destination.getBoundingClientRect();
  const dx = end.left + end.width / 2 - (start.left + start.width / 2);
  const dy = end.top + end.height / 2 - (start.top + start.height / 2);

  // Keep the dot in its source cell until completion, including when canceled.
  dot.classList.add('ten-dot-moving');
  try {
    await new Promise(resolve => {
      let startedAt;
      let request;
      function finish() {
        signal?.removeEventListener('abort', cancel);
        resolve();
      }
      function cancel() {
        window.cancelAnimationFrame(request);
        finish();
      }
      function frame(now) {
        if (startedAt === undefined) startedAt = now;
        const progress = Math.min((now - startedAt) / duration, 1);
        if (progress === 1) {
          finish();
          return;
        }
        const eased = progress * progress * (3 - 2 * progress);
        dot.style.transform = `translate(${dx * eased}px, ${dy * eased}px)`;
        request = window.requestAnimationFrame(frame);
      }
      signal?.addEventListener('abort', cancel, { once: true });
      request = window.requestAnimationFrame(frame);
    });
    if (!signal?.aborted) destination.appendChild(dot);
  } finally {
    dot.classList.remove('ten-dot-moving');
    dot.style.removeProperty('transform');
  }
}

// Give the group time to land together before showing how the dots make an addend.
function moveTenFrameGroup(sources, destinations, signal, duration = 1050) {
  return Promise.all(sources.map((source, index) =>
    moveTenDot(source.firstElementChild, destinations[index], duration, signal)));
}

async function finishTeachingAnimations(animations, signal) {
  const cancel = () => animations.forEach(animation => animation.cancel());
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    await Promise.all(animations.map(animation => animation.finished));
  } catch (error) {
    if (!signal?.aborted) throw error;
  } finally {
    signal?.removeEventListener('abort', cancel);
    cancel();
  }
}

// 合十和拆十：十颗点保持两排对应，850ms 内同步收拢或展开。
// 只改变显示位置，完成后由讲台换步，取消时恢复原位。
async function exchangeTenDots(source, target, signal) {
  if (signal.aborted) return;
  const dots = [...source.querySelectorAll('.ten-dot')];
  const slots = target.querySelectorAll('.ten-dot');
  const flights = dots.map((dot, i) => {
    const start = dot.getBoundingClientRect();
    const end = slots[i].getBoundingClientRect();
    const x = end.left - start.left + (end.width - start.width) / 2;
    const y = end.top - start.top + (end.height - start.height) / 2;
    dot.classList.add('ten-dot-moving');
    return dot.animate([
      {transform: 'translate(0, 0) scale(1)'},
      {transform: `translate(${x}px, ${y}px) scale(${end.width / start.width})`}
    ], {duration: 850, easing: 'ease-in-out', fill: 'both'});
  });
  try {
    await finishTeachingAnimations(flights, signal);
  } finally {
    dots.forEach(dot => dot.classList.remove('ten-dot-moving'));
  }
}

// Once the group lands, send smaller copies to the addend while the original
// dots stay in their cells. Each flight takes 1100ms, ease-in-out, with staggered
// starts. Remove the copies when the flights finish or playback is canceled.
async function gatherTenFrameDots(sources, destination, signal) {
  if (signal?.aborted || typeof destination.animate !== 'function') return;
  const end = destination.getBoundingClientRect();
  const flights = sources.map((source, index) => {
    const dot = source.firstElementChild.cloneNode();
    const start = source.getBoundingClientRect();
    const dx = end.left + end.width / 2 - (start.left + start.width / 2);
    const dy = end.top + end.height / 2 - (start.top + start.height / 2);
    const transform = (x, y, scale) => `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${scale})`;
    dot.classList.add('ten-dot-transfer');
    source.appendChild(dot);
    const animation = dot.animate([
      { transform: transform(0, 0, 0.72), opacity: 0 },
      { transform: transform(dx * 0.22, dy * 0.12, 0.72), opacity: 1, offset: 0.3 },
      { transform: transform(dx * 0.65, dy * 0.32, 0.65), opacity: 1, offset: 0.65 },
      { transform: transform(dx, dy, 0.5), opacity: 0 }
    ], { duration: 1100, delay: 120 + index * 75, easing: 'ease-in-out', fill: 'both' });
    return { dot, animation };
  });

  try {
    await finishTeachingAnimations(flights.map(({ animation }) => animation), signal);
  } finally {
    for (const { dot } of flights) dot.remove();
  }
}

// On the swap step, the left number crosses above the plus and the right
// number crosses below it. The clockwise half-turn takes 1600ms, ease-in-out.
// Clear the motion on completion or cancellation so the caller can commit the order.
async function swapTenFrameAddends(left, right, signal) {
  if (signal?.aborted || typeof left.animate !== 'function') return;
  const first = left.getBoundingClientRect();
  const second = right.getBoundingClientRect();
  const distance = second.left + second.width / 2 - (first.left + first.width / 2);
  const rise = Math.max(first.height, second.height) / 2 + 6;
  const animations = [left, right].map((addend, index) => {
    const direction = index === 0 ? 1 : -1;
    const frames = Array.from({ length: 17 }, (_, point) => {
      const angle = Math.PI * point / 16;
      const x = direction * distance * (1 - Math.cos(angle)) / 2;
      const y = -direction * rise * Math.sin(angle);
      return { transform: `translate(${x}px, ${y}px)` };
    });
    return addend.animate(frames, { duration: 1600, easing: 'ease-in-out', fill: 'both' });
  });

  await finishTeachingAnimations(animations, signal);
}

// Enlarge the number once over 380ms with ease-in-out. The tile returns
// to its original size on finish or cancellation.
async function emphasizeTeachingNumber(number, signal) {
  if (signal?.aborted || typeof number.animate !== 'function') return;
  const animation = number.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(1.1)' },
    { transform: 'scale(1)' }
  ], { duration: 380, easing: 'ease-in-out' });
  await finishTeachingAnimations([animation], signal);
}

// After the caller shows a border or empty slots, fade them in place over
// 650ms with ease-out and stagger successive slots by 100ms. They stay visible
// on completion; on cancellation the caller restores the diagram.
async function revealTeachingOutlines(outlines, signal) {
  if (signal?.aborted || typeof outlines[0]?.animate !== 'function') return;
  const animations = outlines.map((outline, index) => outline.animate(
    [{ opacity: 0 }, { opacity: 1 }],
    { duration: 650, delay: index * 100, easing: 'ease-out', fill: 'backwards' }
  ));
  await finishTeachingAnimations(animations, signal);
}

// Before each transfer, pulse the source once in place. Then send a copy to
// the destination (or its increment) over 1500ms with ease-in-out. Remove the copy on landing
// or cancellation before the next number is picked up.
async function flyTeachingNumber(source, slot, signal, value = source.textContent, {keepSourceColor = false} = {}) {
  if (signal?.aborted || typeof slot.animate !== 'function') return;
  const { ownerDocument: document } = source;
  const { defaultView: window } = document;
  const sourceColor = keepSourceColor && window.getComputedStyle(source).color;
  await emphasizeTeachingNumber(source, signal);
  if (signal?.aborted) return;

  const start = source.getBoundingClientRect();
  const end = slot.getBoundingClientRect();
  const dx = start.left + start.width / 2 - (end.left + end.width / 2);
  const dy = start.top + start.height / 2 - (end.top + end.height / 2);
  const scale = parseFloat(window.getComputedStyle(source).fontSize) /
    parseFloat(window.getComputedStyle(slot).fontSize);
  const flight = document.createElement('span');
  flight.className = 'teaching-number-flight';
  if (sourceColor) flight.style.color = sourceColor;
  flight.textContent = value;
  flight.setAttribute('aria-hidden', 'true');
  slot.appendChild(flight);

  try {
    const animation = flight.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 0 },
      { opacity: 1, offset: 0.12 },
      { transform: 'translate(0, 0) scale(1)', opacity: 1 }
    ], { duration: 1500, easing: 'ease-in-out', fill: 'both' });
    await finishTeachingAnimations([animation], signal);
  } finally {
    flight.remove();
  }
}

// Draw an SVG path from its start to its end over 650ms ease-in-out. The path
// keeps its final stroke after completion; on cancellation or completion the
// temporary dash offsets are cleared so callers can redraw or remove it.
async function drawTeachingWire(path, signal, duration = 650) {
  if (signal?.aborted || typeof path.getTotalLength !== 'function' || typeof path.animate !== 'function') return;
  const length = path.getTotalLength();
  if (!length) return;
  path.style.strokeDasharray = `${length}`;
  path.style.strokeDashoffset = `${length}`;
  try {
    const animation = path.animate([
      { strokeDashoffset: length },
      { strokeDashoffset: 0 }
    ], { duration, easing: 'ease-in-out', fill: 'both' });
    await finishTeachingAnimations([animation], signal);
  } finally {
    path.style.removeProperty('stroke-dasharray');
    path.style.removeProperty('stroke-dashoffset');
  }
}

// Move a copy of a digit along sampled points (stage coordinates) over 1400ms
// ease-in-out, scaling from the source size to the target size. The copy is
// removed on completion or cancellation; the caller reveals the target after.
async function moveTeachingNumberAlong(points, source, target, stage, signal, duration = 1400) {
  if (signal?.aborted || points.length < 2 || typeof stage.animate !== 'function') return;
  const document = stage.ownerDocument;
  const window = document.defaultView;
  const sourceRect = source.getBoundingClientRect();
  const sourceStyle = window.getComputedStyle(source);
  const targetStyle = window.getComputedStyle(target);
  const scaleEnd = parseFloat(targetStyle.fontSize) / parseFloat(sourceStyle.fontSize);
  const flight = document.createElement('span');
  flight.className = 'teaching-wire-flight';
  flight.textContent = source.textContent.trim();
  flight.setAttribute('aria-hidden', 'true');
  flight.style.width = `${sourceRect.width}px`;
  flight.style.height = `${sourceRect.height}px`;
  flight.style.fontSize = sourceStyle.fontSize;
  flight.style.fontWeight = sourceStyle.fontWeight;
  flight.style.color = sourceStyle.color;
  stage.append(flight);
  const frames = points.map((point, index) => {
    const t = index / (points.length - 1);
    const scale = 1 + (scaleEnd - 1) * t;
    return {
      transform: `translate3d(${point.x - sourceRect.width / 2}px, ${point.y - sourceRect.height / 2}px, 0) scale(${scale})`
    };
  });
  const removeFlight = () => flight.remove();
  signal?.addEventListener('abort', removeFlight, {once: true});
  try {
    const animation = flight.animate(frames, { duration, easing: 'ease-in-out', fill: 'both' });
    await finishTeachingAnimations([animation], signal);
  } finally {
    signal?.removeEventListener('abort', removeFlight);
    flight.remove();
  }
}

// 只改变格子的宽高，保持数字字号和底边不动。
async function raiseSequenceTile(tile, signal) {
  if (signal.aborted) return;
  const size = () => ({width: tile.offsetWidth + 'px', height: tile.offsetHeight + 'px'});
  const before = size();
  tile.classList.add('raised');
  if (!tile.animate) return;
  const motion = tile.animate([before, size()], {duration: 650, easing: 'ease-in-out'});
  await finishTeachingAnimations([motion], signal);
}
