function numberBondNumber(value = '', { lecture = false } = {}) {
  return `<span class="number-bond-number${lecture ? ' lecture-number' : ''}">${value}</span>`;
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
