cellTemplates.soundMemory = `
<main class="sound-game game-buttons" aria-label="听声拼火车">
  <audio id="trainTrack" loop muted preload="none" hidden></audio>
  <header>
    <svg class="badge" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="var(--highlight)"/>
      <g stroke="var(--section-text)" stroke-width="3" fill="var(--surface-card)" stroke-linecap="round">
        <path d="M18 33l-6 7m18-7 6 7m-20-3h16"/>
        <rect x="11" y="8" width="26" height="25" rx="6"/>
        <path d="M12 23h24M24 10v12"/>
        <path d="M17 28h1m12 0h1"/>
      </g>
    </svg>
    <h1>听声拼火车</h1>
    <span class="route" aria-hidden="true"><i></i><i></i><i></i></span>
    <button type="button" id="trainMusic" aria-label="背景音乐"></button>
    <span id="scoreboard" role="status"></span>
    <span id="station">始发站</span>
  </header>
  <div class="canopy" aria-hidden="true"></div>
  <div id="settings" class="settings">
    <fieldset class="difficulty">
      <legend class="visually-hidden">选择难度</legend>
      <label class="difficulty-option easy" data-line="01">
        <input class="form-check-input" type="radio" name="sound-difficulty" value="easy" checked>
        <strong>容易</strong><small>可重听一次</small>
        <span class="difficulty-record" data-record="easy">最高 0 分</span>
      </label>
      <label class="difficulty-option medium" data-line="02">
        <input class="form-check-input" type="radio" name="sound-difficulty" value="medium">
        <strong>中等</strong><small>限时全填</small>
        <span class="difficulty-record" data-record="medium">最高 0 分</span>
      </label>
      <label class="difficulty-option hard" data-line="03">
        <input class="form-check-input" type="radio" name="sound-difficulty" value="hard">
        <strong>困难</strong><small>限时随机填空</small>
        <span class="difficulty-record" data-record="hard">最高 0 分</span>
      </label>
    </fieldset>
    <label class="speed">报站速度
      <select id="speed"><option value="735">标准</option><option value="1000">慢速</option></select>
    </label>
  </div>
  <div id="scene">
    <svg class="valley" viewBox="0 0 800 200" preserveAspectRatio="none" aria-hidden="true">
      <g fill="var(--surface-card)">
        <path d="M28 41a13 13 0 0 1 14-15 21 21 0 0 1 40 2 12 12 0 0 1 14 13Z"/>
        <path d="M575 34a15 15 0 0 1 19-14 17 17 0 0 1 32 4 11 11 0 0 1 14 10Z"/>
        <path d="M298 55a11 11 0 0 1 11-11 17 17 0 0 1 31-4 17 17 0 0 1 21 15Z"/>
      </g>
      <circle cx="744" cy="43" r="24" fill="var(--highlight)"/>
      <path fill="var(--section-soft)" d="M0 112Q95 8 207 105T416 105T643 104T840 74V200H0Z"/>
      <path fill="var(--brand-soft)" d="M0 122Q96 64 220 122T483 117T765 100L800 102V200H0Z"/>
      <g fill="var(--brand-mark)">
        <path d="M0 152Q80 126 189 159Q294 182 401 152Q526 123 650 157Q736 179 800 136V200H0Z"/>
        <path d="M16 155l18-41h-9l13-35 16 35h-9l19 41ZM738 151l19-38h-9l18-42 17 42h-9l19 38Z"/>
      </g>
      <path fill="var(--brand-soft)" d="M0 176H800V200H0Z"/>
    </svg>
    <div id="train" aria-hidden="true">
      <svg class="engine" viewBox="0 0 130 110" aria-hidden="true">
        <g fill="var(--section-fill)">
          <rect x="8" y="42" width="93" height="44" rx="19"/>
          <rect x="55" y="9" width="67" height="79" rx="12"/>
          <path d="M21 25h18v23H21zM10 78h114v13H3z"/>
        </g>
        <g fill="var(--diagram-accent)">
          <rect x="15" y="19" width="30" height="11" rx="5"/>
          <rect x="48" y="1" width="81" height="15" rx="7"/>
          <rect x="4" y="47" width="13" height="30" rx="6"/>
        </g>
        <rect x="64" y="22" width="49" height="40" rx="10" fill="var(--surface-card)"/>
        <g fill="var(--text-strong)"><circle cx="77" cy="38" r="3"/><circle cx="99" cy="38" r="3"/></g>
        <path d="M82 46q6 10 13 0" stroke="var(--text-strong)" stroke-width="3" fill="none" stroke-linecap="round"/>
        <g stroke="var(--text-body)" stroke-width="7" fill="var(--highlight)">
          <circle cx="31" cy="92" r="12"/><circle cx="91" cy="87" r="18"/>
        </g>
      </svg>
    </div>
  </div>
  <button id="overview" type="button" hidden>
    <strong id="total"></strong>
    <span id="mini" aria-hidden="true"></span>
    <b>看全车 ⤢</b>
  </button>
  <div class="status-line">
  <div class="prompt">
    <span class="signal" aria-hidden="true"><i></i><i></i></span>
    <strong id="hint" role="status"></strong>
    <span id="countdown" role="timer"></span>
    <button class="btn ui-button" type="button" id="reveal" aria-label="结束本局，查看答案" hidden>看答案</button>
  </div>
    <div class="car-label"><b id="serial"></b><span id="position"></span></div>
  </div>
  <div id="workshop">
    <button type="button" class="window-nav" id="earlier" aria-label="查看前面的数字">❮</button>
    <div id="coach">
      <div id="slots" class="slots" role="group" aria-label="声音顺序"></div>
      <i></i><i></i>
    </div>
    <button type="button" class="window-nav" id="later" aria-label="查看后面的数字">❯</button>
  </div>
  <div id="fleet" hidden>
    <div id="map"></div>
    <div class="browse">
      <button type="button" class="btn ui-button" aria-label="上一节" id="prev">◀</button>
      <strong id="detail"></strong>
      <button type="button" class="btn ui-button" aria-label="下一节" id="next">▶</button>
    </div>
    <input type="range" id="seek" aria-label="选择车厢" min="1">
    <div id="history-digits"></div>
    <button type="button" class="btn ui-button" id="back">返回列车</button>
  </div>
  <div id="comparison" hidden></div>
  <div class="controls">
  <div id="ticket-desk">
  <div id="pads" class="sound-pad" role="group" aria-label="数字"></div>
  </div>
  <p id="audio-error" role="alert" hidden></p>
  <div class="actions">
    <button class="btn ui-button" type="button" id="replay" hidden>重听一次</button>
    <button class="btn ui-button" type="button" id="preview" hidden>听听我排的</button>
    <button class="btn ui-button" type="button" id="review" hidden>听正确顺序</button>
    <button class="btn ui-button ui-button--primary" type="button" id="start">出发</button>
    <button class="btn ui-button ui-button--primary" type="button" id="resume" hidden>继续行车</button>
  </div>
  </div>
</main>`;
