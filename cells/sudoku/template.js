cellTemplates.sudoku = `
<div class="app">
  <header class="top">
    <button class="icon-btn" id="soundBtn" title="声音"></button>
    <h1>快乐数独</h1>
    <button class="icon-btn" id="modeBtn" title="切换图案"></button>
  </header>
  <p class="sub" id="tip">点一个空格，再选下面的小恐龙吧～</p>

  <div class="main">
    <div class="col col-left">
      <div class="board-wrap">
        <div class="board" data-size="4" id="board"></div>
      </div>
      <div class="dots" id="dots"></div>
    </div>
    <div class="col col-right">
      <div class="card">
        <div class="seg" id="sizeSeg">
          <button class="btn on" data-size="4" style="--c:#4D96FF">4 宫格</button>
          <button class="btn" data-size="6" style="--c:#8E7BFF">6 宫格</button>
        </div>
        <div class="seg" id="levelSeg">
          <button class="btn on" data-level="easy" style="--c:#2FB56B">😊 容易</button>
          <button class="btn" data-level="mid" style="--c:#F08C00">🙂 中等</button>
          <button class="btn" data-level="hard" style="--c:#FF6B8A">😎 困难</button>
        </div>
      </div>

      <div class="pad" id="pad"></div>

      <div class="tools">
        <button class="btn" id="hintBtn">💡 提示</button>
        <button class="btn" id="eraseBtn">🧽 擦掉</button>
        <button class="btn" id="restartBtn">🔄 重来</button>
        <button class="btn" id="nextBtn">➡️ 下一题</button>
      </div>
    </div>
  </div>
</div>

<div class="win-layer" id="winLayer">
  <div class="win-card">
    <div class="win-emoji" id="winEmoji">🎉</div>
    <div class="win-title" id="winTitle">太棒了！</div>
    <p class="win-text" id="winText">你把小恐龙都送回家啦～</p>
    <div class="win-actions">
      <button class="btn" id="againBtn" style="--c:#8A93AB">🔄 再玩一次</button>
      <button class="btn on" id="goNextBtn" style="--c:#4D96FF">➡️ 下一题</button>
    </div>
  </div>
</div>

<div class="toast" id="toast"></div>
`;
