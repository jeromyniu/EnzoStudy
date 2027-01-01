function guardChinesePractice({win, review = [], topic = ''} = {}) {
  const key = 'star-guard-chinese-v1';
  const focused = Object.hasOwn(guardChineseTopics, topic);
  const pool = guardChinesePool.filter(w => !focused || w.topic === topic).map(w => ({
    ...w, stage:focused && w.stage === -1 ? 0 : w.stage,
    // 老题保留原复习键。脚和足共用图，新题按字记，换图也能复习。
    prompt:GuardReviewStore.promptFor(w)
  }));
  const levels = {};
  try { Object.assign(levels, JSON.parse(win.localStorage.getItem(key))); } catch {}
  const level = word => [1,2].includes(levels[word.answer]) ? levels[word.answer] : 0;
  const priority = review.map(prompt => pool.find(w => w.prompt === prompt)).filter(Boolean);
  const unseen = shuffleExerciseItems(pool.filter(w => !(w.answer in levels)));
  const seen = shuffleExerciseItems(pool.filter(w => w.answer in levels));
  // 每档至少四分之三的字词独立答对过再进阶。按本机记录恢复，错题仍穿插复习。
  const stages = [...new Set(pool.map(w => w.stage))].sort((a,b) => a-b);
  let unlocked = stages[0], batch = [], last;
  function refill() {
    while (unlocked < stages[stages.length-1]) {
      const current = pool.filter(w => w.stage === unlocked);
      // 已经进入词语关的旧存档沿用原门槛，新增单字在未见题中穿插。
      const original = current.filter(w => !w.extra);
      const required = pool.some(w => w.stage > unlocked && w.answer in levels)
        ? original : current;
      if (required.filter(w => level(w) > 0).length < required.length * .75) break;
      unlocked++;
    }
    const next = [];
    function take(list, count) {
      for (const word of list.slice()) {
        if (!count) break;
        if (word.stage > unlocked) continue;
        if (next.some(w => w.icon === word.icon) || (!next.length && word.icon === last)) continue;
        next.push(word);
        for (const bag of [priority, seen, unseen]) {
          const i = bag.indexOf(word);
          if (i >= 0) bag.splice(i,1);
        }
        count--;
      }
    }
    // 每组六题，优先错题，逐渐引入新词。字与词共用图时隔组出现。
    take(priority, 4);
    take(unseen, 2);
    // 已到词语档时，在补字的同组保留一道熟词，避免连续退回整组单字。
    if (unlocked >= 2 && next.length < 6 && next.some(w => w.extra) && !next.some(w => w.length === 2))
      take(seen.filter(w => w.length === 2), 1);
    take(seen, 6 - next.length);
    take(unseen, 6 - next.length);
    // 单主题首档只有两个字，首个候选若与上题相同，放到本组末尾。
    take(seen, 6 - next.length);
    batch = next;
  }
  return () => {
    if (!batch.length) refill();
    const word = batch.shift();
    seen.push(word);
    const {topic:name,answer,icon,prompt} = word;
    last = icon;
    const excluded = guardChineseConflicts.filter(pair => pair.includes(answer)).flat();
    const others = pool.filter(w => w.answer.length === answer.length && w !== word && w.icon !== icon && !excluded.includes(w.answer));
    const hard = level(word) === 2;
    // 同档优先，单主题不足四个选项时才补入下一档。
    const rank = w => (w.stage > unlocked ? 2 : 0) + Number(hard ? w.topic !== name : w.topic === name);
    const candidates = shuffleExerciseItems(others).sort((a,b) => rank(a) - rank(b));
    const symbols = shuffleExerciseItems([answer,...candidates.slice(0,hard ? 3 : 1).map(w => w.answer)]);
    return [{
      kind:'看图识字词', chinese:true, icon, prompt, solution:answer,
      reportPrompt:prompt.startsWith('识字/') ? '字 ' + icon : prompt,
      illustrated:word.extra && (hard || answer === '田'), symbols, labels:symbols,
      instruction:answer.length === 1 ? '看图选字' : '看图选词',
      hint:icon + ' ' + answer, describe:value => value,
      judge:value => value === answer ? 'hit' : 'retry',
      settle(clean) {
        levels[answer] = clean ? Math.min(2,level(word)+1) : 0;
        if (!clean) priority.push(word);
        try { win.localStorage.setItem(key,JSON.stringify(levels)); } catch {}
      }
    }];
  };
}
