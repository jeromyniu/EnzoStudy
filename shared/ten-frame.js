function makeTenCell(document, color) {
  const cell = document.createElement('span');
  cell.className = 'ten-cell';
  cell.setAttribute('aria-hidden', 'true');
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
function moveTenFrameGroup(sources, destinations, signal) {
  return Promise.all(sources.map((source, index) =>
    moveTenDot(source.firstElementChild, destinations[index], 1050, signal)));
}

async function finishTenFrameAnimations(animations, signal) {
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
    await finishTenFrameAnimations(flights.map(({ animation }) => animation), signal);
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

  await finishTenFrameAnimations(animations, signal);
}

// Once both addends have landed, emphasize the sum once over 380ms with
// ease-in-out. The tile returns to its original size on finish or cancellation.
async function emphasizeTenFrameTotal(total, signal) {
  if (signal?.aborted || typeof total.animate !== 'function') return;
  const animation = total.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(1.1)' },
    { transform: 'scale(1)' }
  ], { duration: 380, easing: 'ease-in-out' });
  await finishTenFrameAnimations([animation], signal);
}
