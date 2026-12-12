cellTemplates.arithmeticCrossword = `
<section class="arithmetic-crossword game-buttons" aria-labelledby="crossword-heading">
  <div class="crossword-panel">
    <header class="crossword-header">
      <h1 id="crossword-heading">加减法数独</h1>
      <span role="status" data-crossword-level></span>
    </header>
    <div class="crossword-actions">
      <button class="btn ui-button" type="button" data-crossword-previous>上一关</button>
      <button class="btn ui-button" type="button" data-crossword-refresh>换一题</button>
      <button class="btn ui-button ui-button--primary" type="button" data-crossword-check>检查答案</button>
      <button class="btn ui-button" type="button" data-crossword-next>下一关</button>
    </div>
    <p class="crossword-feedback" role="status" data-crossword-feedback></p>
    <div class="crossword-play">
      <div class="crossword-board" role="group" aria-label="算式棋盘"
        data-exercise-question="multiple" data-exercise-static-selection></div>
      <div class="keypad" role="group" aria-label="数字键盘"></div>
    </div>
  </div>
</section>
`;
