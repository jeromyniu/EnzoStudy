// 仅使用本地 SVG。配置和动态添加的图标始终按文本处理。
const navIcons = (() => {
  const svg = (a) =>
    '<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.65" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    a +
    '</svg>';
  const path = (d) => '<path d="' + d + '"/>',
    circle = (x, y, r, f = 'none') =>
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"/>',
    rect = (x, y, w, h, b = 1.5, f = 'none') =>
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      b +
      '" fill="' +
      f +
      '"/>';
  const blue = 'var(--diagram-secondary)',
    soft = 'var(--diagram-secondary-soft)',
    green = 'var(--brand-text)',
    ink = 'var(--text-body)',
    tone = (a, color = blue) => '<g stroke="' + color + '">' + a + '</g>';
  const plus = path('M3 6h6M6 3v6'),
    minus = path('M11 14h6');
  const items = {
    commutativeAddition: path('M2 6h15l-3-3m3 3-3 3') + tone(path('M18 14H3l3 3m-3-3 3-3')),
    placeValue:
      rect(2, 2, 6, 16, 1.5, 'var(--brand-soft)') +
      '<path d="M5 2v16M2 5.2h6M2 8.4h6M2 11.6h6M2 14.8h6" stroke-width="1"/>' +
      tone(rect(12, 12, 6, 6, 1.5, soft) + rect(12, 3, 6, 6, 1.5, soft)),
    makeTen:
      rect(1, 4, 18, 12, 2.5) +
      Array.from(
        { length: 10 },
        (_, i) =>
          '<circle cx="' +
          (3.6 + (i % 5) * 3.2) +
          '" cy="' +
          (i < 5 ? 7.8 : 12.2) +
          '" r="1" fill="' +
          (i < 7 ? green : 'var(--surface-card)') +
          '" stroke="' +
          (i < 7 ? green : blue) +
          '" stroke-width=".95"/>',
      ).join(''),
    inverseOperations:
      plus + tone(minus) + path('M12 3a7 7 0 0 1 5 6l-2-1') + tone(path('M8 17a7 7 0 0 1-5-6l2 1')),
    subtractTen:
      path('M4 8V4l-2 1.5') + circle(9, 6, 2.7) + tone(path('M14 6h4M17 11Q10 21 3 12m0 0 .3 4M3 12l4 .5')),
    missingNumber:
      '<rect x="2" y="2" width="16" height="16" rx="4" stroke-dasharray="3 2"/>' +
      tone(path('M7.6 7.6a2.5 2.5 0 1 1 4 2c-1 .7-1.6 1-1.6 2.2M10 14.5v.1')),
    twoDigitAddSub:
      rect(1.5, 2.5, 7, 15) +
      tone(rect(11.5, 2.5, 7, 15, 1.5, soft) + path('M13.6 10h2.8')) +
      path('M3.5 10h3M5 8.5v3'),
    hundredMath:
      rect(1.5, 2.5, 17, 15, 2) + path('M2 7.5h16M2 12.5h16') + tone(path('M6 6v3M9 6v3M13 11v3M6 11v3')),
    sequenceLesson: path('M2 17h16V4h-5v5H8v4H2z') + tone(path('M2 9l6-6M4 3h4v4')),
    clockIntro:
      tone(circle(10, 10, 8.4) + path('M10 3.6v.6M16.4 10h-.6M10 16.4v-.6M3.6 10h.6')) +
      tone(path('M10 10L7 8'), ink) +
      path('M10 10l3-4'),
    shapeIntro:
      tone('<path d="M10 1.4 15 8H5Z" fill="' + soft + '"/>') +
      rect(1.6, 11, 7.3, 7.3, 1.4, 'var(--brand-soft)') +
      tone(circle(14.8, 14.6, 3.7, blue)),
    addsub: plus + tone(minus) + path('M4 17 16 3'),
    makeTenPractice:
      rect(1, 6, 6, 8, 1) + tone(path('M9 9h3M9 11h3M13.5 7v6') + circle(17, 10, 1.8)),
    commutativePractice:
      path('M2 5h16l-3-3M18 15H2l3 3') + tone(path('M8 10h4M10 8v4')),
    subtractTenPractice:
      rect(3, 3, 14, 15, 2) + rect(7, 1, 6, 4, 1, 'var(--surface-card)') + tone(path('M6 9h8M6 13h4')),
    timedAddsub: circle(10, 11.5, 6.8) + path('M8 1.5h4M10 2v2m6 2 1.5-1.5') + tone(path('M10 8v4l3 1')),
    comprehensive: circle(9, 11, 7.5) + circle(9, 11, 3.6) + tone(path('M9 11l8-8M14 3v3h3')),
    findPattern:
      circle(5, 5, 3) + tone(rect(12, 2, 6, 6, 1, soft) + rect(12, 12, 6, 6, 1, soft)) + circle(5, 15, 3),
    starGuard:
      '<path d="M3 3l7-2 7 2v6q0 6-7 10-7-4-7-10Z" fill="' +
      soft +
      '"/>' +
      path('M10 5l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4Z'),
    eggGuard:
      path('M17 12a7 6.5 0 0 1-14 0C3 7 7 1.5 10 1.5S17 7 17 12Z') +
      tone(circle(8, 7, 1, green) + circle(12.8, 11, 1.25, green) + circle(7.7, 14, 0.7, green), green),
    sudoku:
      rect(2, 2, 16, 16, 2) + path('M10 2v16M2 10h16') + tone(path('M5 5.5l1-.6v2.5M13 13h2l-2 2h2'), green),
    soundMemory:
      rect(4, 3, 12, 12, 3, soft) + path('M4 10h12M10 4v6M7 15l-3 3m9-3 3 3M7 12.5h.2m5.6 0h.2M8 1h4'),
  };
  const heads = {
    lectures: rect(2, 3, 16, 11) + path('M6 18l4-4 4 4M6 10l3-3 2 2 3-3'),
    practice: path('M3 13 14 2l4 4L7 17l-5 1zM12 4l4 4M4 12l4 4'),
    games: path('M6 5h8q3 0 4 6t-3 5l-2-2H7l-2 2q-4 1-3-5t4-6ZM5 10h4M7 8v4M13 11h.1M15 9h.1'),
  };
  const logo = svg(
    '<path fill="' +
      green +
      '" stroke="none" d="M1 5q4-1 8 2v11q-4-3-8-2Z"/><path fill="' +
      blue +
      '" stroke="none" d="M19 5q-4-1-8 2v11q4-3 8-2Z"/><circle cx="10" cy="3" r="2.3" fill="' +
      green +
      '" stroke="none"/>',
  );

  function create(markup) {
    const template = document.createElement('template');
    template.innerHTML = markup;
    return template.content.firstElementChild;
  }
  return {
    logo: () => create(logo),
    group(id) {
      return create(svg(Object.hasOwn(heads, id) ? heads[id] : rect(2, 3, 16, 14)));
    },
    item(id, fallback) {
      if (Object.hasOwn(items, id)) return create(svg(items[id]));
      return document.createTextNode(fallback || '📄');
    },
  };
})();
