cellTemplates.inverseOperations = lectureTemplate('加减法的关系', {
  content: `
    <h2>加减法的关系</h2>
    <p id="inverse-step" role="status"></p>
    <div class="lecture-diagram inverse-diagram">
      <div class="inverse-tray inverse-whole">
        <p class="inverse-label" id="inverse-whole-label"></p>
        <div class="inverse-slots" id="inverse-whole" aria-hidden="true"></div>
      </div>
      <div class="lecture-diagram inverse-parts">
        <div class="inverse-tray">
          <p class="inverse-label" id="inverse-green-label"></p>
          <div class="inverse-slots" id="inverse-green" aria-hidden="true"></div>
        </div>
        <div class="inverse-tray">
          <p class="inverse-label" id="inverse-blue-label"></p>
          <div class="inverse-slots" id="inverse-blue" aria-hidden="true"></div>
        </div>
      </div>
    </div>
    <p class="ten-total" id="inverse-equation"></p>
    <div id="inverse-summary" hidden>
      <p>加进去几个，再减掉同样多，就回到原来的数量。</p>
      <ul class="inverse-equations" id="inverse-facts" role="list"></ul>
    </div>
  `,
  actions: `
    <button class="btn ui-button ui-button--primary" type="button" id="inverse-next"></button>
    <button class="btn ui-button" type="button" id="inverse-replay" hidden>从头再看</button>
    <button class="btn ui-button" type="button" id="inverse-new">换一题</button>
  `
});
