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

async function moveTenDot(dot, destination, reduceMotion, duration = 850) {
  if (reduceMotion) {
    destination.appendChild(dot);
    return;
  }
  const start = dot.getBoundingClientRect();
  destination.appendChild(dot);
  const end = dot.getBoundingClientRect();
  const dx = start.left - end.left;
  const dy = start.top - end.top;

  // Keep the first frame at the source position after moving the dot in the DOM.
  dot.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  await new Promise(resolve => {
    let startedAt;

    function frame(now) {
      startedAt ??= now;
      const progress = Math.min((now - startedAt) / duration, 1);
      if (progress === 1) {
        dot.style.removeProperty('transform');
        resolve();
        return;
      }
      const remaining = 1 - progress * progress * (3 - 2 * progress);
      dot.style.transform = `translate3d(${dx * remaining}px, ${dy * remaining}px, 0)`;
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  });
}
