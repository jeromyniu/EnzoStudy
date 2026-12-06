cellTemplates.timedAddsub = `
<div class="layout exercise-buttons timed-layout">
  <div class="main">
    <div class="exercise-panel card">
      <h2 class="section-title" id="timed-title">加减法 · 计时</h2>
      <form id="timed-setup">
        <label class="calc-item timed-setting">
          <span>每题</span>
          <input class="form-control ans-input" id="timed-seconds" type="text" inputmode="none"
            maxlength="3" value="5" autocomplete="off" aria-label="每题秒数"
            aria-describedby="timed-setting-hint timed-setting-error">
          <span>秒</span>
        </label>
        <p class="hint timed-setting-hint" id="timed-setting-hint">每组 10 题 · 每题可设 1～300 秒</p>
        <p class="timed-wrong timed-setting-error" id="timed-setting-error" role="alert" hidden>请输入 1～300 秒。</p>
        <button class="btn ui-button ui-button--primary timed-start" type="submit">开始练习</button>
      </form>
      <div id="timed-round" hidden>
        <p class="hint" id="timed-progress"></p>
        <p class="score" id="timed-countdown" role="timer"></p>
        <div class="calc-item" data-exercise-question data-exercise-question-background id="timed-question">
          <span id="timed-left"></span><span class="op" id="timed-op"></span>
          <span id="timed-right"></span><span class="op">=</span>
          <input class="form-control ans-input" id="timed-answer" type="text" inputmode="none"
            maxlength="2" autocomplete="off" aria-label="答案">
        </div>
        <div class="controls timed-round-controls">
          <button class="btn ui-button ui-button--primary" id="timed-next" type="button" disabled>下一题</button>
          <button class="btn ui-button" id="timed-restart" type="button">从头再来</button>
        </div>
      </div>
      <section id="timed-results" hidden>
        <h2 class="score" id="timed-score" tabindex="-1"></h2>
        <p class="hint">耗时按最后一次填写答案计算，未作答按停留时间计算。</p>
        <div class="table-responsive timed-table-wrap">
          <table class="table timed-table">
            <thead><tr><th scope="col">算式</th><th scope="col">作答</th><th scope="col">正确答案</th><th scope="col">耗时</th><th scope="col">结果</th></tr></thead>
            <tbody id="timed-rows"></tbody>
          </table>
        </div>
        <button class="btn ui-button ui-button--new" id="timed-again" type="button">再练一组</button>
      </section>
    </div>
  </div>
  <div class="side" id="timed-side">
    <div class="keypad" id="exercise-keypad"></div>
  </div>
</div>
`;
