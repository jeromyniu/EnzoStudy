cells.placeValue = {
  styles: ['shared/lecture.css', 'cells/placeValue/style.css'],
  template: cellTemplates.placeValue,

  mount(shadowRoot, window) {
    const get = id => shadowRoot.getElementById('place-' + id);
    const { document } = window;
    const play = get('play');
    const add = get('add');
    const diagram = get('groups');
    const hundredDiagram = get('hundred-groups');
    const hundredKey = get('hundred-key');
    const digits = get('digits');
    const total = get('total');
    const step = get('step');
    const writtenNumber = get('written-number');
    const places = PLACE_VALUE_COLUMNS.map(place => ({
      ...place,
      digit: get(place.id),
      caption: get(place.id + '-caption'),
      written: get('written-' + place.id)
    }));
    const [hundreds, tens, ones] = places;
    const maxNumber = 999;
    const examples = [...Array.from({ length: 29 }, (_, i) => i + 1),
      98, 99, 100, 101, 109, 110, 125, 199, 205, 250, 305, 998, 999];
    let example = 15;
    let number = example;
    let groups = [];
    let hundredGroups = [];
    let playback;

    function makeGroup(count, isHundred = false) {
      const group = document.createElement('div');
      group.className = 'place-group';

      const tray = document.createElement('div');
      tray.className = isHundred ? 'place-tray place-hundred-tray' : 'place-tray';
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
      if (isHundred) {
        for (const slot of slots) slot.className = 'place-ten-mark';
        gap.hidden = true;
        amount.textContent = '1';
        note.replaceChildren('10 个十 = ', amount, ' 个百');
      } else {
        updateGroup(entry, count);
      }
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

    function drawGroups() {
      const remainder = number % 100;
      // Reserve the next empty ten-frame at nine ones so a carry can use it.
      const reserve = remainder % 10 === 9 && number < maxNumber;
      groups = Array.from({ length: Math.floor(remainder / 10) + 1 + Number(reserve) }, (_, index) =>
        makeGroup(Math.max(0, Math.min(10, remainder - index * 10))));
      hundredGroups = Array.from({ length: Math.floor(number / 100) }, () => makeGroup(10, true));
      diagram.replaceChildren(...groups.map(({ group }) => group));
      hundredDiagram.replaceChildren(...hundredGroups.map(({ group }) => group));
      hundredKey.hidden = hundredGroups.length === 0;
    }

    function updateTotal() {
      total.textContent = `一共有 ${number} 个圆点。`;
      digits.toggleAttribute('data-three-digits', number >= 100);
      digits.toggleAttribute('data-single-digit', number < 10);
    }

    function showCountedGroup({ group, outline, count }) {
      outline.hidden = false;
      group.toggleAttribute('data-checking', count > 0 && count < 10);
      group.dataset.counted = '';
    }

    function showCountedGroups() {
      hundredGroups.forEach(showCountedGroup);
      groups.filter(({ count }) => count > 0 || number % 10 === 0).forEach(showCountedGroup);
    }

    function showDigit(place, digit) {
      place.digit.textContent = digit ?? '';
      place.caption.textContent = digit === null ? '待填写' : `${digit} 个${place.unit}`;
    }

    function showCurrentDigits() {
      for (const place of places) {
        const digit = Math.floor(number / place.value) % 10;
        showDigit(place, digit);
        place.written.textContent = number >= place.value ? digit : '';
      }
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
      drawGroups();
      for (const place of places) {
        showDigit(place, 0);
        place.written.textContent = '';
      }
      writtenNumber.setAttribute('aria-label', '待填写');
      step.textContent = '';
      play.textContent = '开始演示';
      updateTotal();
      setPlaying(false);
    }

    function loadExample(next) {
      number = example = next;
      resetDemo();
    }

    async function explainOnes(entry, signal) {
      const { group, outline, count, amount, slots } = entry;
      outline.hidden = false;
      if (count === 0) step.textContent = '一个圆点也没剩下，个位写 0。';
      await revealTeachingOutlines([outline], signal);
      if (signal.aborted) return;

      if (count > 0) {
        const emptySlots = slots.slice(count);
        group.dataset.checking = '';
        step.textContent = `还差 ${emptySlots.length} 个才满 10，凑不成 1 个十。`;
        await revealTeachingOutlines(emptySlots, signal);
        if (signal.aborted) return;
        step.textContent = `剩下 ${count} 个一，个位写 ${count}。`;
      }
      group.dataset.counted = '';
      await flyTeachingNumber(amount, ones.digit.parentElement, signal, count ? `+${count}` : '0');
      if (signal.aborted) return;
      showDigit(ones, count);
      if (count > 0) await emphasizeTeachingNumber(ones.digit, signal);
    }

    async function countTens(entries, signal) {
      for (const [index, entry] of entries.entries()) {
        entry.outline.hidden = false;
        await revealTeachingOutlines([entry.outline], signal);
        if (signal.aborted) return;
        entry.group.dataset.counted = '';
        step.textContent = '圈满 10 个圆点就是 1 个十，把这 1 个十记到十位。';
        await flyTeachingNumber(entry.amount, tens.digit.parentElement, signal, '+1');
        if (signal.aborted) return;
        showDigit(tens, index + 1);
        step.textContent = `现在有 ${index + 1} 个十，十位写 ${index + 1}。`;
        await emphasizeTeachingNumber(tens.digit, signal);
        if (signal.aborted) return;
      }
    }

    async function countPlace(entries, place, signal) {
      const count = entries.length;
      step.textContent = count
        ? `这里有 ${count} 个${place.unit}，${place.name}写 ${count}。`
        : `没有剩下的${place.unit}，${place.name}写 0。`;
      entries.forEach(showCountedGroup);
      await revealTeachingOutlines(entries.map(entry => entry.outline), signal);
      if (signal.aborted) return;
      showDigit(place, count);
      await emphasizeTeachingNumber(place.digit, signal);
    }

    async function writeNumber(signal) {
      const visiblePlaces = places.filter(place => number >= place.value);
      for (const place of visiblePlaces) {
        step.textContent = `在${place.name}写上 ${place.digit.textContent}。`;
        await flyTeachingNumber(place.digit, place.written.parentElement, signal);
        if (signal.aborted) return;
        place.written.textContent = place.digit.textContent;
      }

      writtenNumber.setAttribute('aria-label', String(number));
      const parts = visiblePlaces.map(place => place.caption.textContent);
      step.textContent = `${parts.join('、')}，合起来写作 ${number}。`;
      await emphasizeTeachingNumber(writtenNumber, signal);
    }

    play.onclick = async () => {
      if (playback) return;
      resetDemo();
      playback = new window.AbortController();
      const { signal } = playback;
      setPlaying(true);

      try {
        const fullTens = groups.filter(({ count }) => count === 10);
        if (hundredGroups.length) {
          await countPlace(hundredGroups, hundreds, signal);
          if (signal.aborted) return;
          await countPlace(fullTens, tens, signal);
        } else {
          await countTens(fullTens, signal);
        }
        if (signal.aborted) return;
        await explainOnes(groups[fullTens.length], signal);
        if (signal.aborted) return;
        await writeNumber(signal);
        if (!signal.aborted) play.textContent = '重新演示';
      } finally {
        if (!signal.aborted) {
          playback = null;
          setPlaying(false);
        }
      }
    };

    async function addOne(signal) {
      const entry = groups[Math.floor((number % 100) / 10)];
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

      if (count < 10) {
        showCurrentDigits();
        step.textContent = `个位加 1，现在写作 ${number}。`;
        await Promise.all([newDot, ones.digit, ones.written].map(element => emphasizeTeachingNumber(element, signal)));
        return;
      }

      step.textContent = '个位凑满 10 个一，合成 1 个十。';
      await emphasizeTeachingNumber(newDot, signal);
      if (signal.aborted) return;
      updateGroup(entry, count);
      await flyTeachingNumber(entry.amount, tens.digit.parentElement, signal, '+1');
      if (signal.aborted) return;

      const carriesToHundreds = number % 100 === 0;
      showDigit(tens, carriesToHundreds ? 10 : Math.floor(number / 10) % 10);
      ones.written.textContent = tens.written.textContent = '';
      writtenNumber.setAttribute('aria-label', '进位中');
      showDigit(ones, null);
      if (carriesToHundreds) {
        step.textContent = '十位也凑满了，10 个十合成 1 个百。';
        await revealTeachingOutlines(groups.slice(0, 10).map(({ outline }) => outline), signal);
        if (signal.aborted) return;
        await flyTeachingNumber(tens.digit, hundreds.digit.parentElement, signal, '+1');
        if (signal.aborted) return;
        drawGroups();
        showCountedGroups();
        showDigit(hundreds, Math.floor(number / 100));
        showDigit(tens, 0);
        step.textContent = '百位加 1，十位回到 0。';
        await emphasizeTeachingNumber(hundredGroups.at(-1).amount, signal);
        if (signal.aborted) return;
      }

      await explainOnes(groups.at(-1), signal);
      if (signal.aborted) return;
      showCurrentDigits();
      step.textContent = carriesToHundreds
        ? `百位加 1，十位和个位都回到 0，现在写作 ${number}。`
        : `十位加 1，个位回到 0，现在写作 ${number}。`;
      const changedPlaces = carriesToHundreds ? places : [tens, ones];
      await Promise.all(changedPlaces.flatMap(({ digit, written }) =>
        [emphasizeTeachingNumber(digit, signal), emphasizeTeachingNumber(written, signal)]));
    }

    add.onclick = async () => {
      if (playback || number >= maxNumber) return;

      const hadFocus = shadowRoot.activeElement === add;
      playback = new window.AbortController();
      const { signal } = playback;
      setPlaying(true);

      try {
        showCountedGroups();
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
      loadExample(example);
      play.focus({ preventScroll: true });
    };
    get('new').onclick = () => {
      const choices = examples.filter(choice => choice !== example && choice !== number);
      loadExample(choices[Math.floor(Math.random() * choices.length)]);
    };
    get('hundred-example').onclick = () => {
      loadExample(99);
      showCountedGroups();
      showCurrentDigits();
      step.textContent = '再加 1 个圆点，猜猜哪个数位会变。';
      add.focus();
    };
    shadowRoot.host.addEventListener('study-cell-hide', () => {
      if (playback) resetDemo();
    });

    loadExample(example);
  }
};
