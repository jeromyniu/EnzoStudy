cellTemplates.hundredMath = lectureTemplate('100 以内加减法', {
  content: `
    <div class="hundred-tabs" role="group" aria-label="讲解内容">
      ${hundredLessons.map((title, i) => `<button type="button" class="btn ui-button" data-level="${i}">${title}</button>`).join('')}
    </div>
    <div class="hundred-tabs examples" role="group" aria-label="对照例题"></div>
    <p class="ten-total" id="hundred-total" aria-live="polite"></p>
    <div class="lecture-diagram hundred-board"></div>`,
  actions: `
    <button type="button" class="btn ui-button ui-button--primary" id="hundred-go"></button>
    <button type="button" class="btn ui-button" id="hundred-reset">重置</button>
    <button type="button" class="btn ui-button" id="hundred-next">下一题 →</button>
    <button type="button" class="btn ui-button" id="hundred-shuffle">换一组</button>`
});
