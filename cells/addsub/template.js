cellTemplates.addsub = `
<div class="layout exercise-buttons">
  <div class="main">
    <div class="exercise-panel card">
      <h2 class="section-title">口算与算式填空（加法含进位 · 减法 10 以内）</h2>
      <div class="calc-grid" id="calcGrid"></div>
      <div class="controls">
        <button class="btn ui-button ui-button--submit" onclick="pgA_checkAnswers()" type="button">↑ 提交</button>
        <button class="btn ui-button ui-button--new" onclick="pgA_newBatch()" type="button">↻ 换一批题</button>
      </div>
      <div class="score" id="score"></div>
    </div>
  </div>

  <div class="side">
    <div class="keypad" id="exercise-keypad"></div>
  </div>
</div>
`;
