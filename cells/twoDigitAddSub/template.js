cellTemplates.twoDigitAddSub = lectureTemplate('两位数加减', {
  content: `
    <div class="two-tabs" role="group" aria-label="题目切换"></div>
    <div class="two-stage" id="two-stage">
      <div class="two-expr" id="two-total" role="group" aria-label="算式"></div>
      <div class="two-stamps" role="group" aria-label="数位印章">
        <button type="button" class="btn ui-button two-stamp ten" data-stamp="ten" data-drag aria-pressed="false">
          <span class="stamp-icon bundle" aria-hidden="true"><i></i><i></i><i></i><i></i></span>十位
        </button>
        <button type="button" class="btn ui-button two-stamp one" data-stamp="one" data-drag aria-pressed="false">
          <span class="stamp-icon dot" aria-hidden="true"></span>个位
        </button>
        <button type="button" class="btn ui-button two-clear" id="two-clear">↺ 重标</button>
      </div>
      <div class="lecture-diagram two-work" id="two-board"></div>
      <svg class="two-wires" id="two-wires" aria-hidden="true">
        <defs>
          <marker id="two-arrow-ten" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
            <path class="wire-arrow ten" d="M2 1.5L8 5L2 8.5" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </marker>
          <marker id="two-arrow-one" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
            <path class="wire-arrow one" d="M2 1.5L8 5L2 8.5" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </marker>
        </defs>
      </svg>
      <p class="visually-hidden" id="two-status" role="status" aria-live="polite"></p>
    </div>`,
  actions: `
    <button type="button" class="btn ui-button ui-button--primary" id="two-go"></button>
    <button type="button" class="btn ui-button" id="two-reset">重置</button>
    <button type="button" class="btn ui-button" id="two-next">下一题 →</button>
    <button type="button" class="btn ui-button" id="two-shuffle">换一组</button>`
});
