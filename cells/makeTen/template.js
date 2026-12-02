cellTemplates.makeTen = `
<section class="practice make-ten" aria-labelledby="ten-title">
    <h2 id="ten-title">凑十法</h2>
    <p id="ten-step" role="status"></p>
    <div class="ten-frame" aria-label="十格框"></div>
    <div class="ten-tray" aria-label="下面的蓝点"></div>
    <p class="ten-total" id="ten-total"></p>
    <div class="actions">
      <button type="button" id="ten-move" class="primary">搬进空格</button>
      <button type="button" id="ten-result" class="primary" hidden>看答案</button>
      <button type="button" id="ten-reset">重置</button>
      <button type="button" id="ten-new">换一题</button>
    </div>
  </section>
`;
