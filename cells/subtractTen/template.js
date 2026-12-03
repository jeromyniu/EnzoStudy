cellTemplates.subtractTen = `
<section class="practice make-ten" aria-label="跨十减法">
  <p class="ten-total" id="subtract-total"></p>
  <p id="subtract-step" role="status"></p>
  <div class="ten-frame" id="subtract-frame" role="img"></div>
  <p class="subtract-label">十格框外</p>
  <div class="ten-tray" id="subtract-outside" role="img"></div>
  <p class="subtract-label" id="subtract-removed-label">拿走的圆点</p>
  <div class="ten-tray subtract-removed" id="subtract-removed" role="img"></div>
  <div class="actions">
    <button class="ui-button ui-button--primary" id="subtract-move" type="button"></button>
    <button class="ui-button" id="subtract-reset" type="button">重置</button>
    <button class="ui-button" id="subtract-new" type="button">换一题</button>
  </div>
</section>
`;
