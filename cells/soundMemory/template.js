cellTemplates.soundMemory = `
<main class="card sound-game" aria-label="听声排队">
  <div id="settings" class="settings">
    <label><input class="form-check-input" type="checkbox" id="timed"> 开启倒计时（每题 10 秒）</label>
    <p id="audio-error" role="alert" hidden></p>
  </div>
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
