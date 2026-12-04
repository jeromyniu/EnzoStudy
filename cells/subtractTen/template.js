cellTemplates.subtractTen = lectureTemplate('跨十减法', {
  content: `
  <p class="ten-total" id="subtract-total"></p>
  <p id="subtract-step" role="status"></p>
  <div class="lecture-diagram">
    <div><div class="ten-frame" id="subtract-frame" role="img"></div></div>
    <div>
      <p class="subtract-label">十格框外</p>
      <div class="ten-tray" id="subtract-outside" role="img"></div>
    </div>
    <div>
      <p class="subtract-label" id="subtract-removed-label">拿走的圆点</p>
      <div class="ten-tray subtract-removed" id="subtract-removed" role="img"></div>
    </div>
  </div>
  `,
  actions: `
    <button class="btn ui-button ui-button--primary" id="subtract-move" type="button"></button>
    <button class="btn ui-button" id="subtract-reset" type="button">重置</button>
    <button class="btn ui-button" id="subtract-new" type="button">换一题</button>
  `
});
