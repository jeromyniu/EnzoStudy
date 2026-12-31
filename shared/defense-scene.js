// 与题库无关的 SVG 场景。按可见区域的像素布局，避免宽屏拉伸或竖屏裁掉目标。
function mountDefenseScene(svg) {
  const dots = Array.from({length: 103}, (_, i) =>
    `<circle cx="${(i * 61.39) % 100}%" cy="${(i * i * 4.13) % 100}%" r="${i % 4 === 0 ? 1.6 : .85}" opacity="${.35 + (i % 7) / 11}"/>`).join('');
  svg.innerHTML = `
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stop-color="var(--space-night)"/><stop offset=".52" stop-color="var(--space-orbit)"/>
        <stop offset="1" stop-color="var(--space-haze)"/>
      </linearGradient>
      <linearGradient id="metal" x2="0" y2="1">
        <stop stop-color="var(--space-light)"/><stop offset=".5" stop-color="var(--space-ice)"/>
        <stop offset=".51" stop-color="var(--space-metal)"/><stop offset="1" stop-color="var(--space-haze)"/>
      </linearGradient>
      <radialGradient id="planet" cx=".3" cy=".2" r=".85">
        <stop stop-color="var(--space-energy)"/><stop offset="1" stop-color="var(--space-flame)"/>
      </radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#sky)"/>
    <g fill="var(--space-light)">${dots}</g>
    <g id="saturn" transform="translate(80 100) rotate(-24)">
      <circle r="38" fill="url(#planet)"/>
      <path d="M-34 -10 Q-114 6 0 8 T34 -10" fill="none" stroke="var(--space-energy)" stroke-width="5"/>
      <path d="M-24 -20 Q-12 -33 4 -31" fill="none" stroke="var(--space-light)" stroke-width="4" stroke-linecap="round" opacity=".65"/>
    </g>
    <g id="moon" fill="var(--space-ice)"><circle r="19"/><g fill="var(--space-metal)"><circle cx="-7" cy="-6" r="5"/><circle cx="6" cy="7" r="7"/></g></g>
    <g id="terrain">
      <path d="M0 82V28L43 15 77 28 142 0 234 38 312 20 421 40 518 25 632 42 701 12 772 24 849 0 909 24 1000 10V82Z" fill="var(--space-orbit)"/>
      <path d="M0 82V42Q250 10 500 48Q750 12 1000 42V82Z" fill="var(--space-night)" stroke="var(--space-ice)" stroke-width="3"/>
      <path d="M0 69H1000" stroke="var(--space-metal)" stroke-width="4" stroke-dasharray="28 12"/>
    </g>
    <g id="base" stroke="var(--space-night)" stroke-width="3" stroke-linejoin="round">
      <g id="barrel">
        <path d="M-13 0L-10 -46H10L13 0Z" fill="url(#metal)"/>
        <rect x="-15" y="-53" width="30" height="16" rx="4" fill="var(--space-energy)"/>
        <path d="M-8 -45H8" stroke="var(--space-flame)"/>
      </g>
      <path d="M-42 15L-29 -9H29L42 15Z" fill="url(#metal)"/>
      <circle r="22" fill="url(#metal)"/><circle r="13" fill="var(--space-orbit)"/>
      <circle id="core" r="7" fill="var(--space-energy)" stroke="none"/>
      <rect x="-50" y="14" width="100" height="12" rx="5" fill="var(--space-haze)"/>
      <path id="damage" d="M-14 -14L-9 -6 -14 1 -8 10 M24 -9L18 4 26 7" fill="none"/>
    </g>
    <g id="ship" stroke="var(--space-night)" stroke-width="3">
      <path d="M-24 -18Q-24 -48 0 -48T24 -18" fill="var(--space-metal)"/>
      <path d="M-12 -32Q0 -39 12 -32" stroke-width="10" stroke-linecap="round"/>
      <path d="M-6 -34V-31M6 -34V-31" stroke="var(--space-energy)" stroke-linecap="round"/>
      <path d="M-61 -17L-85 0Q-91 10 -70 14L-38 18H38L70 14Q91 10 85 0L61 -17Z" fill="url(#planet)"/>
      <path class="ship-base" d="M-36 28L-26 34H26L36 28Z" fill="var(--space-energy)"/>
      <rect x="-61" y="-24" width="122" height="51" rx="17" fill="var(--space-light)"/>
      <text id="task" y="11" text-anchor="middle" font-size="29" font-weight="900" stroke="none" fill="var(--space-night)"></text>
    </g>
    <g stroke-linecap="round" id="ray">
      <path stroke="var(--space-energy)" stroke-width="11"/><path stroke="var(--space-light)" stroke-width="5"/>
    </g>
    <g id="burst" fill="none">
      <circle r="40" stroke="var(--space-light)" stroke-width="5"/>
      <circle r="57" stroke="var(--space-energy)" stroke-width="16" stroke-dasharray="6 24"/>
    </g>`;
  const part = id => svg.querySelector('#' + id);
  const transform = (id, value) => part(id).setAttribute('transform', value);
  const move = (x,y) => 'translate(' + x + ' ' + y + ')';
  const second = part('ship').cloneNode(true);
  second.id = 'partner';
  second.querySelector('text').id = 'partnerTask';
  part('ship').after(second);
  let w, h, unit;
  function resize() {
    w = svg.clientWidth;
    h = svg.clientHeight;
    unit = Math.min(1.25, w / 340, h / 345);
    transform('saturn', move(w * .14, h * .32) + ' rotate(-24) scale(' + unit + ')');
    transform('moon', move(w * .88, h * .42));
    transform('terrain', move(0,h-82) + ' scale(' + w / 1000 + ' 1)');
  }
  // 侧图与飞碟共用原画幅。窄屏只缩小带问号的飞碟，保留原来的炮台和纵向路程。
  const halfShip = 93;
  const sideScale = () => Math.min(unit, w / 760);
  const heightAt = fraction => 44 + 50 * unit + (h - 76 - 123 * unit) * fraction;
  const distance = (scale,fall) => (w * .44 - halfShip * scale) * (1 - fall ** 3);
  function positionPicture(picture, lane, headerHeight) {
    if (!w || !h) return;
    const scale = sideScale(), margin = w * .04;
    // 前段飞碟始终在图的另一侧，之后飞碟顶部已低于图底。矮屏按整条轨迹留空间。
    const top = headerHeight + 8;
    const view = picture.viewBox.baseVal;
    const ratio = view.width / view.height;
    let width = 0, bottom = top;
    // 比较不同下落进度处的可用矩形，优先保留较大的题图。
    for (const until of [.48, .6, .75, 1]) {
      const limit = until === 1 ? h - 54 : heightAt(until) - 50 * scale - 10;
      const room = w / 2 + distance(scale,until) - halfShip * scale - margin - 10;
      const size = Math.min(room, (limit-top)*ratio);
      if (size > width) {
        width = size;
        bottom = limit;
      }
    }
    width = Math.min(width,235 * ratio);
    const height = width / ratio;
    picture.style.width = width + 'px';
    picture.style.height = height + 'px';
    picture.style.top = (top + (bottom-top-height)/2) + 'px';
    picture.style.left = (lane < 0 ? w-margin-width : margin) + 'px';
  }
  function draw({prompt, partner, lane, paired, sidePicture, fall, partnerFall = fall, effect, progress, hp, maxHp}) {
    if (!w || !h) return;
    const cx = w / 2, cy = h - 32;
    // 左右各留画幅的 6%。每架飞碟按半宽 93（含描边和间隔）预留位置。
    const scale = paired ? Math.min(unit,w * .44 / (2 * halfShip)) : sidePicture ? sideScale() : unit;
    const x = cx + lane * (paired ? Math.min(distance(scale,0), w / 4, 240) : distance(scale,fall));
    const y = heightAt(fall);
    const angle = Math.atan2(x-cx,cy-y) * 180 / Math.PI;
    const hit = effect === 'hit', crash = effect === 'crash';
    const kick = hit ? 7 * Math.sin(Math.PI * Math.min(1,progress*3)) : 0;
    const shake = crash ? 8 * Math.sin(8*Math.PI*progress) * (1-progress) : 0;
    transform('base', move(cx+shake,cy) + ' scale(' + unit + ')');
    transform('barrel','rotate(' + angle + ') translate(0 ' + kick + ')');
    part('damage').style.display = hp < maxHp ? '' : 'none';
    part('core').setAttribute('fill', hp < 2 ? 'var(--space-flame)' : 'var(--space-energy)');
    function place(id, label, text, center, fraction, hidden) {
      const task = part(label);
      if (task.textContent !== text) {
        task.textContent = text;
        task.setAttribute('font-size', Math.min(29, 180 / text.length));
      }
      transform(id, move(center,heightAt(fraction)) + ' scale(' + scale + ')');
      part(id).style.display = !text || hidden ? 'none' : '';
    }
    place('ship','task',prompt,x,fall,crash || (hit && progress >= .32));
    place('partner','partnerTask',partner || '',w-x,partnerFall,false);
    part('ray').style.display = hit && progress < .42 ? '' : 'none';
    if (hit) {
      const path = 'M' + cx + ' ' + cy + 'L' + x + ' ' + y;
      for (const line of part('ray').children) {
        line.setAttribute('d',path);
        line.setAttribute('stroke-dasharray',Math.hypot(x-cx,y-cy)*Math.min(1,progress/.32) + ' 2000');
      }
    }
    const radius = crash ? progress : (progress - .32) / .68;
    part('burst').style.opacity = (crash || hit) && radius > 0 ? 1-radius : 0;
    transform('burst',move(x,crash ? cy-35 : y) + ' scale(' + Math.max(0,radius*1.8) + ')');
  }
  // 下落与炮管跟随同一时钟。命中时前 32% 射出光束，随后扩散；撞击时衰减震动。
  let frame;
  function stop() { cancelAnimationFrame(frame); }
  function run(render) {
    stop();
    function tick() {
      render();
      frame = requestAnimationFrame(tick);
    }
    tick();
  }
  return {resize, positionPicture, draw, run, stop};
}

// 连击徽章独立播放 900ms，弹出、停留、上浮淡出。取消时回到透明状态。
function mountComboBadge(badge) {
  let motion;
  function clear() {
    motion?.cancel();
    motion = null;
  }
  function show(count) {
    clear();
    if (count < 2) return;
    badge.textContent = '★ ' + count + '连击';
    motion = badge.animate([
      {opacity:0, transform:'translateY(6px) scale(.6)'},
      {opacity:1, transform:'scale(1.08)', offset:.16},
      {opacity:1, transform:'scale(1)', offset:.26},
      {opacity:1, transform:'scale(1)', offset:.68},
      {opacity:0, transform:'translateY(-10px) scale(.96)'}
    ], {duration:900, easing:'ease-out'});
  }
  return {show, clear};
}
