cellTemplates.placeValue = lectureTemplate('认识十位和个位', {
  content: `
  <p class="place-intro"><strong id="place-total"></strong>满 10 个圆点才算 1 个十。凑不满 10 个，剩下几个一就往个位记几。</p>
  <div class="lecture-diagram place-diagram" id="place-groups" aria-hidden="true"></div>
  <div class="place-digits">
    <div class="place-tens-card"><span>十位</span><div class="place-value"><strong id="place-tens">0</strong></div><span id="place-tens-caption">0 个十</span></div>
    <div class="place-ones-card"><span>个位</span><div class="place-value"><strong id="place-ones">0</strong></div><span id="place-ones-caption">0 个一</span></div>
    <div class="place-result" id="place-result">
      <span>写作</span>
      <div class="place-written-number" id="place-written-number" role="img" aria-label="待填写">
        <span class="place-written-slot"><strong id="place-written-tens"></strong></span><span class="place-written-slot"><strong id="place-written-ones"></strong></span>
      </div>
      <span class="place-written-order" aria-hidden="true"><span>十位</span><span>个位</span></span>
    </div>
  </div>
  <p class="visually-hidden" id="place-step" role="status"></p>
  `,
  actions: `
    <button class="btn ui-button ui-button--primary" id="place-play" type="button">开始演示</button>
    <button class="btn ui-button" id="place-reset" type="button">重置</button>
    <button class="btn ui-button" id="place-new" type="button">换一题</button>
    <button class="btn ui-button" id="place-add" type="button">加 1 个圆点</button>
  `
});
