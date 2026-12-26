// 供页卡状态机生成 DOM 的小工具，静态骨架仍由 lectureTemplate 提供。
function shapeNode(doc, tag, className, attrs = {}) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null) continue;
    if (key === 'text') node.textContent = value;
    else node.setAttribute(key, String(value));
  }
  return node;
}

function shapeSvg(doc, viewBox, className = '') {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', viewBox);
  if (className) svg.setAttribute('class', className);
  return svg;
}

function shapePath(doc, d, className = '') {
  const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  if (className) path.setAttribute('class', className);
  return path;
}

function shapeSvgNode(doc, tag, className, attrs = {}) {
  const node = doc.createElementNS('http://www.w3.org/2000/svg', tag);
  if (className) node.setAttribute('class', className);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null) continue;
    node.setAttribute(key, String(value));
  }
  return node;
}

cellTemplates.shapeIntro = lectureTemplate('认识图形', {
  content: `
    <div class="shape-page">
      <div class="shape-steps" role="tablist" aria-label="四课切换">
        <button class="btn ui-button shape-step" type="button" role="tab" data-lesson="1" aria-label="第一课 分一分">1</button>
        <button class="btn ui-button shape-step" type="button" role="tab" data-lesson="2" aria-label="第二课 摸一摸">2</button>
        <button class="btn ui-button shape-step" type="button" role="tab" data-lesson="3" aria-label="第三课 描一描">3</button>
        <button class="btn ui-button shape-step" type="button" role="tab" data-lesson="4" aria-label="第四课 拼一拼">4</button>
      </div>
      <div class="shape-stage" id="shape-stage">
        <div class="shape-work" id="shape-work"></div>
        <div class="shape-arrow" id="shape-arrow" aria-hidden="true"></div>
        <div class="shape-result" id="shape-result"></div>
      </div>
      <div class="shape-extra" id="shape-extra"></div>
      <div class="shape-feedback visually-hidden" id="shape-feedback" role="status" aria-live="polite"></div>
    </div>
  `,
  actions: `
    <button class="btn ui-button ui-button--primary shape-icon-btn" type="button" data-shape-action="demo" aria-label="播放演示">▶︎</button>
    <button class="btn ui-button shape-icon-btn" type="button" data-shape-action="replay" aria-label="从头再看">↺</button>
    <button class="btn ui-button shape-icon-btn" type="button" data-shape-action="next" aria-label="换一题">⏭︎</button>
  `
});
