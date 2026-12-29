cellTemplates.starGuard = `
<section class="guard game-buttons" aria-label="星球保卫战">
  <header>
    <b>星球保卫战</b>
    <audio id="bgm" loop preload="none" src="cells/starGuard/orbit.mp3"></audio>
    <button class="btn ui-button" id="music" aria-pressed="true">音乐开</button>
    <button class="btn ui-button" id="sound" aria-pressed="true">🔊 音效</button>
    <button class="btn ui-button" id="pause" disabled>暂停</button>
  </header>
  <div class="sky">
    <svg id="space" width="100%" height="100%" aria-hidden="true"></svg>
    <span id="pace" hidden></span>
    <div id="combo" aria-hidden="true"></div>
    <div class="vitals">
      <div id="life" role="meter" aria-label="炮台生命值" aria-valuemin="0" aria-valuemax="4">
        <span id="lifeText"></span>
      </div>
      <span id="repair" role="status"></span>
    </div>
    <div class="hud"><span id="hp"></span><span id="round"></span><span id="score"></span></div>
    <div class="panel" id="panel">
      <h2 id="headline">守住星球！</h2>
      <div id="detail">守住炮台，看看能击落多少艘飞碟</div>
      <button class="btn ui-button ui-button--primary" id="start">▶ 开始游戏</button>
      <button class="btn ui-button" id="home" hidden>选关</button>
    </div>
    <span id="clock" class="visually-hidden"></span>
    <span class="visually-hidden" id="prompt" aria-live="polite"></span>
  </div>
  <div id="settings">
    <div id="decks" role="group" aria-label="题库"></div>
    <div id="intro"></div>
    <div id="mathOptions" role="group" aria-label="每波数学题数">
      <button class="btn ui-button" aria-pressed="false">单题</button>
      <button class="btn ui-button" id="double" aria-pressed="true">双题</button>
    </div>
    <small>10 秒起步，每连对 5 题加速，漏掉飞碟会放慢</small>
    <small>漏掉一艘扣一格血，连续三题一次答对回一格血</small>
  </div>
  <div id="play" hidden>
    <div class="readout"><button id="voice" class="btn ui-button">🔊 听</button>
      <strong id="feedback" role="status"></strong>
      <button id="restart" class="btn ui-button">选关</button>
    </div>
    <div id="keys" class="keypad"></div>
  </div>
</section>`;
