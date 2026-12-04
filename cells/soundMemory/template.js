cellTemplates.soundMemory = `
<main class="card sound-game">
  <h1>听声排队</h1>
  <p id="prompt" role="status">点乐器听一听，再开始。</p>
  <div id="slots" class="slots" role="group" aria-label="声音顺序" hidden></div>
  <div class="instruments" role="group" aria-label="乐器">
    <button class="btn sound-button" type="button" data-sound="0"><span aria-hidden="true">🥁</span>鼓</button>
    <button class="btn sound-button" type="button" data-sound="1"><span aria-hidden="true">🔔</span>铃铛</button>
    <button class="btn sound-button" type="button" data-sound="2"><span aria-hidden="true">🪈</span>笛子</button>
  </div>
  <div class="actions">
    <button class="btn sound-button" type="button" id="start">开始</button>
    <button class="btn sound-button" type="button" id="replay" hidden>重听题目</button>
    <button class="btn sound-button" type="button" id="preview" hidden>听听我排的</button>
    <button class="btn sound-button" type="button" id="confirm" hidden>确认</button>
  </div>
</main>`;
