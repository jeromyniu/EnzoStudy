const PLACE_VALUE_COLUMNS = [
  { id: 'hundreds', name: '百位', unit: '百', value: 100 },
  { id: 'tens', name: '十位', unit: '十', value: 10 },
  { id: 'ones', name: '个位', unit: '一', value: 1 }
];

cellTemplates.placeValue = lectureTemplate('认识十位和个位', {
  content: `
  <p class="place-intro"><strong id="place-total"></strong>10 个一合成 1 个十，10 个十合成 1 个百。<span id="place-hundred-key" hidden>图里的每条小棒代表 10 个圆点。</span></p>
  <div class="lecture-diagram place-diagram place-hundreds-diagram" id="place-hundred-groups" aria-hidden="true"></div>
  <div class="lecture-diagram place-diagram" id="place-groups" aria-hidden="true"></div>
  <div class="place-digits" id="place-digits">
    ${PLACE_VALUE_COLUMNS.map(({ id, name, unit }) => `
      <div class="place-${id}-card">
        <span>${name}</span>
        <div class="place-value"><strong id="place-${id}">0</strong></div>
        <span id="place-${id}-caption">0 个${unit}</span>
      </div>`).join('')}
    <div class="place-result">
      <span>写作</span>
      <div class="place-written-number" id="place-written-number" role="img" aria-label="待填写">
        ${PLACE_VALUE_COLUMNS.map(({ id }) => `<span class="place-written-slot place-written-${id}"><strong id="place-written-${id}"></strong></span>`).join('')}
      </div>
      <div class="place-written-order" aria-hidden="true">
        ${PLACE_VALUE_COLUMNS.map(({ id, name }) => `<span class="place-written-${id}">${name}</span>`).join('')}
      </div>
    </div>
  </div>
  <p class="place-step" id="place-step" role="status"></p>
  `,
  actions: `
    <button class="btn ui-button ui-button--primary" id="place-play" type="button">开始演示</button>
    <button class="btn ui-button" id="place-reset" type="button">重置</button>
    <button class="btn ui-button" id="place-new" type="button">换一题</button>
    <button class="btn ui-button" id="place-add" type="button">加 1 个圆点</button>
    <button class="btn ui-button" id="place-hundred-example" type="button">试试 99 加 1</button>
  `
});
