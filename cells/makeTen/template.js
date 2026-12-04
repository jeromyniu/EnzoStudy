cellTemplates.makeTen = lectureTemplate('凑十法', {
  content: `
    <p class="ten-total" id="ten-total"></p>
    <p id="ten-step" role="status"></p>
    <div class="lecture-diagram make-ten-diagram">
      <div><div class="ten-frame" aria-label="十格框"></div></div>
      <div class="make-ten-plus" aria-hidden="true">
        <div class="make-ten-plus-horizontal"></div>
        <div class="make-ten-plus-vertical"></div>
      </div>
      <div><div class="ten-tray" aria-label="下面的蓝点"></div></div>
    </div>
  `,
  actions: `
      <button type="button" id="ten-move" class="btn ui-button ui-button--primary">搬进空格</button>
      <button type="button" id="ten-result" class="btn ui-button ui-button--primary" hidden>看答案</button>
      <button class="btn ui-button" type="button" id="ten-reset">重置</button>
      <button class="btn ui-button" type="button" id="ten-new">换一题</button>
  `
});
