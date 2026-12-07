cells.placeValue = {
  styles: ['shared/lecture.css', 'cells/placeValue/style.css'],
  template: cellTemplates.placeValue,

  mount(shadowRoot, window) {
    const get = id => shadowRoot.getElementById('place-' + id);
    const { document } = window;
    const play = get('play');
    const step = get('step');
    const tensDigit = get('tens');
    const onesDigit = get('ones');
    const tensCaption = get('tens-caption');
    const onesCaption = get('ones-caption');
    const writtenNumber = get('written-number');
    const writtenTens = get('written-tens');
    const writtenOnes = get('written-ones');
    const examples = Array.from({ length: 20 }, (_, i) => i + 10);
    let number = 15;
    let groups = [];
    let playback;

    function makeGroup(count) {
      const group = document.createElement('div');
      group.className = 'place-group';

      const tray = document.createElement('div');
      tray.className = 'place-tray';
      const dotColor = count === 10 ? 'green' : 'blue';
      for (let i = 0; i < count; i++) {
        const dot = document.createElement('span');
        dot.className = 'ten-dot ' + dotColor;
        tray.appendChild(dot);
      }

      const missing = 10 - count;
      const emptySlots = Array.from({ length: missing }, () => {
        const slot = document.createElement('span');
        slot.className = 'place-empty';
        return slot;
      });
      tray.append(...emptySlots);

      const outline = document.createElement('span');
      outline.className = 'place-outline';
      outline.hidden = true;
      tray.appendChild(outline);

      const notes = document.createElement('div');
      notes.className = 'place-notes';
      if (missing) {
        const gap = document.createElement('div');
        gap.className = 'place-gap-note';
        gap.textContent = `还差 ${missing} 个才满 10`;
        notes.appendChild(gap);
      }

      const note = document.createElement('div');
      note.className = 'place-note';
      const amount = document.createElement('strong');
      amount.textContent = count === 10 ? 1 : count;
      note.append(count === 10 ? '10 个一 = ' : '剩下 ', amount, count === 10 ? ' 个十' : ' 个一');
      notes.appendChild(note);
      group.append(tray, notes);
      return { group, outline, amount, count, emptySlots };
    }

    function setPlaying(playing) {
      play.classList.toggle('disabled', playing);
      play.setAttribute('aria-disabled', String(playing));
    }

    function resetDemo() {
      playback?.abort();
      playback = null;
      for (const { group, outline } of groups) {
        outline.hidden = true;
        group.removeAttribute('data-checking');
        group.removeAttribute('data-counted');
      }
      tensDigit.textContent = onesDigit.textContent = '0';
      tensCaption.textContent = '0 个十';
      onesCaption.textContent = '0 个一';
      writtenTens.textContent = writtenOnes.textContent = '';
      writtenNumber.setAttribute('aria-label', '待填写');
      step.textContent = '';
      play.textContent = '开始演示';
      setPlaying(false);
    }

    function loadExample() {
      groups = Array.from({ length: Math.ceil(number / 10) }, (_, i) =>
        makeGroup(Math.min(10, number - i * 10)));
      get('groups').replaceChildren(...groups.map(({ group }) => group));
      get('total').textContent = `一共有 ${number} 个圆点。`;
      resetDemo();
    }

    async function writeNumber(signal) {
      const tens = tensDigit.textContent;
      const ones = onesDigit.textContent;

      step.textContent = `把十位的 ${tens} 写在左边。`;
      await flyTeachingNumber(tensDigit, writtenTens.parentElement, signal);
      if (signal.aborted) return;
      writtenTens.textContent = tens;

      step.textContent = `把个位的 ${ones} 写在右边。`;
      await flyTeachingNumber(onesDigit, writtenOnes.parentElement, signal);
      if (signal.aborted) return;
      writtenOnes.textContent = ones;

      writtenNumber.setAttribute('aria-label', tens + ones);
      step.textContent = `${tens} 个十和 ${ones} 个一，合起来写作 ${tens}${ones}。`;
      await emphasizeTeachingNumber(writtenNumber, signal);
    }

    play.onclick = async () => {
      if (playback) return;
      resetDemo();
      playback = new window.AbortController();
      const { signal } = playback;
      setPlaying(true);
      let tens = 0;
      let ones = 0;

      try {
        for (const { group, outline, amount, count, emptySlots } of groups) {
          outline.hidden = false;
          await revealTeachingOutlines([outline], signal);
          if (signal.aborted) return;

          const isTen = count === 10;
          if (!isTen) {
            group.dataset.checking = '';
            step.textContent = `还差 ${emptySlots.length} 个才满 10，凑不成 1 个十。`;
            await revealTeachingOutlines(emptySlots, signal);
            if (signal.aborted) return;
          }

          group.dataset.counted = '';
          const digit = isTen ? tensDigit : onesDigit;
          step.textContent = isTen
            ? '圈满 10 个圆点就是 1 个十，把这 1 个十记到十位。'
            : `剩下的 ${count} 个圆点还是 ${count} 个一，把它们记到个位。`;
          await flyTeachingNumber(amount, digit.parentElement, signal, `+${amount.textContent}`);
          if (signal.aborted) return;

          if (isTen) {
            tens++;
            tensDigit.textContent = tens;
            tensCaption.textContent = `${tens} 个十`;
            step.textContent = `现在有 ${tens} 个十，十位写 ${tens}。`;
          } else {
            ones = count;
            onesDigit.textContent = ones;
            onesCaption.textContent = `${ones} 个一`;
            step.textContent = `剩下 ${ones} 个一，个位写 ${ones}。`;
          }
          await emphasizeTeachingNumber(digit, signal);
          if (signal.aborted) return;
        }
        await writeNumber(signal);
        if (signal.aborted) return;
        play.textContent = '重新演示';
      } finally {
        if (!signal.aborted) {
          playback = null;
          setPlaying(false);
        }
      }
    };

    get('reset').onclick = () => {
      resetDemo();
      play.focus({ preventScroll: true });
    };
    get('new').onclick = () => {
      const choices = examples.filter(example => example !== number);
      number = choices[Math.floor(Math.random() * choices.length)];
      loadExample();
    };
    shadowRoot.host.addEventListener('study-cell-hide', () => {
      if (playback) resetDemo();
    });

    loadExample();
  }
};
