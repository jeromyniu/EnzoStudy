cellTemplates.soundMemory = `
<main class="card sound-game" aria-label="听声排队">
  <div id="settings" class="settings">
    <fieldset class="difficulty">
      <legend class="visually-hidden">选择难度</legend>
      <label class="difficulty-option easy">
        <input class="form-check-input" type="radio" name="sound-difficulty" value="easy" checked>
        <strong>容易</strong><small>可重听一次</small>
        <span class="difficulty-record" data-record="easy">最高 0 分</span>
      </label>
      <label class="difficulty-option medium">
        <input class="form-check-input" type="radio" name="sound-difficulty" value="medium">
        <strong>中等</strong><small>限时填全部</small>
        <span class="difficulty-record" data-record="medium">最高 0 分</span>
      </label>
      <label class="difficulty-option hard">
        <input class="form-check-input" type="radio" name="sound-difficulty" value="hard">
        <strong>困难</strong><small>限时随机填空</small>
        <span class="difficulty-record" data-record="hard">最高 0 分</span>
      </label>
    </fieldset>
    <p id="audio-error" role="alert" hidden></p>
  </div>
  <p id="scoreboard" class="scoreboard" role="status"></p>
  <p id="countdown" role="timer" hidden></p>
  <div id="slots" class="slots" role="group" aria-label="声音顺序" hidden></div>
  <div id="pads" class="sound-pad" role="group" aria-label="数字"></div>
  <div class="actions">
    <button class="btn sound-button" type="button" id="start">开始</button>
    <button class="btn sound-button" type="button" id="confirm" hidden>确认</button>
    <button class="btn sound-button" type="button" id="preview" hidden>听听我排的</button>
    <button class="btn sound-button" type="button" id="replay" hidden>重听题目</button>
  </div>
</main>`;
