cellTemplates.placeValue = `
<section class="practice make-ten" aria-labelledby="place-title">
  <h2 id="place-title">认识十位和个位</h2>
  <p id="place-step" role="status"></p>
  <div class="place-diagram">
    <div>
      <p class="place-label" id="place-frame-label"></p>
      <div class="place-frames" id="place-frame" aria-hidden="true"></div>
    </div>
    <div>
      <p class="place-label" id="place-outside-label"></p>
      <div class="ten-tray" id="place-outside" aria-hidden="true"></div>
    </div>
  </div>
  <div class="place-digits" id="place-digits" hidden>
    <div><span>十位</span><strong id="place-tens-digit"></strong><span id="place-tens-caption"></span></div>
    <div><span>个位</span><strong id="place-ones-digit"></strong><span id="place-ones-caption"></span></div>
  </div>
  <div class="actions">
    <button class="ui-button ui-button--primary" id="place-move" type="button">把 10 个装进框</button>
    <button class="ui-button" id="place-reset" type="button">重置</button>
    <button class="ui-button" id="place-new" type="button">换一题</button>
  </div>
</section>
`;
