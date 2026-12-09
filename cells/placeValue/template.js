const PLACE_VALUE_BASES = [2, 5, 10];

cellTemplates.placeValue = lectureTemplate('认识十位和个位', {
  content: `
  <div class="place-base-control">
    <label for="place-base">进制</label>
    <select class="form-select" id="place-base">
      ${PLACE_VALUE_BASES.map(base =>
        `<option value="${base}"${base === 10 ? ' selected' : ''}>${base} 进制</option>`).join('')}
    </select>
  </div>
  <p class="place-intro">
    <strong id="place-total"></strong><span id="place-rule"></span>
    <span id="place-group-key" hidden></span>
  </p>
  <div id="place-diagrams" aria-hidden="true"></div>
  <div class="place-digits" id="place-digits">
    <div class="place-columns" id="place-columns"></div>
    <div class="place-result">
      <span id="place-result-label">写作</span>
      <div class="place-written-number" id="place-written-number" role="img" aria-label="待填写"></div>
      <div class="place-written-order" id="place-written-order" aria-hidden="true"></div>
    </div>
  </div>
  <p class="place-step" id="place-step" role="status"></p>
  `,
  actions: `
    <button class="btn ui-button ui-button--primary" id="place-play" type="button">开始演示</button>
    <button class="btn ui-button" id="place-reset" type="button">重置</button>
    <button class="btn ui-button" id="place-new" type="button">换一题</button>
    <button class="btn ui-button" id="place-add" type="button">加 1 个圆点</button>
    <button class="btn ui-button" id="place-carry-example" type="button">试试 99 加 1</button>
  `
});
