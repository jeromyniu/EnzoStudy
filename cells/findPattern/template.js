cellTemplates.findPattern = `
<section class="pattern-page exercise-buttons" aria-labelledby="pattern-heading">
  <div class="pattern-card">
    <header class="pattern-header">
      <h1 id="pattern-heading">找规律</h1>
      <div class="pattern-progress">
        <span data-pattern-step></span>
        <span data-pattern-part hidden></span>
        <span class="pattern-dots" aria-hidden="true" data-pattern-dots></span>
      </div>
    </header>
    <h2 id="pattern-title" tabindex="-1" data-pattern-title></h2>
    <p id="pattern-hint" class="pattern-hint" data-pattern-hint></p>
    <div class="pattern-board" role="group" aria-labelledby="pattern-title" aria-describedby="pattern-hint" data-pattern-board></div>
    <div class="pattern-tray" role="group" data-pattern-tray hidden></div>
    <p class="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-pattern-feedback></p>
    <footer class="pattern-actions">
      <button class="btn ui-button" type="button" data-pattern-nav="previous">上一关</button>
      <button class="btn ui-button" type="button" data-pattern-nav="retry">重做本关</button>
      <button class="btn ui-button ui-button--primary" type="button" data-pattern-nav="next">下一关</button>
    </footer>
  </div>
</section>
`;
