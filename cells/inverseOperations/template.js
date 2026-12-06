cellTemplates.inverseOperations = lectureTemplate(CELL_CONFIG.inverseOperations.title, {
  content: `
    <h2>${CELL_CONFIG.inverseOperations.title}</h2>
    <p class="inverse-step" id="inverse-step" role="status"></p>
    <div class="inverse-diagram">
      ${numberBondTemplate(
        `<div class="inverse-quantity">
          <div class="ten-frame inverse-whole-dots" id="inverse-whole-dots" aria-hidden="true"></div>
          ${numberBondNumber()}
        </div>`,
        ...['left', 'right'].map(part => `<div class="inverse-quantity">
          ${numberBondNumber()}
          <div class="inverse-part-dots" id="inverse-${part}-dots" aria-hidden="true"></div>
        </div>`)
      )}
    </div>
    <ul class="inverse-equations" id="inverse-equations" aria-label="四个加减算式" role="list"></ul>
  `,
  actions: `
    <button class="btn ui-button ui-button--primary" type="button" id="inverse-next">下一步</button>
    <button class="btn ui-button" type="button" id="inverse-play">连续播放</button>
    <button class="btn ui-button" type="button" id="inverse-new">换一题</button>
  `
});
