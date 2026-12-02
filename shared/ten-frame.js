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
  await dot.animate([
    {transform: `translate(${start.left - end.left}px, ${start.top - end.top}px)`},
    {transform: 'translate(0, 0)'}
  ], {duration, easing: 'ease-in-out'}).finished;
}
