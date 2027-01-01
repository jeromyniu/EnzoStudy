cellTemplates.starGuard = `
<section class="guard game-buttons" aria-label="星球保卫战">
  <div id="saveNote" role="status" hidden></div>
  <header id="menuBar">
    <b>星球保卫战</b>
    <svg class="mission-badge" aria-hidden="true" viewBox="0 0 600 202">
    <defs>
    <linearGradient id="rim" x2="0" y2="1"><stop stop-color="var(--space-light)"/><stop offset=".43" stop-color="var(--space-ice)"/><stop offset=".46" stop-color="var(--space-metal)"/><stop offset="1" stop-color="var(--space-ice)"/></linearGradient>
    <linearGradient id="iceT" x2="0" y2="1"><stop stop-color="var(--space-light)"/><stop offset=".48" stop-color="var(--space-ice)"/><stop offset=".5" stop-color="var(--space-ice)"/><stop offset="1" stop-color="var(--space-ice)"/></linearGradient>
    <linearGradient id="sunT" x2="0" y2="1"><stop stop-color="var(--space-light)"/><stop offset=".48" stop-color="var(--space-energy)"/><stop offset=".5" stop-color="var(--space-energy)"/><stop offset="1" stop-color="var(--space-flame)"/></linearGradient>
    <path id="wing" d="M121 76L22 61 45 86 120 98Z M116 104L53 94 73 114 120 123Z M124 130L83 123 99 139 134 144Z"/>
    <path id="spark" d="M0 -14Q2 -2 11 0Q2 2 0 14Q-2 2 -11 0Q-2 -2 0 -14"/>
    <path id="seal" d="M92 91L120 59Q300 34 480 59L508 91 482 145 300 169 118 145Z"/>
    </defs>
    <g fill="url(#rim)" stroke="var(--space-night)" stroke-linejoin="round" stroke-width="3"><use href="#wing"/><use href="#wing" transform="translate(600 0) scale(-1 1)"/></g>
    <circle cx="300" cy="62" r="48" fill="var(--space-metal)" stroke="var(--space-ice)" stroke-width="3"/>
    <path d="M260 51Q272 22 300 21L312 24 300 31 291 32 287 40 274 41 270 50ZM314 26L327 31 337 43 319 40 311 35Z" fill="var(--space-ice)"/>
    <ellipse cx="300" cy="54" rx="82" ry="12" transform="rotate(-16 300 54)" stroke="var(--space-energy)" stroke-width="5" fill="none"/>
    <use href="#spark" x="379" y="31" fill="var(--space-light)"/>
    <use href="#seal" fill="var(--space-night)" stroke="var(--space-night)" stroke-width="12" stroke-linejoin="round"/>
    <use href="#seal" fill="var(--space-orbit)" stroke="url(#rim)" stroke-width="6" stroke-linejoin="round"/>
    <path d="M110 92L127 69Q300 46 473 69L490 92" stroke="var(--space-ice)" fill="none" stroke-width="2"/>
    <g fill="var(--space-energy)"><use href="#spark" x="119" y="104"/><use href="#spark" x="481" y="104"/><use href="#spark" x="300" y="153"/></g>
    <path stroke="var(--space-ice)" stroke-width="4" stroke-linecap="round" d="M234 146l43 6M366 146l-43 6"/>
    <g font-size="61" font-weight="1000" font-family="PingFang SC,sans-serif" letter-spacing="4" text-anchor="middle" transform="translate(302 0) skewX(-5)" stroke-linejoin="round" paint-order="stroke">
    <text x="9" y="131" stroke="var(--space-night)" stroke-width="10">星球保卫战</text>
    <text x="9" y="130" stroke="var(--space-orbit)" stroke-width="2" fill="var(--space-orbit)">星球<tspan fill="var(--space-flame)" stroke="var(--space-flame)">保卫战</tspan></text>
    <text x="9" y="125" fill="url(#iceT)" stroke="var(--space-light)" stroke-width="1.5">星球<tspan fill="url(#sunT)" stroke="var(--space-light)">保卫战</tspan></text>
    </g>
    </svg>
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
    <div id="missionNote" hidden></div>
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
