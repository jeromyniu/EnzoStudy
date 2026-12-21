function missingRandom() {
  return Math.random();
}

function missingInt(min, max) {
  return min + Math.floor(missingRandom() * (max - min + 1));
}

const MISSING_ASK_PAUSE = 1000;
const MISSING_THINK_PAUSE = 700;

function missingPhrases(problem) {
  const {form, b, c, answer: a} = problem;
  const phrases = {read: '', wholeCue: '', place: '', newEqCue: '', move1: '', move2: '', check: ''};
  if (form === 'add-first') {
    phrases.read = `原来有一个数，又添上 ${b}，变成 ${c}。`;
    phrases.wholeCue = `等号后面的 ${c} 是合完的总数，它是全部，住绿框；另外两个数是两份，住蓝框。`;
    phrases.place = `绿框里是 ${c}，左边的蓝框是问号，右边的蓝框是 ${b}。`;
    phrases.newEqCue = `问号在蓝框，用绿框的数去掉另一个蓝框的数：${c} − ${b} = □。`;
    phrases.move1 = `这 ${b} 颗是添上的，先放到一边。`;
    phrases.move2 = '剩下的就是问号那一份。';
    phrases.check = `把 ${a} 放回问号里，读一读：${a} 添上 ${b}，变成 ${c}，对上了！`;
  } else if (form === 'add-second') {
    phrases.read = `原来有 ${b}，又添上一个数，变成 ${c}。`;
    phrases.wholeCue = `等号后面的 ${c} 是合完的总数，它是全部，住绿框；另外两个数是两份，住蓝框。`;
    phrases.place = `绿框里是 ${c}，左边的蓝框是问号，右边的蓝框是 ${b}。`;
    phrases.newEqCue = `问号在蓝框，用绿框的数去掉另一个蓝框的数：${c} − ${b} = □。`;
    phrases.move1 = `这 ${b} 颗是原来有的，先放到一边。`;
    phrases.move2 = '剩下的就是问号那一份。';
    phrases.check = `把 ${a} 放回问号里，读一读：${b} 添上 ${a}，变成 ${c}，对上了！`;
  } else if (form === 'sub-subtrahend') {
    phrases.read = `一共有 ${c}，拿走一个数，还剩 ${b}。`;
    phrases.wholeCue = `减号前面的 ${c} 是原来的总数，它是全部，住绿框；另外两个数是两份，住蓝框。`;
    phrases.place = `绿框里是 ${c}，左边的蓝框是问号，右边的蓝框是 ${b}。`;
    phrases.newEqCue = `问号在蓝框。一共有 ${c} 颗，先找一找还剩几颗？`;
    phrases.move1 = `这 ${b} 颗是留下来的，先放到一边。`;
    phrases.move2 = '那拿走了几颗？';
    phrases.check = `把 ${a} 放回问号里，读一读：${c} 颗，拿走 ${a} 颗，还剩 ${b} 颗，对上了！`;
  } else if (form === 'sub-minuend') {
    phrases.read = `原来有一个数，拿走 ${b}，还剩 ${c}。`;
    phrases.wholeCue = `想一想：${c} 是一开始的，还是剩下的？${c} 是剩下的；减号前面的 ? 才是一开始的数，它是全部，住绿框。另外两个数是两份，住蓝框。`;
    phrases.place = `绿框里是问号，左边的蓝框是 ${b}，右边的蓝框是 ${c}。`;
    phrases.newEqCue = `问号在绿框，把两个蓝框的数合起来：${b} + ${c} = □。`;
    phrases.move1 = `先把 ${b} 颗放到上面。`;
    phrases.move2 = `再把 ${c} 颗也放到上面，合起来是几？`;
    phrases.check = `把 ${a} 放回问号里，读一读：${a} 颗，拿走 ${b} 颗，还剩 ${c} 颗，对上了！`;
  }
  return phrases;
}

function missingProblem(form, b, c, level = 0) {
  if (!Number.isInteger(b) || !Number.isInteger(c)) throw new Error('missingProblem 需要整数');
  let answer, tokens, wholeIdx, partIdx, whole, left, right, unknown, newEq;
  if (form === 'add-first') {
    answer = c - b;
    tokens = ['?', '+', String(b), '=', String(c)];
    wholeIdx = 4; partIdx = [0, 2];
    whole = c; left = answer; right = b; unknown = 'left';
    newEq = [String(c), '−', String(b), '=', '□'];
  } else if (form === 'add-second') {
    answer = c - b;
    tokens = [String(b), '+', '?', '=', String(c)];
    wholeIdx = 4; partIdx = [0, 2];
    whole = c; left = answer; right = b; unknown = 'left';
    newEq = [String(c), '−', String(b), '=', '□'];
  } else if (form === 'sub-subtrahend') {
    answer = c - b;
    tokens = [String(c), '−', '?', '=', String(b)];
    wholeIdx = 0; partIdx = [2, 4];
    whole = c; left = answer; right = b; unknown = 'left';
    newEq = [String(c), '−', String(b), '=', '□'];
  } else if (form === 'sub-minuend') {
    answer = b + c;
    tokens = ['?', '−', String(b), '=', String(c)];
    wholeIdx = 0; partIdx = [2, 4];
    whole = answer; left = b; right = c; unknown = 'whole';
    newEq = [String(b), '+', String(c), '=', '□'];
  } else {
    throw new Error('未知的题型 ' + form);
  }
  if (!(answer > 0) || left <= 0 || right <= 0 || whole <= 0 || whole > 10) {
    throw new Error('题目数值超出范围');
  }
  const problem = {
    level, form, b, c, tokens, wholeIdx, partIdx, whole, left, right,
    unknown, answer, newEq, newResultIdx: 4, key: `${form}|${b}|${c}`
  };
  problem.phrases = missingPhrases(problem);
  return problem;
}

function missingVariants(problem) {
  const {whole, left, right, level} = problem;
  return [
    missingProblem('add-first', right, whole, level),
    missingProblem('add-second', right, whole, level),
    missingProblem('sub-subtrahend', right, whole, level),
    missingProblem('sub-minuend', left, right, level)
  ];
}

function missingRound() {
  const round = [];
  const group = (level, c, b) => {
    round.push({level, form: 'add-first', b, c});
    round.push({level, form: 'add-second', b, c});
    round.push({level, form: 'sub-subtrahend', b, c});
  };
  const pair = (level, b, c) => {
    round.push({level, form: 'sub-minuend', b, c});
    round.push({level, form: 'sub-minuend', b: c, c: b});
  };
  const pickSecond = first => {
    let second = missingInt(2, first <= 5 ? 9 - first : 10 - first);
    if (first <= 5 && second >= first) second += 1;
    return second;
  };

  const c1 = missingInt(5, 10);
  group(1, c1, missingInt(2, c1 - 2));
  const b2 = missingInt(2, 8);
  pair(2, b2, pickSecond(b2));
  const c3 = missingInt(5, 10);
  group(1, c3, missingInt(2, c3 - 2));
  const b4 = missingInt(2, 8);
  pair(2, b4, pickSecond(b4));
  return round;
}

function makeMissingRandom(level) {
  if (level === 2) {
    const b = missingInt(2, 8);
    const c = missingInt(2, 10 - b);
    return {form: 'sub-minuend', b, c};
  }
  const forms = ['add-first', 'add-second', 'sub-subtrahend'];
  const c = missingInt(5, 10);
  const b = missingInt(2, c - 2);
  return {form: forms[missingInt(0, 2)], b, c};
}

cells.missingNumber = {
  styles: ['shared/lecture.css', 'shared/number-bond.css', 'cells/missingNumber/style.css'],
  template: cellTemplates.missingNumber,

  mount(shadowRoot, window) {
    const {ownerDocument: document} = shadowRoot;
    const page = shadowRoot.getElementById('missing-page');
    const steps = Array.from(shadowRoot.querySelectorAll('.missing-step'));
    const variantsBox = shadowRoot.getElementById('missing-variants');
    const tokensBox = shadowRoot.getElementById('missing-tokens');
    const newBox = shadowRoot.getElementById('missing-new-eq');
    const diagram = shadowRoot.getElementById('missing-diagram');
    const wholeQuantity = shadowRoot.getElementById('missing-whole-quantity');
    const leftPart = shadowRoot.getElementById('missing-left-part');
    const rightPart = shadowRoot.getElementById('missing-right-part');
    const wholeDots = shadowRoot.getElementById('missing-whole-dots');
    const leftDots = shadowRoot.getElementById('missing-left-dots');
    const rightDots = shadowRoot.getElementById('missing-right-dots');
    const wholeNumber = shadowRoot.getElementById('missing-whole-number');
    const leftNumber = shadowRoot.getElementById('missing-left-number');
    const rightNumber = shadowRoot.getElementById('missing-right-number');
    const say = shadowRoot.getElementById('missing-say');
    const next = shadowRoot.getElementById('missing-next');
    const play = shadowRoot.getElementById('missing-play');
    const newButton = shadowRoot.getElementById('missing-new');

    const firstRound = missingRound();
    let roundIndex = 1;
    let problem;
    let completedSteps = 0;
    let playback;
    let board = {wholeCells: [], leftCells: [], rightCells: []};
    const recentKeys = [];

    function setPlaying(playing) {
      for (const button of [next, play]) {
        button.classList.toggle('disabled', playing);
        button.setAttribute('aria-disabled', String(playing));
      }
    }

    function cancelPlayback() {
      if (playback) {
        const active = playback;
        playback = null;
        active.abort();
      }
      setPlaying(false);
    }

    function waitBeat(ms, signal) {
      return new Promise(resolve => {
        if (signal.aborted) {
          resolve(false);
          return;
        }
        let settled = false;
        const finish = value => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          signal.removeEventListener('abort', onAbort);
          resolve(value);
        };
        const onAbort = () => finish(false);
        const timer = window.setTimeout(() => finish(true), ms);
        signal.addEventListener('abort', onAbort, {once: true});
      });
    }

    function diagramLabel(p, solved) {
      const wholeText = solved && p.unknown === 'whole' ? String(p.answer)
        : p.unknown === 'whole' ? '问号' : String(p.whole);
      const leftText = solved && p.unknown === 'left' ? String(p.answer)
        : p.unknown === 'left' ? '问号' : String(p.left);
      const leftWord = leftText === '问号' ? '是问号' : '是 ' + leftText;
      const wholeWord = wholeText === '问号' ? '是问号' : '是 ' + wholeText;
      return `绿框${wholeWord}，左边的蓝框${leftWord}，右边的蓝框是 ${p.right}`;
    }

    function markSteps(active) {
      steps.forEach((item, index) => {
        const state = active === 0 ? 'todo' : index + 1 < active ? 'done' : index + 1 === active ? 'active' : 'todo';
        item.dataset.state = state;
        if (state === 'active') item.setAttribute('aria-current', 'step');
        else item.removeAttribute('aria-current');
      });
    }

    function renderVariants(p) {
      const buttons = missingVariants(p).map(variant => {
        const active = variant.key === p.key;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'missing-variant';
        button.dataset.key = variant.key;
        button.dataset.active = String(active);
        button.setAttribute('aria-pressed', String(active));
        button.textContent = variant.tokens.join(' ');
        button.onclick = () => {
          if (variant.key === problem.key) showExample();
          else applyProblem(variant);
        };
        return button;
      });
      variantsBox.replaceChildren(...buttons);
    }

    function resetBoard() {
      const p = problem;
      renderVariants(p);
      const tokenClass = role => `missing-token lecture-number${role === 'op' || role === 'eq' ? ' lecture-number--plain' : ''}`;
      tokensBox.innerHTML = p.tokens.map((value, index) => {
        let role = 'op';
        if (index === p.wholeIdx) role = 'whole';
        else if (p.partIdx.includes(index)) role = 'part';
        else if (value === '=') role = 'eq';
        const unknown = value === '?' ? ' data-unknown aria-label="问号"' : '';
        return `<span class="${tokenClass(role)}" data-token-index="${index}" data-role="${role}"${unknown}>${value}</span>`;
      }).join('');
      newBox.innerHTML = p.newEq.map((value, index) => {
        const result = index === p.newResultIdx;
        let role = 'part';
        if (result) role = 'result';
        else if (value === '=') role = 'eq';
        else if (value === '−' || value === '+') role = 'op';
        else if (p.unknown !== 'whole' && index === 0) role = 'whole';
        const attrs = result ? ' data-result aria-label="方框"' : '';
        return `<span class="${tokenClass(role)}" data-token-index="${index}" data-role="${role}"${attrs}>${value}</span>`;
      }).join('');

      wholeNumber.textContent = '';
      leftNumber.textContent = '';
      rightNumber.textContent = '';
      for (const number of [wholeNumber, leftNumber, rightNumber]) number.removeAttribute('data-solved');
      wholeQuantity.classList.toggle('missing-unknown', p.unknown === 'whole');
      leftPart.classList.toggle('missing-unknown', p.unknown === 'left');
      rightPart.classList.remove('missing-unknown');

      const wholeFilled = p.unknown === 'whole' ? 0 : p.whole;
      const fillCells = count => Array.from({length: 10}, (_, index) =>
        index < count ? makeTenCell(document, 'green') : makeTenCell(document));
      board.wholeCells = fillCells(wholeFilled);
      board.leftCells = fillCells(p.unknown === 'whole' ? p.left : 0);
      board.rightCells = fillCells(p.unknown === 'whole' ? p.right : 0);
      wholeDots.replaceChildren(...board.wholeCells);
      leftDots.replaceChildren(...board.leftCells);
      rightDots.replaceChildren(...board.rightCells);

      markSteps(0);
      page.dataset.step = '0';
      page.dataset.roles = 'off';
      page.dataset.emphasis = 'off';
      delete page.dataset.phase;
      say.textContent = '先看这道题，里面藏着一个数。点「下一步」，把它请进绿框和蓝框里。';
      diagram.setAttribute('aria-label', '绿框和蓝框，还没有填数');
      next.textContent = '下一步';
      play.textContent = '连续播放';
      setPlaying(false);
      completedSteps = 0;
    }

    function showExample() {
      cancelPlayback();
      resetBoard();
    }

    function renderStepSync(step) {
      page.dataset.step = String(step);
      page.dataset.roles = step >= 2 ? 'on' : 'off';
      page.dataset.emphasis = step === 1 ? 'op' : 'off';
      markSteps(step);
      if (step === 1) {
        say.textContent = '① 读成一句话：' + problem.phrases.read;
      } else {
        say.textContent = '② 找全部：' + problem.phrases.wholeCue;
        diagram.setAttribute('aria-label', '绿框是全部，两个蓝框是两份');
      }
    }

    async function runStep3(p, signal) {
      page.dataset.step = '3';
      page.dataset.roles = 'on';
      page.dataset.emphasis = 'off';
      markSteps(3);
      say.textContent = '③ 请进框里：' + p.phrases.place;
      const tokenEls = Array.from(tokensBox.children);
      if (p.unknown === 'whole') wholeNumber.textContent = '?';
      else leftNumber.textContent = '?';
      const flights = [];
      if (p.unknown === 'whole') {
        flights.push({sourceIdx: p.partIdx[0], target: leftNumber});
        flights.push({sourceIdx: p.partIdx[1], target: rightNumber});
      } else {
        const knownIdx = p.partIdx.find(index => p.tokens[index] !== '?');
        flights.push({sourceIdx: p.wholeIdx, target: wholeNumber});
        flights.push({sourceIdx: knownIdx, target: rightNumber});
      }
      for (const item of flights) {
        if (signal.aborted) return false;
        const source = tokenEls[item.sourceIdx];
        const value = source.textContent;
        await flyTeachingNumber(source, item.target, signal);
        if (signal.aborted) return false;
        item.target.textContent = value;
        item.target.setAttribute('data-solved', '');
      }
      diagram.setAttribute('aria-label', diagramLabel(p, false));
      return true;
    }

    async function runStep4(p, signal) {
      page.dataset.step = '4';
      page.dataset.roles = 'on';
      page.dataset.emphasis = 'off';
      markSteps(4);
      const resultToken = newBox.querySelector('[data-result]');
      resultToken.textContent = '□';
      resultToken.setAttribute('aria-label', '方框');
      resultToken.dataset.role = 'result';
      resultToken.removeAttribute('data-solved');

      page.dataset.phase = '4a';
      say.textContent = p.phrases.newEqCue;
      if (!(await waitBeat(MISSING_ASK_PAUSE, signal))) return false;

      page.dataset.phase = '4b';
      say.textContent = p.phrases.move1;
      if (p.unknown === 'whole') {
        await moveNumberBondDots(board.leftCells.slice(0, p.left), board.wholeCells.slice(0, p.left), signal);
      } else {
        await moveNumberBondDots(board.wholeCells.slice(0, p.right), board.rightCells.slice(0, p.right), signal);
      }
      if (signal.aborted) return false;

      page.dataset.phase = '4c';
      say.textContent = p.phrases.move2;
      if (p.unknown === 'whole') {
        await moveNumberBondDots(board.rightCells.slice(0, p.right), board.wholeCells.slice(p.left, p.left + p.right), signal);
      } else {
        await moveNumberBondDots(board.wholeCells.slice(p.right, p.right + p.answer), board.leftCells.slice(0, p.answer), signal);
      }
      if (signal.aborted) return false;
      if (!(await waitBeat(MISSING_THINK_PAUSE, signal))) return false;

      page.dataset.phase = '4d';
      resultToken.textContent = String(p.answer);
      resultToken.removeAttribute('aria-label');
      resultToken.dataset.role = p.unknown === 'whole' ? 'whole' : 'part';
      resultToken.setAttribute('data-solved', '');
      const target = p.unknown === 'whole' ? wholeNumber : leftNumber;
      await flyTeachingNumber(resultToken, target, signal);
      if (signal.aborted) return false;

      target.textContent = String(p.answer);
      target.setAttribute('data-solved', '');
      diagram.setAttribute('aria-label', diagramLabel(p, true));

      page.dataset.phase = '4e';
      const unknownToken = tokensBox.querySelector('[data-unknown]');
      await flyTeachingNumber(target, unknownToken, signal);
      if (signal.aborted) return false;

      page.dataset.phase = 'done';
      unknownToken.textContent = String(p.answer);
      unknownToken.removeAttribute('aria-label');
      unknownToken.setAttribute('data-solved', '');
      say.textContent = p.phrases.check;
      return true;
    }

    async function playSteps(count) {
      if (playback) return;
      if (completedSteps === 4) showExample();
      const end = Math.min(completedSteps + count, 4);
      if (completedSteps >= end) return;
      playback = new window.AbortController();
      const {signal} = playback;
      setPlaying(true);
      try {
        while (completedSteps < end) {
          if (signal.aborted) return;
          if (completedSteps === 0) {
            renderStepSync(1);
            completedSteps = 1;
          } else if (completedSteps === 1) {
            renderStepSync(2);
            completedSteps = 2;
          } else if (completedSteps === 2) {
            const ok = await runStep3(problem, signal);
            if (!ok || signal.aborted) return;
            completedSteps = 3;
          } else if (completedSteps === 3) {
            const ok = await runStep4(problem, signal);
            if (!ok || signal.aborted) return;
            completedSteps = 4;
          }
        }
        if (completedSteps === 4) {
          next.textContent = '从头看';
          play.textContent = '连续重播';
          if (!signal.aborted) say.textContent = problem.phrases.check;
        }
      } finally {
        if (!signal.aborted) cancelPlayback();
      }
    }

    function applyProblem(next) {
      problem = next;
      recentKeys.push(next.key);
      if (recentKeys.length > 12) recentKeys.shift();
      showExample();
    }

    function chooseNext() {
      if (roundIndex < firstRound.length) {
        const spec = firstRound[roundIndex++];
        applyProblem(missingProblem(spec.form, spec.b, spec.c, spec.level));
        return;
      }
      const level = missingInt(1, 2);
      let candidate;
      for (let attempt = 0; attempt < 20; attempt++) {
        const randomSpec = makeMissingRandom(level);
        candidate = missingProblem(randomSpec.form, randomSpec.b, randomSpec.c, level);
        if (!recentKeys.includes(candidate.key) && candidate.key !== problem.key) break;
      }
      applyProblem(candidate);
    }

    next.onclick = () => {
      if (completedSteps === 4) showExample();
      else playSteps(1);
    };
    play.onclick = () => playSteps(4);
    newButton.onclick = chooseNext;

    shadowRoot.host.addEventListener('study-cell-hide', () => {
      if (playback) showExample();
    });

    const first = firstRound[0];
    problem = missingProblem(first.form, first.b, first.c, first.level);
    recentKeys.push(problem.key);
    showExample();
  }
};
