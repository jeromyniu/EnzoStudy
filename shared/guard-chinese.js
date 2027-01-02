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

// 首次见到的目标轮流分配起始方向。之后每个目标按稳定 ID 独立推进。
function guardPictureTurn(turn, id, every=2) {
  const known = Object.hasOwn(turn.byId, id);
  const skip = Math.min(known ? turn.byId[id] : turn.firstSkip, every - 1);
  const nextSkip = skip === 0 ? every - 1 : skip - 1;
  return {
    reverse: skip === 0,
    next: {
      firstSkip: known ? turn.firstSkip : nextSkip,
      byId: {...turn.byId, [id]:nextSkip}
    }
  };
}

function guardPictureState(raw) {
  // 旧版 skip 和 recent 无法还原每个目标的方向，首次分配从看图选字开始。
  const valid = n => Number.isInteger(n) && n >= 0 && n < 100;
  const byId = {};
  for (const [id,n] of Object.entries(raw?.byId || {})) {
    if (guardZhById.has(id) && valid(n)) byId[id] = n;
  }
  return {firstSkip:valid(raw?.firstSkip) ? raw.firstSkip : 1, byId};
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
  // 旧单主题扩容后仍至少轮完所有单字，再允许任意字词重复。
  const limit = focused ? Math.max(10, pool.filter(w => w.length === 1).length) : 30;
  const windowSize = Math.min(limit, available.length);
  const blocked = order.slice(1-windowSize).map(a => byAnswer.get(a));
  const recent = new Set(blocked.map(w => w.answer));
  const allowed = w => !recent.has(w.answer);
  const age = w => positions.get(w.answer) ?? -1;
  const previousIcon = byAnswer.get(order.at(-1))?.pictures[0];
  function choose(entries, preferred, pick) {
    const choices = entries.filter(allowed);
    if (!choices.length) return null;
    const fresh = choices.filter(w => age(w) < 0);
    // 满档已遍历全库后，不能让图标和字数偏好把轮尾目标推到下一轮。
    if (!fresh.length && available.length === pool.length && order.length === pool.length) {
      return pick([choices.reduce((a,b) => age(a) < age(b) ? a : b)]);
    }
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
