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

async function moveTenDot(dot, destination, duration = 850) {
  const window = dot.ownerDocument.defaultView;
  const start = dot.getBoundingClientRect();
  const end = destination.getBoundingClientRect();
  const dx = end.left + end.width / 2 - (start.left + start.width / 2);
  const dy = end.top + end.height / 2 - (start.top + start.height / 2);

  // Leave the dot in its source cell until the animation has finished.
  dot.classList.add('ten-dot-moving');
  try {
    await new Promise(resolve => {
      let startedAt;
      function frame(now) {
        if (startedAt === undefined) startedAt = now;
        const progress = Math.min((now - startedAt) / duration, 1);
        if (progress === 1) {
          resolve();
          return;
        }
        const eased = progress * progress * (3 - 2 * progress);
        dot.style.transform = `translate(${dx * eased}px, ${dy * eased}px)`;
        window.requestAnimationFrame(frame);
      }
      window.requestAnimationFrame(frame);
    });
    destination.appendChild(dot);
  } finally {
    dot.classList.remove('ten-dot-moving');
    dot.style.removeProperty('transform');
  }
}
