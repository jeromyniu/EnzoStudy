const commutativeEquation = name => `
  <p class="ten-total commutative-equation" id="commutative-${name}-equation">
    <span class="commutative-number lecture-number" data-addend>?</span>
    <span>+</span>
    <span class="commutative-number lecture-number" data-addend>?</span>
    <span>=</span>
    <span class="commutative-number lecture-number" data-total>?</span>
  </p>
`;

cellTemplates.commutativeAddition = lectureTemplate('加法交换律', {
  content: `
    <p class="visually-hidden" id="commutative-step" role="status"></p>
    <div class="commutative-diagram">
      <div class="lecture-diagram commutative-groups">
        <div class="commutative-tray" role="group" aria-labelledby="commutative-green-label">
          <p class="visually-hidden" id="commutative-green-label"></p>
          <div class="commutative-slots" id="commutative-green" aria-hidden="true"></div>
        </div>
        <div class="commutative-tray" role="group" aria-labelledby="commutative-blue-label">
          <p class="visually-hidden" id="commutative-blue-label"></p>
          <div class="commutative-slots" id="commutative-blue" aria-hidden="true"></div>
        </div>
      </div>
      <div class="commutative-results" id="commutative-results">
        ${[['before', '交换前'], ['after', '交换后']].map(([name, title]) => `
          <section class="commutative-tray commutative-whole" data-result="${name}" aria-labelledby="commutative-${name}-title">
            <h3 class="visually-hidden" id="commutative-${name}-title">${title}</h3>
            <div class="ten-frame" id="commutative-${name}-frame" aria-hidden="true"></div>
            <p class="visually-hidden" id="commutative-${name}-count"></p>
            ${commutativeEquation(name)}
          </section>
        `).join('<span class="commutative-arrow" id="commutative-arrow" aria-hidden="true" hidden>→</span>')}
      </div>
      <div class="commutative-tray commutative-swap" id="commutative-swap-panel" role="group" aria-label="加数换位动画" hidden>
        ${commutativeEquation('swap')}
      </div>
    </div>
  `,
  actions: `
    <div class="commutative-primary">
      <button class="btn ui-button ui-button--primary commutative-control" type="button" id="commutative-next" aria-label="播放算式"><span aria-hidden="true">▶︎</span></button>
      <button class="btn ui-button ui-button--primary commutative-control" type="button" id="commutative-swap" aria-label="交换加数" hidden><span aria-hidden="true">⇄</span></button>
    </div>
    <button class="btn ui-button commutative-control" type="button" id="commutative-replay" aria-label="从头再看" hidden><span aria-hidden="true">↺</span></button>
    <button class="btn ui-button commutative-control" type="button" id="commutative-change" aria-label="换一题"><span aria-hidden="true">⏭︎</span></button>
  `
});
