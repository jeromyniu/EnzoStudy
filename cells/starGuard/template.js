cellTemplates.starGuard = `
<section class="guard game-buttons" aria-label="星球保卫战">
  <header id="menuBar">
    <b>星球保卫战</b>
    <audio id="bgm" loop preload="none" src="cells/starGuard/orbit.mp3"></audio>
    <div id="audioOptions">
      <button class="btn ui-button" id="music" aria-pressed="true">音乐开</button>
      <button class="btn ui-button" id="sound" aria-pressed="true">🔊 音效</button>
    </div>
  </header>
  <div class="sky" id="battlefield">
    <svg id="space" width="100%" height="100%" aria-hidden="true"></svg>
    <span id="pace" hidden></span>
    <svg id="prepScene" viewBox="0 0 280 116" aria-hidden="true" hidden></svg>
    <div id="combo" aria-hidden="true"></div>
    <div class="hud">
      <div id="life" role="meter" aria-label="炮台生命值" aria-valuemin="0" aria-valuemax="${GameDifficulty.starGuard.hpMax}">
        <span id="lifeText" class="visually-hidden"></span>
      </div>
      <span id="repair" class="visually-hidden" role="status"></span>
      <span id="hp" class="visually-hidden"></span>
      <span id="gameTime" role="timer" aria-label="本局剩余时间"></span>
      <span id="round"></span>
      <span id="score"></span>
      <button class="btn ui-button" id="pause" aria-label="暂停和设置" disabled>Ⅱ</button>
    </div>
    <div class="panel" id="panel" aria-labelledby="headline">
      <h2 id="headline">守住星球！</h2>
      <div id="detail">守住炮台，看看能击落多少艘飞碟</div>
      <button class="btn ui-button ui-button--primary" id="start">▶ 开始游戏</button>
      <button class="btn ui-button" id="restart" hidden>返回选关</button>
    </div>
    <span id="clock" class="visually-hidden"></span>
    <span class="visually-hidden" id="prompt" aria-live="polite"></span>
  </div>
  <div id="settings">
    <div id="decks" role="group" aria-label="题库"></div>
    <div id="intro"></div>
    <label id="chineseOptions" hidden>练习主题
      <select id="topic" class="btn ui-button"><option value="">全部主题</option></select>
    </label>
    <div id="englishOptions" role="group" aria-label="英语题型" hidden></div>
    <div id="mathOptions" role="group" aria-label="每波数学题数">
      <button class="btn ui-button" aria-pressed="false">单题</button>
      <button class="btn ui-button" id="double" aria-pressed="true">双题</button>
    </div>
    <small>${GameDifficulty.starGuard.slowest / 1000} 秒起步，每连对 ${GameDifficulty.starGuard.speedUpEvery} 题加速，漏掉飞碟会放慢</small>
    <small>漏掉一艘扣一格血，连续 ${GameDifficulty.starGuard.repairEvery} 题一次答对回一格血</small>
  </div>
  <div id="play" hidden>
    <div class="readout">
      <button id="voice" class="btn ui-button">🔊 重听</button>
      <div id="cue" hidden lang="en"></div>
      <output id="mathInput" aria-label="当前输入" hidden></output>
      <strong id="feedback" role="status"></strong>
      <button id="erase" class="btn ui-button" aria-label="退格">⌫</button>
    </div>
    <div id="keys" class="keypad"></div>
  </div>
  <section id="report" aria-labelledby="reportTitle" hidden>
    <h3 id="reportTitle">本局错题报告</h3>
    <p id="reportSummary"></p>
    <table aria-label="错题明细">
      <thead><tr><th>题目</th><th>错误作答</th><th>正确答案</th><th>结果</th></tr></thead>
      <tbody id="reportRows"></tbody>
    </table>
    <small id="pairNote">* 双题同时出现时，无法确定目标的错误输入归到随后击落或落地的那一题。</small>
    <small>下局会穿插复习同科目的错题，优先练习漏答和反复出错的题。</small>
  </section>
</section>`;
