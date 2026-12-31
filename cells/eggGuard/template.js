// 恐龙蛋保卫战页面骨架：战场、HUD、答题台、准备、暂停、结算与练习记录。
cellTemplates.eggGuard = `
<section class="egg-page game-buttons" aria-label="恐龙蛋保卫战">
  <svg class="egg-sprite" aria-hidden="true" focusable="false">
    <defs>
      <symbol id="eggIcoVoice" viewBox="0 0 48 48">
        <path d="M6 18h8l10-8v28L14 30H6z" fill="currentColor"/>
        <path d="M30 16c4.6 4.2 4.6 11.8 0 16M36 11c8.2 7.2 8.2 18.8 0 26" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/>
      </symbol>
      <symbol id="eggIcoBulb" viewBox="0 0 48 48">
        <path d="M24 6c-8.6 0-15 6.4-15 14.4 0 5.2 2.8 9.2 6.2 12.2V37h17.6v-4.4c3.4-3 6.2-7 6.2-12.2C39 12.4 32.6 6 24 6Z" fill="currentColor" stroke="var(--egg-ui-bulb-line-1)" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M18.4 41.6h11.2M20 45h8" fill="none" stroke="var(--egg-ui-bulb-line-1)" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M20 17c1.2-2.2 3.6-3.4 6.2-3.2" fill="none" stroke="var(--egg-art-light)" stroke-width="2.8" stroke-linecap="round" opacity=".8"/>
      </symbol>
      <symbol id="eggIcoStar" viewBox="0 0 24 24">
        <path d="M12 2.4 15 8.4l6.6.9-4.8 4.6 1.2 6.5L12 17.3 6 20.4l1.2-6.5L2.4 9.3 9 8.4Z" fill="currentColor" stroke="var(--egg-ui-star-line-1)" stroke-width="1.4" stroke-linejoin="round"/>
      </symbol>
      <symbol id="eggIcoPause" viewBox="0 0 24 24">
        <rect x="5" y="4" width="5" height="16" rx="2.2" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="2.2" fill="currentColor"/>
      </symbol>
      <symbol id="eggIcoPaw" viewBox="0 0 48 48">
        <ellipse cx="24" cy="31" rx="12" ry="9.6" fill="currentColor"/>
        <ellipse cx="10" cy="22" rx="5.4" ry="7" transform="rotate(-24 10 22)" fill="currentColor"/><ellipse cx="19" cy="13.6" rx="5.2" ry="7.2" transform="rotate(-8 19 13.6)" fill="currentColor"/>
        <ellipse cx="30" cy="13.6" rx="5.2" ry="7.2" transform="rotate(8 30 13.6)" fill="currentColor"/><ellipse cx="38.6" cy="22" rx="5.4" ry="7" transform="rotate(24 38.6 22)" fill="currentColor"/>
      </symbol>
      <symbol id="eggIcoMath" viewBox="0 0 48 48">
        <rect x="9" y="5" width="30" height="38" rx="7" fill="currentColor" opacity=".22"/><rect x="9" y="5" width="30" height="38" rx="7" fill="none" stroke="currentColor" stroke-width="3"/>
        <rect x="14" y="10" width="20" height="8" rx="2.4" fill="currentColor" opacity=".55"/>
        <circle cx="17" cy="26" r="2.6" fill="currentColor"/><circle cx="24" cy="26" r="2.6" fill="currentColor"/><circle cx="31" cy="26" r="2.6" fill="currentColor"/>
        <circle cx="17" cy="35" r="2.6" fill="currentColor"/><circle cx="24" cy="35" r="2.6" fill="currentColor"/><circle cx="31" cy="35" r="2.6" fill="currentColor"/>
      </symbol>
      <symbol id="eggIcoAbc" viewBox="0 0 48 48">
        <path d="M9 38 20 9h6l11 29h-6.6l-2.4-7H17.8l-2.4 7Zm10.8-13h7.4L23.5 14.5Z" fill="currentColor"/>
        <path d="M33 28.5c1.4-2.2 4-3.2 6.4-3.2 4 0 6 2.2 6 5.8V38h-5v-2.2c-1 1.6-2.6 2.6-4.8 2.6-3 0-5.2-1.8-5.2-4.6 0-3 2.4-4.8 6.6-4.8H40c0-1.4-.8-2.2-2.2-2.2-1.2 0-2.2.6-3 1.6Zm2 5c0 1 .8 1.6 1.8 1.6 1.6 0 3-1 3-2.4v-.4h-2.6c-1.4 0-2.2.4-2.2 1.2Z" fill="currentColor" opacity=".72"/>
      </symbol>
      <symbol id="eggIcoBook" viewBox="0 0 48 48">
        <path d="M6 10c6.4-1.4 12.4-.2 18 3.6 5.6-3.8 11.6-5 18-3.6v26c-6.4-1.4-12.4-.2-18 3.6-5.6-3.8-11.6-5-18-3.6Z" fill="currentColor" opacity=".24" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
        <path d="M24 14v25M11 17c3.4-.4 6.4.2 9 1.8M11 23c3.4-.4 6.4.2 9 1.8M11 29c3.4-.4 6.4.2 9 1.8M28 18.8c2.6-1.6 5.6-2.2 9-1.8M28 24.8c2.6-1.6 5.6-2.2 9-1.8M28 30.8c2.6-1.6 5.6-2.2 9-1.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
      </symbol>
      <symbol id="eggIcoSpark" viewBox="0 0 48 48">
        <path d="M24 4c2.4 10.4 8.2 15.8 19 20-10.8 4.2-16.6 9.6-19 20-2.4-10.4-8.2-15.8-19-20 10.8-4.2 16.6-9.6 19-20Z" fill="currentColor"/>
        <circle cx="38" cy="9" r="3.4" fill="currentColor" opacity=".7"/><circle cx="9" cy="38" r="2.6" fill="currentColor" opacity=".65"/>
      </symbol>
      <symbol id="eggIcoDel" viewBox="0 0 48 48">
        <path d="M18 10h22a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H18L6 24Z" fill="currentColor" opacity=".2"/>
        <path d="M18 10h22a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H18L6 24Z" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="m19 18 12 12M31 18 19 30" fill="none" stroke="currentColor" stroke-width="3.8" stroke-linecap="round"/>
      </symbol>
      <symbol id="eggIcoCheck" viewBox="0 0 48 48">
        <path d="M9 25.5 19.5 36 40 12" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      </symbol>
      <symbol id="eggIcoSnow" viewBox="0 0 24 24">
        <g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8"/>
          <path d="M9.4 4.8 12 7l2.6-2.2M9.4 19.2 12 17l2.6 2.2M4.6 10.8l3.1-.8-1.4-2.8M19.4 13.2l-3.1.8 1.4 2.8M4.6 13.2l3.1.8-1.4 2.8M19.4 10.8l-3.1-.8 1.4-2.8"/>
        </g>
      </symbol>
    </defs>
  </svg>
  <div class="egg-stage" id="stage">
    <svg class="egg-scene" id="scene" viewBox="0 0 1000 410" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg>
    <svg class="egg-actors" id="actors" viewBox="0 0 1000 410" preserveAspectRatio="none" aria-hidden="true"></svg>
    <header class="egg-hud">
      <div class="egg-sign" aria-hidden="true"><i class="egg-sign__nail egg-sign__nail--l"></i><b>恐龙蛋保卫战</b><i class="egg-sign__nail egg-sign__nail--r"></i></div>
      <div class="egg-combo" id="combo" hidden><svg class="egg-combo__ico" viewBox="0 0 24 24" aria-hidden="true"><use href="#eggIcoSnow"/></svg><b id="comboText">2 连击</b><svg class="egg-combo__ico" viewBox="0 0 24 24" aria-hidden="true"><use href="#eggIcoSnow"/></svg></div>
      <div class="egg-timer" id="timer" role="timer" aria-label="剩余时间">03:00</div>
      <button class="egg-pause" id="pause" type="button" aria-label="暂停" disabled><i></i><i></i></button>
    </header>
    <div class="egg-hp" id="enemyHp" role="meter" aria-label="窃蛋龙体力" aria-valuemin="0" aria-valuemax="${GameDifficulty.eggGuard.hpMax}" aria-valuenow="${GameDifficulty.eggGuard.hpMax}" hidden>
      ${'<i></i>'.repeat(GameDifficulty.eggGuard.hpMax)}
    </div>
    <div class="egg-charge" id="charge" role="meter" aria-label="护盾能量" aria-valuemin="0" aria-valuemax="${GameDifficulty.eggGuard.chargeMax}" aria-valuenow="0" hidden>
      ${'<i></i>'.repeat(GameDifficulty.eggGuard.chargeMax)}
    </div>
    <svg class="egg-shieldmark" id="shieldMark" viewBox="0 0 44 48" aria-hidden="true" hidden>
      <path d="M22 3 40 10V24Q40 38 22 45 4 38 4 24V10Z" fill="var(--egg-shield-rim)" stroke="var(--egg-shield-rim-edge)" stroke-width="3"/>
      <path d="M22 9 34 14V24Q34 33 22 38 10 33 10 24V14Z" fill="var(--egg-shield-face)"/>
      <path d="M22 14 28 26H16Z" fill="var(--egg-shield-gem)" opacity=".85"/>
    </svg>
    <div class="egg-danger" id="danger" role="timer" aria-label="抢蛋倒计时" hidden>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle class="egg-danger__track" cx="50" cy="50" r="42"/>
        <circle class="egg-danger__ring" id="dangerRing" cx="50" cy="50" r="42"/>
      </svg>
      <b id="dangerNum">8</b><span id="dangerHint">答对抢回来！</span>
      <svg class="egg-danger__paw" viewBox="0 0 48 48" aria-hidden="true"><use href="#eggIcoPaw"/></svg>
    </div>
    <div class="egg-damage" id="damage" aria-hidden="true"></div>
    <div class="egg-toast" id="toast" aria-hidden="true"></div>
    <span class="visually-hidden" id="status" role="status" aria-live="polite"></span>
  </div>

  <div class="egg-dock" id="dock" hidden>
    <div class="egg-ask">
      <div class="egg-ask__row">
        <button class="egg-round egg-voice" id="voice" type="button" aria-label="听题"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#eggIcoVoice"/></svg></button>
        <div class="egg-prompt" id="prompt" aria-live="off"></div>
        <div class="egg-badges">
          <span class="egg-star" id="starBadge" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#eggIcoStar"/></svg>挑战</span>
          <button class="egg-round egg-bulb" id="hintBtn" type="button" aria-label="求助"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#eggIcoBulb"/></svg></button>
        </div>
      </div>
      <div class="egg-hintbar" id="hintBar">
        <span class="egg-hintbar__pic" id="hintPic" aria-hidden="true" hidden></span>
        <span class="egg-hintbar__text" id="hintText" role="status" aria-live="polite"></span>
      </div>
    </div>
    <div class="egg-keys" id="keys" aria-label="答题区"></div>
  </div>

  <div class="egg-ready" id="ready">
    <div class="egg-card--ready" role="dialog" aria-modal="true" aria-labelledby="readyTitle">
      <h2 id="readyTitle">恐龙蛋保卫战</h2>
      <div class="egg-modes" id="modes" role="group" aria-label="选择练习内容">
        <button class="egg-mode" type="button" data-mode="math" aria-pressed="true"><span aria-hidden="true"><svg viewBox="0 0 48 48"><use href="#eggIcoMath"/></svg></span><b>口算</b></button>
        <button class="egg-mode" type="button" data-mode="english" aria-pressed="false"><span aria-hidden="true"><svg viewBox="0 0 48 48"><use href="#eggIcoAbc"/></svg></span><b>英语</b></button>
        <button class="egg-mode" type="button" data-mode="chinese" aria-pressed="false"><span aria-hidden="true"><svg viewBox="0 0 48 48"><use href="#eggIcoBook"/></svg></span><b>语文</b></button>
        <button class="egg-mode" type="button" data-mode="mixed" aria-pressed="false"><span aria-hidden="true"><svg viewBox="0 0 48 48"><use href="#eggIcoSpark"/></svg></span><b>混合</b></button>
      </div>
      <div class="egg-suboptions" id="englishOptions" role="group" aria-label="英语题型" hidden>
        <button class="egg-chip" type="button" data-focus="all" aria-pressed="true">综合</button>
        <button class="egg-chip" type="button" data-focus="meaning" aria-pressed="false">词义</button>
        <button class="egg-chip" type="button" data-focus="spelling" aria-pressed="false">拼写</button>
        <button class="egg-chip" type="button" data-focus="qa" aria-pressed="false">问答</button>
      </div>
      <div class="egg-suboptions" id="chineseOptions" hidden>
        <label for="topic">语文主题</label>
        <select id="topic" class="egg-select"></select>
      </div>
      <p class="egg-legend" aria-label="页面图例">
        <span><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#eggIcoVoice"/></svg>喇叭听题</span>
        <span><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#eggIcoBulb"/></svg>灯泡求助</span>
        <span><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#eggIcoStar"/></svg>星标挑战</span>
        <span><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#eggIcoPause"/></svg>暂停休息</span>
      </p>
      <button class="egg-start" id="startBtn" type="button">开始守护　▸</button>
      <p class="egg-note" id="saveNote" hidden>本次进度仅在本页保留</p>
    </div>
  </div>

  <div class="egg-overlay" id="paused" hidden>
    <div class="egg-card egg-card--pause" role="dialog" aria-modal="true" aria-labelledby="pauseTitle">
      <h2 id="pauseTitle">守护暂停</h2>
      <div class="egg-actions">
        <button class="egg-btn" id="musicToggle" type="button">音乐</button>
        <button class="egg-btn" id="effectsToggle" type="button">音效</button>
      </div>
      <div class="egg-actions">
        <button class="egg-start" id="resumeBtn" type="button">继续</button>
        <button class="egg-btn" id="abortBtn" type="button">结束练习</button>
      </div>
    </div>
  </div>

  <div class="egg-overlay" id="result" hidden>
    <div class="egg-card egg-card--result" role="dialog" aria-modal="true" aria-labelledby="resultTitle">
      <div class="egg-result-art" id="resultArt" aria-hidden="true"></div>
      <h2 id="resultTitle">蛋守住啦！</h2>
      <dl class="egg-stats">
        <div><dt>守护时长</dt><dd id="statTime">03:00</dd></div>
        <div><dt>独立完成</dt><dd id="statDone">0</dd></div>
        <div><dt>击退波数</dt><dd id="statWave">0</dd></div>
        <div><dt>星标成功</dt><dd id="statStar">0</dd></div>
      </dl>
      <div class="egg-actions">
        <button class="egg-start" id="againBtn" type="button">再来一局</button>
        <button class="egg-btn" id="changeBtn" type="button">换练习</button>
        <button class="egg-btn" id="recordBtn" type="button">看练习记录</button>
      </div>
    </div>
  </div>

  <div class="egg-overlay" id="record" hidden>
    <div class="egg-card egg-card--record" role="dialog" aria-modal="true" aria-labelledby="recordTitle">
      <h2 id="recordTitle">本局练习记录</h2>
      <div class="egg-record-box">
        <table aria-label="本局按能力和用途统计">
          <thead><tr><th>练习内容</th><th>常规独立</th><th>巩固独立</th><th>拔高独立</th></tr></thead>
          <tbody id="recordRows"></tbody>
        </table>
      </div>
      <p class="egg-note">独立答对数 / 已判定数　·　下次继续练习</p>
      <div class="egg-actions"><button class="egg-btn" id="recordBack" type="button">返回</button></div>
    </div>
  </div>
</section>`;
