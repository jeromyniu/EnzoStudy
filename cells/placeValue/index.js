cells.placeValue = {
  styles: ['shared/lecture.css', 'shared/place-tray.css', 'cells/placeValue/style.css'],
  template: cellTemplates.placeValue,

  mount(shadowRoot, window) {
    const get = id => shadowRoot.getElementById('place-' + id);
    const { document } = window;
    const baseSelect = get('base');
    const play = get('play');
    const add = get('add');
    const carryExample = get('carry-example');
    const diagrams = get('diagrams');
    const groupKey = get('group-key');
    const digits = get('digits');
    const columns = get('columns');
    const total = get('total');
    const rule = get('rule');
    const step = get('step');
    const writtenNumber = get('written-number');
    const writtenOrder = get('written-order');
    const maxNumber = 999;
    const examples = [...Array.from({ length: 29 }, (_, i) => i + 1),
      98, 99, 100, 101, 109, 110, 125, 199, 205, 250, 305, 998, 999];
    const decimalUnits = ['一', '十', '百'];
    const decimalNames = ['个位', '十位', '百位'];
    let base = 10;
    let example = 15;
    let number = example;
    let places = [];
    let groups = [];
    let playback;

    function prepareBase() {
      baseSelect.value = String(base);
      places = [];
      for (let value = 1; value <= maxNumber; value *= base) {
        const level = places.length;
        const name = base === 10 ? decimalNames[level] : level ? `${value} 颗一组` : '个位';
        const tone = ['ones', 'first-group'][level] || 'higher';
        const card = document.createElement('div');
        card.className = 'place-card place-card--' + tone;
        card.innerHTML = `<span>${name}</span><div class="place-value"><strong></strong></div><span></span>`;
        const slot = document.createElement('span');
        slot.className = 'place-written-slot place-written-' + tone;
        const written = document.createElement('strong');
        slot.appendChild(written);
        const order = document.createElement('span');
        order.textContent = name;
        places.push({
          value, name, level, card, slot, order, written,
          digit: card.querySelector('strong'),
          caption: card.lastElementChild
        });
      }
      const leftToRight = places.slice().reverse();
      columns.replaceChildren(...leftToRight.map(place => place.card));
      writtenNumber.replaceChildren(...leftToRight.map(place => place.slot));
      writtenOrder.replaceChildren(...leftToRight.map(place => place.order));
      writtenOrder.hidden = base !== 10;
      diagrams.style.setProperty('--place-tray-columns', Math.ceil(base / 2));
      rule.textContent = base === 10
        ? '10 个一合成 1 个十，10 个十合成 1 个百。'
        : `每满 ${base} 颗圆点就圈成 1 组。每满 ${base} 个同样的组，就合成 1 个更大的组。`;
      groupKey.textContent = base === 10
        ? '图里的每条小棒代表 10 个圆点。'
        : '图里的每条小棒代表小一档的一组。';
      get('result-label').textContent = base === 10 ? '写作' : `写作（${base} 进制）`;
      carryExample.textContent = base === 10 ? '试试 99 加 1' : `试试满 ${base} 进 1`;
    }

    function makeGroup(level, count) {
      const group = document.createElement('div');
      group.className = 'place-group';

      const tray = document.createElement('div');
      tray.className = level >= 2 ? 'place-tray place-bundle-tray' : 'place-tray';
      const slots = Array.from({ length: base }, () => document.createElement('span'));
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
      if (level === 0) {
        updateLooseGroup(entry, count);
      } else {
        const slotClass = level === 1 ? 'ten-dot green' : 'place-group-mark';
        for (const slot of slots) slot.className = slotClass;
        gap.hidden = true;
        amount.textContent = '1';
        if (base === 10) {
          note.replaceChildren(`10 个${decimalUnits[level - 1]} = `, amount, ` 个${decimalUnits[level]}`);
        } else {
          note.replaceChildren(amount, ` 组有 ${places[level].value} 颗`);
        }
      }
      return entry;
    }

    function updateLooseGroup(entry, count, color = 'blue') {
      const { slots, gap, note, amount } = entry;
      entry.count = count;
      const full = count === base;
      slots.forEach((slot, index) => {
        slot.className = index < count ? 'ten-dot ' + color : count ? 'place-empty' : 'place-blank';
      });
      gap.hidden = full || !count;
      gap.textContent = gap.hidden ? '' : `还差 ${base - count} 颗才满 ${base}`;
      amount.textContent = full ? 1 : count;
      if (full) {
        note.replaceChildren(`${base} 颗 = `, amount, base === 10 ? ' 个十' : ' 组');
      } else {
        note.replaceChildren('剩下 ', amount, ' 颗圆点');
      }
    }

    function digitAt({ value }) {
      return Math.floor(number / value) % base;
    }

    function drawGroups(counts = places.map(digitAt)) {
      groups = counts.map((count, level) => level === 0
        ? [makeGroup(0, count)]
        : Array.from({ length: count }, () => makeGroup(level, base)));

      const rows = [];
      for (let level = groups.length - 1; level >= 2; level--) {
        if (!groups[level].length) continue;
        const row = document.createElement('div');
        row.className = 'lecture-diagram place-diagram place-bundles-diagram';
        row.append(...groups[level].map(entry => entry.group));
        rows.push(row);
      }
      groupKey.hidden = !rows.length;
      const row = document.createElement('div');
      row.className = 'lecture-diagram place-diagram';
      row.append(...[...groups[1], ...groups[0]].map(entry => entry.group));
      rows.push(row);
      diagrams.replaceChildren(...rows);
    }

    function updateTotal() {
      total.textContent = `一共有 ${number} 个圆点。`;
      const writtenLength = number.toString(base).length;
      const cardCount = Math.max(2, writtenLength);
      digits.style.setProperty('--place-card-count', cardCount);
      digits.style.setProperty('--place-written-count', writtenLength);
      digits.toggleAttribute('data-three-digits', cardCount === 3);
      digits.toggleAttribute('data-many-digits', cardCount > 3);
      for (const place of places) {
        place.card.hidden = place.level >= cardCount;
        place.slot.hidden = place.order.hidden = place.level >= writtenLength;
      }
    }

    function showCountedGroup({ group, outline, count }) {
      outline.hidden = false;
      group.toggleAttribute('data-checking', count > 0 && count < base);
      group.dataset.counted = '';
    }

    function showCountedGroups() {
      groups.flat().forEach(showCountedGroup);
    }

    function showDigit(place, digit) {
      place.digit.textContent = digit;
      place.caption.textContent = base === 10
        ? `${digit} 个${decimalUnits[place.level]}`
        : `${digit} ${place.level ? '组' : '颗散点'}`;
    }

    function labelWrittenNumber() {
      const written = number.toString(base);
      writtenNumber.setAttribute('aria-label', base === 10
        ? written
        : `${base} 进制，${written.split('').join('、')}`);
    }

    function finishWriting() {
      labelWrittenNumber();
      const written = number.toString(base);
      const notation = base === 10 ? '写作' : `用 ${base} 进制写作`;
      step.textContent = `一共 ${number} 颗圆点，${notation} ${written}。`;
    }

    function showCurrentDigits() {
      for (const place of places) {
        const digit = digitAt(place);
        showDigit(place, digit);
        place.written.textContent = place.slot.hidden ? '' : digit;
      }
      labelWrittenNumber();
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
      updateTotal();
      for (const place of places) {
        showDigit(place, 0);
        place.written.textContent = '';
      }
      writtenNumber.setAttribute('aria-label', '待填写');
      step.textContent = '';
      play.textContent = '开始演示';
      setPlaying(false);
    }

    function loadExample(next) {
      number = example = next;
      resetDemo();
    }

    async function explainOnes(signal) {
      const { group, outline, count, amount, slots } = groups[0][0];
      const ones = places[0];
      outline.hidden = false;
      if (!count) step.textContent = '一颗圆点也没剩下，个位写 0。';
      await revealTeachingOutlines([outline], signal);
      if (signal.aborted) return;

      if (count) {
        const emptySlots = slots.slice(count);
        group.dataset.checking = '';
        step.textContent = `还差 ${emptySlots.length} 颗才满 ${base}，凑不成一组。`;
        await revealTeachingOutlines(emptySlots, signal);
        if (signal.aborted) return;
        step.textContent = `剩下 ${count} 颗圆点，个位写 ${count}。`;
      }
      group.dataset.counted = '';
      await flyTeachingNumber(amount, ones.digit.parentElement, signal, count ? `+${count}` : '0');
      if (signal.aborted) return;
      showDigit(ones, count);
      if (count) await emphasizeTeachingNumber(ones.digit, signal);
    }

    async function countFirstGroups(place, signal) {
      for (const [index, entry] of groups[1].entries()) {
        entry.outline.hidden = false;
        await revealTeachingOutlines([entry.outline], signal);
        if (signal.aborted) return;
        entry.group.dataset.counted = '';
        step.textContent = base === 10
          ? '圈满 10 个圆点就是 1 个十，把这 1 个十记到十位。'
          : `圈满 ${base} 颗圆点就是 1 组。现在圈好了 ${index + 1} 组。`;
        await flyTeachingNumber(entry.amount, place.digit.parentElement, signal, '+1');
        if (signal.aborted) return;
        showDigit(place, index + 1);
        await emphasizeTeachingNumber(place.digit, signal);
        if (signal.aborted) return;
      }
    }

    async function countPlace(place, signal) {
      const entries = groups[place.level];
      const count = entries.length;
      step.textContent = base === 10
        ? `有 ${count} 个${decimalUnits[place.level]}，${place.name}写 ${count}。`
        : `每组 ${place.value} 颗的有 ${count} 组，这一位写 ${count}。`;
      entries.forEach(showCountedGroup);
      await revealTeachingOutlines(entries.map(entry => entry.outline), signal);
      if (signal.aborted) return;
      showDigit(place, count);
      await emphasizeTeachingNumber(place.digit, signal);
    }

    async function writeNumber(signal) {
      const visiblePlaces = places.filter(place => !place.slot.hidden).reverse();
      for (const place of visiblePlaces) {
        step.textContent = `「${place.name}」这一位写 ${place.digit.textContent}。`;
        await flyTeachingNumber(place.digit, place.slot, signal);
        if (signal.aborted) return;
        place.written.textContent = place.digit.textContent;
      }

      finishWriting();
      await emphasizeTeachingNumber(writtenNumber, signal);
    }

    play.onclick = async () => {
      if (playback) return;
      resetDemo();
      playback = new window.AbortController();
      const { signal } = playback;
      setPlaying(true);

      try {
        const higherPlaces = places.slice(1).filter(place => !place.slot.hidden).reverse();
        for (const place of higherPlaces) {
          if (higherPlaces.length === 1) {
            await countFirstGroups(place, signal);
          } else {
            await countPlace(place, signal);
          }
          if (signal.aborted) return;
        }
        await explainOnes(signal);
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

    function describeCarry(from, to) {
      if (base === 10) {
        return `${from.name}凑满 10 个${decimalUnits[from.level]}，合成 1 个${decimalUnits[to.level]}。`;
      }
      return from.level === 0
        ? `满 ${base} 颗圆点，合成 1 组。`
        : `${base} 个「${from.name}」合成 1 个「${to.name}」。`;
    }

    async function addOne(signal) {
      const counts = places.map(digitAt);
      const entry = groups[0][0];
      const ones = places[0];
      const newDot = entry.slots[counts[0]];
      counts[0]++;
      updateLooseGroup(entry, counts[0]);
      showCountedGroup(entry);
      number++;
      updateTotal();

      if (counts[0] < base) {
        showCurrentDigits();
        finishWriting();
        await Promise.all([newDot, ones.digit, ones.written].map(element => emphasizeTeachingNumber(element, signal)));
        return;
      }

      const carryTo = places.findIndex(place => digitAt(place) > 0);
      writtenNumber.setAttribute('aria-label', '进位中');
      for (const place of places.slice(0, carryTo + 1)) place.written.textContent = '';
      showDigit(ones, counts[0]);
      step.textContent = describeCarry(ones, places[1]);
      await emphasizeTeachingNumber(newDot, signal);
      if (signal.aborted) return;
      updateLooseGroup(entry, base, 'green');

      for (let level = 0; level < carryTo; level++) {
        const from = places[level];
        const to = places[level + 1];
        step.textContent = describeCarry(from, to);
        await revealTeachingOutlines(groups[level].map(group => group.outline), signal);
        if (signal.aborted) return;
        const source = level === 0 ? entry.amount : from.digit;
        await flyTeachingNumber(source, to.digit.parentElement, signal, '+1');
        if (signal.aborted) return;
        counts[level] = 0;
        counts[level + 1]++;
        showDigit(from, 0);
        showDigit(to, counts[level + 1]);
        drawGroups(counts);
        showCountedGroups();
      }

      showCurrentDigits();
      const target = places[carryTo];
      const written = number.toString(base);
      const prefix = base === 10 ? '' : `${base} 进制`;
      step.textContent = `「${target.name}」这一位加 1，右边各位回到 0，${prefix}写作 ${written}。`;
      await Promise.all(places.slice(0, carryTo + 1).flatMap(({ digit, written }) =>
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

    baseSelect.onchange = () => {
      const nextBase = Number(baseSelect.value);
      if (!PLACE_VALUE_BASES.includes(nextBase) || nextBase === base) return;
      playback?.abort();
      base = nextBase;
      prepareBase();
      resetDemo();
      showCountedGroups();
      showCurrentDigits();
      finishWriting();
    };
    get('reset').onclick = () => {
      loadExample(example);
      play.focus({ preventScroll: true });
    };
    get('new').onclick = () => {
      const options = new Set([...examples, base ** 2 - 1, base ** 2, base ** 2 + 1]);
      const choices = Array.from(options).filter(choice => choice !== example && choice !== number);
      loadExample(choices[Math.floor(Math.random() * choices.length)]);
    };
    carryExample.onclick = () => {
      loadExample(base === 10 ? 99 : base - 1);
      showCountedGroups();
      showCurrentDigits();
      step.textContent = '再加 1 个圆点，猜猜哪个数位会变。';
      add.focus();
    };
    shadowRoot.host.addEventListener('study-cell-hide', () => {
      if (playback) resetDemo();
    });

    prepareBase();
    loadExample(example);
  }
};
