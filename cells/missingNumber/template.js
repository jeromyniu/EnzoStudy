cellTemplates.missingNumber = lectureTemplate(CELL_CONFIG.missingNumber.title, {
  content: `
    <div class="missing-page" id="missing-page" data-step="0" data-roles="off" data-emphasis="off">
      <div class="missing-variants">
        <p class="missing-label missing-variants-label">同一张图，换个问法</p>
        <div class="missing-variant-list" id="missing-variants" role="group" aria-label="同一张图的几种问法"></div>
      </div>
      <ol class="missing-steps" id="missing-steps" aria-label="讲解步骤">
        <li class="missing-step" data-state="todo">① 读成一句话</li>
        <li class="missing-step" data-state="todo">② 找全部</li>
        <li class="missing-step" data-state="todo">③ 请进框里</li>
        <li class="missing-step" data-state="todo">④ 读算式</li>
      </ol>
      <div class="missing-card missing-original">
        <p class="missing-label">这道题</p>
        <div class="missing-equation" id="missing-tokens" role="group" aria-label="这道题"></div>
      </div>
      <div class="missing-card missing-diagram">
        <div class="number-bond missing-bond" id="missing-diagram" role="img" aria-label="绿框和蓝框，还没有填数">
          <div class="number-bond-whole">
            <div class="missing-whole-quantity" id="missing-whole-quantity">
              <div class="missing-whole-dots" id="missing-whole-dots" data-frames="2" aria-hidden="true">
                <div class="missing-frame" id="missing-frame-a"></div>
                <div class="missing-frame" id="missing-frame-b"></div>
              </div>
              <span class="missing-role-label" id="missing-whole-label">全部（一共）</span>
              <span class="number-bond-number" id="missing-whole-number"></span>
            </div>
          </div>
          <svg class="number-bond-branches" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 30 100 L 50 0 L 70 100"></path>
          </svg>
          <div class="number-bond-parts">
            <div class="missing-part" id="missing-left-part">
              <span class="number-bond-number" id="missing-left-number"></span>
              <span class="missing-role-label">一份</span>
              <div class="missing-part-dots" id="missing-left-dots" aria-hidden="true"></div>
            </div>
            <div class="missing-part" id="missing-right-part">
              <span class="number-bond-number" id="missing-right-number"></span>
              <span class="missing-role-label">一份</span>
              <div class="missing-part-dots" id="missing-right-dots" aria-hidden="true"></div>
            </div>
          </div>
        </div>
      </div>
      <p class="missing-say" id="missing-say" role="status" aria-live="polite">先看这道题，里面藏着一个数。点「下一步」，把它请进绿框和蓝框里。</p>
      <div class="missing-card missing-new-card">
        <p class="missing-label">新算式</p>
        <div class="missing-equation missing-new-equation" id="missing-new-eq" role="group" aria-label="新算式"></div>
      </div>
    </div>
  `,
  actions: `
    <button class="btn ui-button ui-button--primary" type="button" id="missing-next">下一步</button>
    <button class="btn ui-button" type="button" id="missing-play">连续播放</button>
    <button class="btn ui-button" type="button" id="missing-new">换一题</button>
  `
});
