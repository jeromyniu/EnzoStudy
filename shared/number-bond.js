function numberBondNumber(value = '') {
  return `<span class="number-bond-number">${value}</span>`;
}

// The exercise can pass an input in place of any of the three number tiles.
function numberBondTemplate(whole, left, right) {
  return `<div class="number-bond">
    <div class="number-bond-whole">${whole}</div>
    <svg class="number-bond-branches" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M 30 100 L 50 0 L 70 100"></path>
    </svg>
    <div class="number-bond-parts">${left}${right}</div>
  </div>`;
}

// Let each part spend 1250ms moving into its own tray, with the ten-frame
// easing and cancellation behavior.
function moveNumberBondDots(sources, destinations, signal) {
  return moveTenFrameGroup(sources, destinations, signal, 1250);
}

// Before each transfer, pulse the source once in place. Then send a copy to
// the destination over 1500ms with ease-in-out. Remove the copy on landing
// or cancellation before the next number is picked up.
async function flyNumberBondValue(source, slot, signal) {
  if (signal.aborted || typeof slot.animate !== 'function') return;
  await emphasizeTeachingNumber(source, signal);
  if (signal.aborted) return;

  const { ownerDocument: document } = source;
  const { defaultView: window } = document;
  const start = source.getBoundingClientRect();
  const end = slot.getBoundingClientRect();
  const dx = start.left + start.width / 2 - (end.left + end.width / 2);
  const dy = start.top + start.height / 2 - (end.top + end.height / 2);
  const scale = parseFloat(window.getComputedStyle(source).fontSize) /
    parseFloat(window.getComputedStyle(slot).fontSize);
  const flight = document.createElement('span');
  flight.className = 'number-bond-flight';
  flight.textContent = source.textContent;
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
