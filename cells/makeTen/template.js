cellTemplates.makeTen = `
<section class="practice make-ten" aria-label="凑十法">
    <p class="ten-total" id="ten-total"></p>
    <p id="ten-step" role="status"></p>
    <div class="ten-frame" aria-label="十格框"></div>
    <div class="ten-tray" aria-label="下面的蓝点"></div>
    <div class="actions">
      <button type="button" id="ten-move" class="ui-button ui-button--primary">搬进空格</button>
      <button type="button" id="ten-result" class="ui-button ui-button--primary" hidden>看答案</button>
      <button class="ui-button" type="button" id="ten-reset">重置</button>
      <button class="ui-button" type="button" id="ten-new">换一题</button>
    </div>
  </section>
`;
