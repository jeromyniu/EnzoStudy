cellTemplates.sudoku = `
<div class="app">
  <header class="top">
    <button class="icon-btn" id="soundBtn" title="声音"></button>
    <h1><span>快</span><span>乐</span><span>数</span><span>独</span></h1>
  </header>


  <div class="main">
    <div class="sudoku-column col-left">
      <div class="board-wrap">
        <div class="board" data-size="4" id="board"></div>
      </div>
      <div class="nest" id="nest" role="img">
        <i class="sprite egg"></i><i class="sprite crack"></i><i class="sprite hatch"></i>
        <b id="count"></b>
      </div>
      <div class="dots" id="dots"></div>
    </div>
    <div class="sudoku-column col-right">
      <div class="guide">
        <i class="sprite detective" aria-hidden="true"></i>
        <p id="tip" role="status"></p>
      </div>
      <div class="sudoku-panel">
        <div class="seg" id="sizeSeg">
          <button class="btn sudoku-tool on" data-size="4">4 宫格</button>
          <button class="btn sudoku-tool" data-size="6">6 宫格</button>
        </div>
        <div class="seg" id="levelSeg">
          <button class="btn sudoku-tool on" data-level="easy">容易</button>
          <button class="btn sudoku-tool" data-level="mid">中等</button>
          <button class="btn sudoku-tool" data-level="hard">困难</button>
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
    <div class="sprite" id="winEmoji"></div>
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
