cellTemplates.addsub = `
<div class="layout">
  <div class="main">
    <div class="container">
      <div class="controls">
        <button class="btn btn-check" onclick="pgA_checkAnswers()" type="button">✅ 提交</button>
        
        <button class="btn btn-new" onclick="pgA_newBatch()" type="button">🔄 换一批题</button>
      </div>
      <h2 class="section-title">一、口算（加法进位 · 减法 10 以内）</h2>
      <div class="calc-grid" id="calcGrid"></div>
      <div class="score" id="score"></div>
      <p class="hint">💡 填好一题会自动跳到下一空；按键盘 R 键也能换一批新题。</p>
    </div>
  </div>

  <div class="side">
    <div class="keypad">
      <div class="keypad-title">👇 点空格后填数字（不会弹出系统键盘）</div>
      <div class="keypad-grid" id="keypad"></div>
      <div class="keypad-foot">答案在 0～20 之间，直接点对应数字</div>
    </div>
  </div>
</div>
`;
