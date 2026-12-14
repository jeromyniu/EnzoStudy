cellTemplates.sudoku = `
<div class="app">
  <header class="top">
    <button class="icon-btn" id="soundBtn" title="声音"></button>
    <h1>快乐数独</h1>
  </header>
  <p class="sub" id="tip">点一个空格，再选下面的数字吧～</p>

  <div class="main">
    <div class="sudoku-column col-left">
      <div class="board-wrap">
        <div class="board" data-size="4" id="board"></div>
      </div>
      <div class="dots" id="dots"></div>
    </div>
    <div class="sudoku-column col-right">
      <div class="card sudoku-panel">
        <div class="seg" id="sizeSeg">
          <button class="btn sudoku-tool on" data-size="4" style="--c:#4D96FF">4 宫格</button>
          <button class="btn sudoku-tool" data-size="6" style="--c:#8E7BFF">6 宫格</button>
        </div>
        <div class="seg" id="levelSeg">
          <button class="btn sudoku-tool on" data-level="easy" style="--c:#2FB56B">😊 容易</button>
          <button class="btn sudoku-tool" data-level="mid" style="--c:#F08C00">🙂 中等</button>
          <button class="btn sudoku-tool" data-level="hard" style="--c:#FF6B8A">😎 困难</button>
        </div>
      </div>

      <div class="pad" id="pad"></div>

      <div class="tools">
        <button class="btn sudoku-tool" id="hintBtn">💡 提示</button>
        <button class="btn sudoku-tool" id="eraseBtn">🧽 擦掉</button>
        <button class="btn sudoku-tool" id="restartBtn">🔄 重来</button>
        <button class="btn sudoku-tool" id="nextBtn">➡️ 下一题</button>
      </div>
    </div>
  </div>
</div>

<div class="win-layer" id="winLayer" inert role="dialog" aria-labelledby="winText">
  <div class="win-card">
    <div class="win-emoji" id="winEmoji">🎉</div>
    <div class="win-title" id="winTitle">太棒了！</div>
    <p class="win-text" id="winText">你填对了所有数字啦～</p>
    <div class="win-actions">
      <button class="btn ui-button" id="againBtn">🔄 再玩一次</button>
      <button class="btn ui-button ui-button--primary" id="goNextBtn">➡️ 下一题</button>
    </div>
  </div>
</div>

<div class="sudoku-toast" role="status" id="toast"></div>
`;
