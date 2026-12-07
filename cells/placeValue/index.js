cells.placeValue = {
  styles: ['shared/lecture.css', 'cells/placeValue/style.css'],
  template: cellTemplates.placeValue,

  mount(shadowRoot, window) {
    const get = id => shadowRoot.getElementById('place-' + id);
    const { document } = window;
    const play = get('play');
    const add = get('add');
    const diagram = get('groups');
    const total = get('total');
    const step = get('step');
    const tensDigit = get('tens');
    const onesDigit = get('ones');
    const tensCaption = get('tens-caption');
    const onesCaption = get('ones-caption');
    const result = get('result');
    const writtenNumber = get('written-number');
    const writtenTens = get('written-tens');
    const writtenOnes = get('written-ones');
    const maxNumber = 99;
    const examples = Array.from({ length: 29 }, (_, i) => i + 1);
    let example = 15;
    let number = example;
    let groups = [];
    let playback;

    function makeGroup(count) {
      const group = document.createElement('div');
      group.className = 'place-group';

      const tray = document.createElement('div');
      tray.className = 'place-tray';
      const slots = Array.from({ length: 10 }, () => document.createElement('span'));
      tray.append(...slots);

      const outline = document.createElement('span');
      outline.className = 'place-outline';
      outline.hidden = true;
      tray.appendChild(outline);

      const notes = document.createElement('div');
      notes.className = 'place-notes';
      const gap = document.createElement('div');
      gap.className = 'place-gap-note';

      const note = document.createElement('div');
      note.className = 'place-note';
      const amount = document.createElement('strong');
      notes.append(gap, note);
      group.append(tray, notes);
      const entry = { group, outline, slots, gap, note, amount, count };
      updateGroup(entry, count);
      return entry;
    }

    function updateGroup(entry, count, color = count === 10 ? 'green' : 'blue') {
      const { slots, gap, note, amount } = entry;
      entry.count = count;
      const isTen = count === 10;
      const empty = count === 0;
      slots.forEach((slot, index) => {
        slot.className = index < count ? 'ten-dot ' + color : empty ? 'place-blank' : 'place-empty';
      });
      gap.hidden = isTen || empty;
      gap.textContent = gap.hidden ? '' : `还差 ${10 - count} 个才满 10`;
      amount.textContent = isTen ? 1 : count;
      note.replaceChildren(isTen ? '10 个一 = ' : '剩下 ', amount, isTen ? ' 个十' : empty ? ' 个圆点' : ' 个一');
    }

    function updateTotal() {
      total.textContent = `一共有 ${number} 个圆点。`;
      result.toggleAttribute('data-single-digit', number < 10);
    }

    function showCountedGroup({ group, outline, count }) {
      outline.hidden = false;
      group.toggleAttribute('data-checking', count > 0 && count < 10);
      group.dataset.counted = '';
    }

    function showTens(tens) {
      tensDigit.textContent = tens;
      tensCaption.textContent = `${tens} 个十`;
    }

    function showCurrentDigits() {
      const tens = Math.floor(number / 10);
      const ones = number % 10;
      showTens(tens);
      onesDigit.textContent = ones;
      onesCaption.textContent = `${ones} 个一`;
      writtenTens.textContent = tens || '';
      writtenOnes.textContent = ones;
      writtenNumber.setAttribute('aria-label', String(number));
    }

    function setPlaying(playing) {
      play.classList.toggle('disabled', playing);
      play.setAttribute('aria-disabled', String(playing));
      add.disabled = playing || number >= maxNumber;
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
      updateTotal();
      setPlaying(false);
    }

    function loadExample() {
      number = example;
      // At nine ones, reserve the next frame so showing it on a carry doesn't shift the layout.
      const groupCount = Math.floor(number / 10) + 1 + Number(number % 10 === 9);
      groups = Array.from({ length: groupCount }, (_, i) =>
        makeGroup(Math.max(0, Math.min(10, number - i * 10))));
      diagram.replaceChildren(...groups.map(({ group }) => group));
      resetDemo();
    }

    async function explainZeroOnes({ group, outline, amount }, signal) {
      step.textContent = '右边的框一个圆点也没有，个位写 0。';
      outline.hidden = false;
      await revealTeachingOutlines([outline], signal);
      if (signal.aborted) return;
      group.dataset.counted = '';
      await flyTeachingNumber(amount, onesDigit.parentElement, signal);
    }

    async function writeNumber(signal) {
      const tens = tensDigit.textContent;
      const ones = onesDigit.textContent;

      if (number >= 10) {
        step.textContent = `把十位的 ${tens} 写在左边。`;
        await flyTeachingNumber(tensDigit, writtenTens.parentElement, signal);
        if (signal.aborted) return;
        writtenTens.textContent = tens;
      }

      step.textContent = `把个位的 ${ones} 写在右边。`;
      await flyTeachingNumber(onesDigit, writtenOnes.parentElement, signal);
      if (signal.aborted) return;
      writtenOnes.textContent = ones;

      writtenNumber.setAttribute('aria-label', String(number));
      step.textContent = `${tens} 个十和 ${ones} 个一，合起来写作 ${number}。`;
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
        for (const { group, outline, amount, count, slots } of groups) {
          if (count === 0) break;
          outline.hidden = false;
          await revealTeachingOutlines([outline], signal);
          if (signal.aborted) return;

          const isTen = count === 10;
          if (!isTen) {
            const emptySlots = slots.slice(count);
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
            showTens(tens);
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
        if (ones === 0) {
          await explainZeroOnes(groups.at(-1), signal);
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

    async function addOne(signal) {
      const entry = groups[Math.floor(number / 10)];

      const count = entry.count + 1;
      const newDot = entry.slots[count - 1];
      updateGroup(entry, count, 'blue');
      showCountedGroup(entry);
      number++;
      if (count === 9 && number < maxNumber) {
        const nextGroup = makeGroup(0);
        groups.push(nextGroup);
        diagram.appendChild(nextGroup.group);
      }
      updateTotal();

      const carries = count === 10;
      if (carries) {
        step.textContent = '个位凑满 10 个一，合成 1 个十。';
        await emphasizeTeachingNumber(newDot, signal);
        if (signal.aborted) return;
        updateGroup(entry, count);
        await flyTeachingNumber(entry.amount, tensDigit.parentElement, signal, '+1');
        if (signal.aborted) return;
        const tens = Math.floor(number / 10);
        showTens(tens);
        writtenTens.textContent = tens;
        onesDigit.textContent = writtenOnes.textContent = '';
        onesCaption.textContent = '待填写';
        writtenNumber.setAttribute('aria-label', '个位待填写');
        await explainZeroOnes(groups.at(-1), signal);
        if (signal.aborted) return;
      }

      showCurrentDigits();
      step.textContent = carries
        ? `十位加 1，个位回到 0，现在写作 ${number}。`
        : `个位加 1，现在写作 ${number}。`;
      const highlighted = carries
        ? [tensDigit, onesDigit, writtenTens, writtenOnes]
        : [newDot, onesDigit, writtenOnes];
      await Promise.all(highlighted.map(digit => emphasizeTeachingNumber(digit, signal)));
    }

    add.onclick = async () => {
      if (playback || number >= maxNumber) return;

      const hadFocus = shadowRoot.activeElement === add;
      playback = new window.AbortController();
      const { signal } = playback;
      setPlaying(true);

      try {
        groups.filter(({ count }) => count > 0 || number % 10 === 0).forEach(showCountedGroup);
        showCurrentDigits();
        await addOne(signal);
        if (!signal.aborted) play.textContent = '重新演示';
      } finally {
        if (!signal.aborted) {
          playback = null;
          setPlaying(false);
          if (hadFocus && !add.disabled && document.activeElement === document.body) {
            add.focus({ preventScroll: true });
          }
        }
      }
    };

    get('reset').onclick = () => {
      loadExample();
      play.focus({ preventScroll: true });
    };
    get('new').onclick = () => {
      const choices = examples.filter(choice => choice !== example && choice !== number);
      example = choices[Math.floor(Math.random() * choices.length)];
      loadExample();
    };
    shadowRoot.host.addEventListener('study-cell-hide', () => {
      if (playback) {
        // A carry can be interrupted before its blue dots have changed color.
        groups.forEach(entry => updateGroup(entry, entry.count));
        resetDemo();
      }
    });

    loadExample();
  }
};
