// SVG 等轴测立体渲染器。纯渲染，不含教学流程；面数据来自 SolidGeometry。
function mountSolidView(container, spec, {
  interactive = true,
  pose = 'upright',
  onFaceActivate,
  labelPrefix = ''
} = {}) {
  const document = container.ownerDocument;
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'solid-view');
  svg.setAttribute('viewBox', '0 0 200 160');
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', labelPrefix + spec.name);
  const body = document.createElementNS(svgNS, 'g');
  body.setAttribute('class', 'solid-body');
  if (pose === 'lying') body.classList.add('solid-view--lying');
  svg.append(body);

  const faceElements = new Map();
  const prefix = labelPrefix || spec.name + '的';

  function createFaceNode(key, label, isCurved) {
    const group = document.createElementNS(svgNS, 'g');
    group.setAttribute('class', 'solid-face' + (isCurved ? ' solid-face--curved' : ''));
    group.setAttribute('data-face', key.split(':')[1]);
    group.setAttribute('data-face-key', key);
    group.setAttribute('data-drop', 'face:' + key.split(':')[1]);
    group.setAttribute('role', 'button');
    group.setAttribute('tabindex', interactive ? '0' : '-1');
    group.setAttribute('aria-label', label);
    faceElements.set(key, group);
    return group;
  }

  // 交互图的透明补区置于所有可见面之后，公共边由可见轮廓裁决。
  // 144 单位画布内的补区相互分离，顶面位于上排，两个侧面分居下排。
  if (interactive) {
    svg.setAttribute('viewBox', '28 8 144 144');
    for (const face of spec.faces) {
      const x = {top: 72, front: 40, right: 104, side: 72}[face.id];
      const y = face.id === 'top' ? 12 : 76;
      const hot = document.createElementNS(svgNS, 'path');
      hot.setAttribute('class', 'solid-face-hit');
      hot.setAttribute('d', 'M ' + x + ' ' + y + ' h 56 v 56 h -56 Z');
      hot.setAttribute('fill', 'none');
      hot.setAttribute('data-hit-face', face.faceKey);
      hot.setAttribute('aria-hidden', 'true');
      body.append(hot);
    }
  }

  for (const face of spec.faces) {
    const group = createFaceNode(face.faceKey, face.label, face.kind === 'curved');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('class', 'solid-face-shape');
    path.setAttribute('d', face.path);
    group.append(path);
    body.append(group);
  }

  if (spec.sphere) {
    const {circle, arc} = spec.sphere;
    const key = 'sphere:body';
    const group = createFaceNode(key, labelPrefix + spec.name, true);
    const node = document.createElementNS(svgNS, 'circle');
    node.setAttribute('class', 'solid-face-shape');
    node.setAttribute('cx', circle.cx);
    node.setAttribute('cy', circle.cy);
    node.setAttribute('r', circle.r);
    node.setAttribute('fill', 'var(--section-soft)');
    node.setAttribute('stroke', 'var(--border-strong)');
    node.setAttribute('stroke-width', '1.2');
    group.append(node);
    const equator = document.createElementNS(svgNS, 'path');
    equator.setAttribute('class', 'solid-sphere-arc');
    equator.setAttribute('d', arc);
    equator.setAttribute('fill', 'none');
    equator.setAttribute('stroke', 'var(--border-strong)');
    equator.setAttribute('stroke-width', '1.2');
    group.append(equator);
    const hot = document.createElementNS(svgNS, 'circle');
    hot.setAttribute('class', 'solid-face-hit');
    hot.setAttribute('cx', circle.cx);
    hot.setAttribute('cy', circle.cy);
    hot.setAttribute('r', circle.r + 3);
    hot.setAttribute('fill', 'var(--surface-card)');
    hot.setAttribute('fill-opacity', '0');
    group.append(hot);
    body.append(group);
  }

  container.append(svg);

  function activate(target) {
    const group = faceElements.get(target?.getAttribute?.('data-hit-face')) ?? target?.closest?.('.solid-face');
    if (!group || !interactive || !onFaceActivate) return;
    onFaceActivate(group.getAttribute('data-face-key'), group);
  }

  function onClick(event) {
    activate(event.target);
  }

  function onKeyDown(event) {
    if ((event.key !== 'Enter' && event.key !== ' ') || event.altKey || event.ctrlKey || event.metaKey) return;
    const group = event.target.closest?.('.solid-face');
    if (!group) return;
    event.preventDefault();
    activate(group);
  }

  svg.addEventListener('click', onClick);
  svg.addEventListener('keydown', onKeyDown);

  function clearHighlight() {
    for (const group of faceElements.values()) group.classList.remove('is-highlighted', 'is-matched');
  }

  return {
    element: svg,
    body,
    spec,
    highlightFace(key) {
      for (const [faceKey, group] of faceElements) {
        group.classList.toggle('is-highlighted', faceKey === key);
      }
    },
    highlightMatchingFaces(planeShape) {
      clearHighlight();
      let count = 0;
      for (const face of spec.faces) {
        if (face.kind !== 'flat' || face.planeShape !== planeShape) continue;
        faceElements.get(face.faceKey)?.classList.add('is-matched');
        count++;
      }
      return count;
    },
    getFaceElement(key) {
      return faceElements.get(key) ?? null;
    },
    setDimmed(dimmed) {
      svg.classList.toggle('is-dimmed', Boolean(dimmed));
    },
    setPose(nextPose) {
      body.classList.toggle('solid-view--lying', nextPose === 'lying');
    },
    destroy() {
      svg.removeEventListener('click', onClick);
      svg.removeEventListener('keydown', onKeyDown);
      svg.remove();
      faceElements.clear();
    }
  };
}
