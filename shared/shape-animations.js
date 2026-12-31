// 认识图形扩展动效。时长与缓动遵循 AGENTS.md 动效表，全部接受 AbortSignal。
// 所有动画在取消时复位，由调用方按状态重绘；不写 @keyframes，不覆写共享动效时长。

// 盒子平移滑动：900ms ease-in-out，平移一小段后停下；取消复位。
async function slideSolid(view, {dx = 34, signal, duration = 900} = {}) {
  const body = view.body ?? view.element;
  if (signal?.aborted || typeof body.animate !== 'function') return;
  const animation = body.animate([
    {transform: 'translateX(0px)'},
    {transform: `translateX(${dx}px)`}
  ], {duration, easing: 'ease-in-out', fill: 'both'});
  await finishTeachingAnimations([animation], signal);
}

// 圆柱立放→横放、横放直线来回滚、球换向滚：1200ms ease-in-out。
// pose='lying' 时把立放姿态旋转 90 度；direction='straight' 沿同一直线来回滚；
// direction='turn' 先左右、再前后、再斜向换方向滚；取消立即复位。
async function rollSolid(view, {pose = 'upright', direction = 'straight', turns = 1,
  signal, duration = 1200} = {}) {
  const body = view.body ?? view.element;
  if (signal?.aborted || typeof body.animate !== 'function') return;
  let frames;
  if (pose === 'lying') {
    frames = [
      {transform: 'rotate(0deg)'},
      {transform: 'rotate(90deg)'}
    ];
  } else if (direction === 'turn') {
    const d = 26 * turns;
    frames = [
      {transform: 'translate(0px, 0px) rotate(0deg)'},
      {transform: `translate(${d}px, 0px) rotate(18deg)`},
      {transform: `translate(${d * 0.5}px, ${d * 0.75}px) rotate(-10deg)`},
      {transform: `translate(${-d * 0.35}px, ${d * 0.4}px) rotate(14deg)`},
      {transform: 'translate(0px, 0px) rotate(0deg)'}
    ];
  } else {
    const d = 30 * turns;
    frames = [
      {transform: 'translateX(0px) rotate(90deg)'},
      {transform: `translateX(${d}px) rotate(90deg)`},
      {transform: `translateX(${-d * 0.7}px) rotate(90deg)`},
      {transform: `translateX(${d * 0.35}px) rotate(90deg)`},
      {transform: 'translateX(0px) rotate(90deg)'}
    ];
  }
  const animation = body.animate(frames, {duration, easing: 'ease-in-out', fill: 'both'});
  await finishTeachingAnimations([animation], signal);
  if (!signal?.aborted && pose === 'lying') view.setPose?.('lying');
}

// 轮廓转正：900ms ease-in-out，从投影形状渐变到正视图；取消恢复投影形状。
// 采样两条路径的等长点后逐帧插值，因此菱形→正方形、椭圆→圆都无需命令结构一致。
async function rectifyOutline(outlineEl, fromPath, toPath, signal, duration = 900) {
  if (signal?.aborted || typeof outlineEl.getPointAtLength !== 'function') return;
  const samples = 48;
  const readPoints = d => {
    outlineEl.setAttribute('d', d);
    const length = outlineEl.getTotalLength();
    return Array.from({length: samples}, (_, i) => {
      const p = outlineEl.getPointAtLength(length * i / (samples - 1));
      return [p.x, p.y];
    });
  };
  const from = readPoints(fromPath);
  const to = readPoints(toPath);
  const window = outlineEl.ownerDocument.defaultView;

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
        const eased = progress * progress * (3 - 2 * progress);
        const d = from.map(([x1, y1], i) => {
          const [x2, y2] = to[i];
          return `${i ? 'L' : 'M'} ${Math.round((x1 + (x2 - x1) * eased) * 100) / 100} ${Math.round((y1 + (y2 - y1) * eased) * 100) / 100}`;
        }).join(' ') + ' Z';
        outlineEl.setAttribute('d', d);
        if (progress === 1) finish();
        else request = window.requestAnimationFrame(frame);
      }
      signal?.addEventListener('abort', cancel, {once: true});
      request = window.requestAnimationFrame(frame);
    });
    if (!signal?.aborted) outlineEl.setAttribute('d', toPath);
  } finally {
    if (signal?.aborted) outlineEl.setAttribute('d', fromPath);
  }
}

// 独立旋转按钮触发：900ms ease-in-out，按 deltaAngle 旋转拼片；取消恢复原角度。
async function rotatePieceTo(pieceEl, deltaAngle, signal, duration = 900) {
  const from = Number(pieceEl.dataset.angle ?? 0);
  const to = from + deltaAngle;
  if (signal?.aborted || typeof pieceEl.animate !== 'function') return;
  const animation = pieceEl.animate([
    {transform: `rotate(${from}deg)`},
    {transform: `rotate(${to}deg)`}
  ], {duration, easing: 'ease-in-out', fill: 'both'});
  try {
    await finishTeachingAnimations([animation], signal);
    if (!signal?.aborted) {
      pieceEl.dataset.angle = String(((to % 360) + 360) % 360);
      pieceEl.style.transform = `rotate(${pieceEl.dataset.angle}deg)`;
    }
  } finally {
    if (signal?.aborted) {
      pieceEl.style.transform = `rotate(${from}deg)`;
    }
  }
}

// 与 moveTeachingNumberAlong 同节奏的 SVG 图形飞行：1400ms ease-in-out，缩放至目标尺寸。
// 副本在落位或取消时移除，由调用方显示目标槽图形。
async function flyShapeAlong(points, source, target, stage, signal, duration = 1400, targetScale = 1) {
  if (signal?.aborted || points.length < 2 || typeof stage.animate !== 'function') return;
  const document = stage.ownerDocument;
  const start = source.getBoundingClientRect();
  const box = source.getBBox();
  const stageRect = stage.getBoundingClientRect();
  const scaleEnd = targetScale * target.getScreenCTM().a / source.getScreenCTM().a;
  const svgNS = 'http://www.w3.org/2000/svg';
  const flight = document.createElementNS(svgNS, 'svg');
  flight.setAttribute('class', 'shape-flight');
  flight.setAttribute('aria-hidden', 'true');
  flight.setAttribute('viewBox', [box.x, box.y, box.width, box.height].join(' '));
  flight.style.width = `${start.width}px`;
  flight.style.height = `${start.height}px`;
  flight.style.left = `${start.left - stageRect.left}px`;
  flight.style.top = `${start.top - stageRect.top}px`;
  const copy = source.cloneNode(true);
  copy.removeAttribute('id');
  copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
  flight.append(copy);
  stage.append(flight);
  const frames = points.map((point, index) => {
    const t = index / (points.length - 1);
    const scale = 1 + (scaleEnd - 1) * t;
    const dx = point.x - (start.left + start.width / 2);
    const dy = point.y - (start.top + start.height / 2);
    return {
      transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`
    };
  });
  try {
    const animation = flight.animate(frames, {duration, easing: 'ease-in-out', fill: 'both'});
    await finishTeachingAnimations([animation], signal);
  } finally {
    flight.remove();
  }
}

// 使用拼片自身的 SVG 坐标系，终点缩放到拼板的单位长度，拆开时反向播放相同帧。
async function flyPuzzlePiece(source, board, stage, points, angle, signal, reverse = false) {
  if (signal.aborted) return;
  const start = source.getBoundingClientRect();
  const bounds = stage.getBoundingClientRect();
  const flight = source.cloneNode(true);
  flight.setAttribute('class', 'shape-flight puzzle-flight');
  flight.setAttribute('aria-hidden', 'true');
  const rotor = flight.querySelector('.piece-rotor');
  const from = Number(rotor.dataset.angle);
  const turn = (angle - from + 540) % 360 - 180;
  rotor.style.transform = 'none';
  flight.style.width = start.width + 'px';
  flight.style.height = start.height + 'px';
  flight.style.left = start.left - bounds.left + 'px';
  flight.style.top = start.top - bounds.top + 'px';
  const scale = board.getScreenCTM().a / source.getScreenCTM().a;
  const frames = points.map(({x, y}, index) => {
    const t = index / (points.length - 1);
    const dx = x - points[0].x;
    const dy = y - points[0].y;
    return {transform: `translate(${dx}px, ${dy}px) rotate(${from + turn * t}deg) scale(${1 + t * (scale - 1)})`};
  });
  stage.append(flight);
  try {
    const animation = flight.animate(frames, {
      duration: 1400, easing: 'ease-in-out', fill: 'both', direction: reverse ? 'reverse' : 'normal'
    });
    await finishTeachingAnimations([animation], signal);
  } finally {
    flight.remove();
  }
}

// 停顿指定毫秒，支持 AbortSignal 取消。
function pauseShape(ms, signal) {
  if (signal?.aborted) return Promise.resolve();
  return new Promise(resolve => {
    if (signal?.aborted) return resolve();
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    function cancel() {
      clearTimeout(timer);
      resolve();
    }
    signal?.addEventListener('abort', cancel, {once: true});
  });
}

// 保留原布局，按两个元素的实际边界缩放归位。结束或中断后由调用方展示正式状态。
async function fitTeachingPiece(source, target, signal) {
  if (signal.aborted || !source.animate) return;
  const a = source.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (!a.width || !a.height || !b.width || !b.height) return;
  const x = b.left - a.left + (b.width - a.width) / 2;
  const y = b.top - a.top + (b.height - a.height) / 2;
  const animation = source.animate([
    {transform:'none'},
    {transform:`translate(${x}px, ${y}px) scale(${b.width / a.width}, ${b.height / a.height})`}
  ], {delay:250, duration:500, easing:'ease-in-out', fill:'both'});
  await finishTeachingAnimations([animation], signal);
}
