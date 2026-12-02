function lectureDots(size, green, blue = 0, frame = false, mark = 0) {
  const cells = Array.from({length:size}, (_, i) => {
    const highlight = i >= size - mark ? ' lesson-mark' : '';
    const dot = i < green ? '<span class="ten-dot"></span>' :
      i < green + blue ? '<span class="ten-dot blue"></span>' : '';
    return '<span class="ten-cell' + highlight + '">' + dot + '</span>';
  });
  return '<div class="' + (frame ? 'ten-frame' : 'lesson-row') + '" aria-hidden="true">' + cells.join('') + '</div>';
}

function lectureLabel(text, visual) {
  return '<div><p class="lesson-label">' + text + '</p>' + visual + '</div>';
}

function lectureBlocks(count, mark = 0) {
  return '<div class="lesson-row" aria-hidden="true">' + '<span class="lesson-block"></span>'.repeat(count - mark) + '<span class="lesson-block lesson-mark"></span>'.repeat(mark) + '</div>';
}

function registerSlides(id, {title, slides: initialSlides = [], questions}) {
  cells[id] = {
    styles: ['shared/lecture.css', 'shared/slides.css'],
    template: `<section class="practice make-ten">
      <h2>${title}</h2>
      <p id="lesson-step" role="status"></p>
      <div class="lesson-visual" id="lesson-visual"></div>
      <p class="ten-total" id="lesson-math"></p>
      <div class="actions">
        <button type="button" class="primary" id="lesson-next"></button>
        <button type="button" id="lesson-replay" hidden>从头再看</button>
        ${questions ? '<button type="button" id="lesson-new">换一题</button>' : ''}
      </div>
    </section>`,
    mount(shadowRoot, window) {
      let slides = initialSlides;
      const get = id => shadowRoot.getElementById('lesson-' + id);
      const next = get('next');
      const replay = get('replay');
      let index = 0;
      function render(animate) {
        const [step, diagram, equation, action] = slides[index];
        get('step').textContent = step;
        const visual = get('visual');
        visual.innerHTML = diagram;
        get('math').textContent = equation;
        next.textContent = action || '';
        next.hidden = !action;
        replay.hidden = !!action;
        if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          visual.animate([{opacity:.35, transform:'translateY(5px)'},{opacity:1, transform:'translateY(0)'}],
            {duration:650, easing:'ease-out'});
        }
      }
      next.onclick = () => {
        if (index + 1 >= slides.length) return;
        index++;
        render(true);
        if (next.hidden) replay.focus();
      };
      replay.onclick = () => { index = 0; render(false); next.focus(); };
      const newButton = get('new');
      if (newButton) {
        let remaining = [];
        newButton.onclick = () => {
          if (!remaining.length) {
            remaining = questions.slice();
          }
          const choices = remaining.filter(question => question !== slides);
          const chosen = choices[Math.floor(Math.random() * choices.length)];
          remaining.splice(remaining.indexOf(chosen), 1);
          slides = chosen;
          index = 0;
          render(false);
        };
        newButton.click();
      } else {
        render(false);
      }
    }
  };
}
