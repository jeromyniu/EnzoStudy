// 由本地数据包创建索引。静态评级不含起步档，starter 只在全主题生效。
const guardChineseTopics = Object.fromEntries(GuardZhData.topics.map(t => [t.name,t.id]));
const guardChineseExamples = GuardZhData.examples;
const guardChinesePool = GuardZhData.items.map(item => ({
  ...item, answer:item.text, length:item.text.length,
  topic:GuardZhData.topics.find(t => t.id === item.topicId).name,
  // SVG 由题面和选图组件渲染，纯文本提示不能泄露图片键里的答案。
  illustrated:item.pictures[0].startsWith('svg:') || item.text === '田',
  icon:item.pictures[0].startsWith('svg:') ? '🖼️' : item.pictures[0].slice(6),
  stage:item.starter ? -1 : item.difficulty,
  extra:!!GuardZhData.legacy.items[item.id]?.supplement
}));
const guardZhById = new Map(guardChinesePool.map(w => [w.id,w]));
const guardZhByAnswer = new Map(guardChinesePool.map(w => [w.answer,w]));
const guardChineseConflicts = GuardZhData.conflicts.map(pair => pair.map(id => guardZhById.get(id).answer));

// 每款游戏各自保存节奏。只数熟题，首次满足间隔后反向出题，再隔两道熟题。
function guardPictureTurn(turn, answer, mastered, every=3) {
  const eligible = mastered && !turn.recent.includes(answer);
  const reverse = eligible && !turn.skip;
  return {
    reverse,
    next: {
      recent: [...turn.recent, answer].slice(-2),
      skip: reverse ? every-1 : eligible ? turn.skip - 1 : turn.skip
    }
  };
}

function guardPictureState(raw) {
  return {
    recent: Array.isArray(raw?.recent) ? raw.recent.filter(x => typeof x === 'string').slice(-2) : [],
    skip: Number.isInteger(raw?.skip) && raw.skip>0 && raw.skip<100 ? raw.skip : 0
  };
}

// 能换图的字使用另一种画法，正确项和干扰项走同一套规则。
function guardReversePicture(word) {
  return word.pictures[1] || word.pictures[0];
}
function guardPictureChoice(button, answer) {
  const picture = guardReversePicture(guardZhByAnswer.get(answer));
  if (picture.startsWith('svg:')) button.innerHTML = guardIllustration(picture.slice(4),true);
  else button.textContent = picture.slice(6);
  button.setAttribute('aria-label', answer);
}

// 同一题库按目标字词记录出题顺序。只存每项最后一次出现，历史长度不超过题库。
// 先排除近期题，再在可用题中安排错题、挑战和常规题。换图、换方向不重置历史。
function guardChineseRotation(history, pool, level, focused) {
  const byAnswer = new Map(pool.map(w => [w.answer,w]));
  const order = [...new Set(Array.isArray(history) ? history.filter(a => byAnswer.has(a)) : [])];
  const positions = new Map(order.map((a,i) => [a,i]));
  const available = pool.filter(w => w.stage <= level || (focused && w.length === 1));
  const windowSize = Math.min(focused ? 10 : 30, available.length);
  const blocked = order.slice(1-windowSize).map(a => byAnswer.get(a));
  const recent = new Set(blocked.map(w => w.answer));
  const allowed = w => !recent.has(w.answer);
  const age = w => positions.get(w.answer) ?? -1;
  const previousIcon = byAnswer.get(order.at(-1))?.pictures[0];
  function choose(entries, preferred, pick) {
    const choices = entries.filter(allowed);
    if (!choices.length) return null;
    const fresh = choices.filter(w => age(w) < 0);
    const candidates = fresh.length ? fresh : choices;
    const sameStage = candidates.filter(preferred);
    const ranked = sameStage.length ? sameStage : candidates;
    const different = ranked.filter(w => w.pictures[0] !== previousIcon);
    const options = different.length ? different : ranked;
    const oldest = Math.min(...options.map(age));
    return pick(options.filter(w => age(w) === oldest));
  }
  return {blocked, available, allowed, choose,
    record: word => [...order.filter(a => a !== word.answer), word.answer]};
}
