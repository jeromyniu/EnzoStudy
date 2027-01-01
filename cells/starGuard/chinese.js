// 只在首次读取星球旧档时按原 75% 门槛还原档位。之后与恐龙蛋共用升降档规则。
function restoreStarChinese(saved) {
  const chinese = GuardLiteracy.restore({levels:saved, rotations:saved.rotations, turn:saved.pictureTurn});
  const profile = {chinese, skills:{}};
  for (const scope of ['all', ...Object.keys(guardChineseTopics)]) {
    const skill = 'zh.' + scope;
    const previous = AdaptivePractice.restoreSkill(skill, saved.skills?.[skill]);
    if (previous) {
      profile.skills[skill] = previous.state;
      continue;
    }
    if (saved.skills) continue;
    const pool = PracticeBank.chinesePoolFor(scope === 'all' ? '' : scope);
    if (!pool.some(w => w.answer in saved) && !Number.isInteger(saved.unlockedByTopic?.[scope])) continue;
    const state = AdaptivePractice.skillState(profile,skill);
    const old = saved.unlockedByTopic?.[scope];
    if (pool.some(w => w.stage === old)) state.level = old;
    while (AdaptivePractice.hasNextLevel(skill,state.level)) {
      const beyond = pool.some(w => w.stage > state.level && w.answer in saved);
      const required = pool.filter(w => w.stage === state.level && !(beyond && w.extra));
      if (required.filter(w => chinese.levels[w.answer]).length < required.length * .75) break;
      state.level=AdaptivePractice.nextLevel(skill,state.level);
    }
    const passed = pool.filter(w => chinese.levels[w.answer]);
    const keys = words => words.map(w => PracticeBank.chineseKey(w.topic,w.answer));
    state.extraPassed = keys(passed.filter(w => w.extra));
    if (AdaptivePractice.smallPool(skill,state.level))
      state.passedKeys = keys(passed.filter(w => w.stage === state.level));
    if (state.level >= 2 && pool.some(w => w.extra && !chinese.levels[w.answer])) state.reviewSlot = 1;
  }
  return profile;
}

function guardChinesePractice({win, progressStorage, review = [], reviewStore, topic = '', rng = Math.random, policyId='default', policies={}} = {}) {
  const key = 'star-guard-chinese-v1';
  const skill = 'zh.' + (Object.hasOwn(guardChineseTopics, topic) ? topic : 'all');
  let saved;
  try { saved = JSON.parse((progressStorage || win.localStorage).getItem(key)); } catch {}
  const profile = restoreStarChinese(saved && typeof saved === 'object' ? saved : {});
  const {chinese, skills} = profile;
  const state = AdaptivePractice.skillState(profile,skill);
  const engine = GuardLiteracy.create({rng, fourChoices:true,policyId,policies});
  if (!reviewStore) {
    const prompts = new Set(review);
    const pool = PracticeBank.chinesePoolFor(skill === 'zh.all' ? '' : topic);
    for (const w of pool) if (prompts.has(GuardReviewStore.promptFor(w)))
      AdaptivePractice.recordWrong(state,PracticeBank.chineseKey(w.topic,w.answer));
  }
  function save() {
    // 保留旧档的逐字字段和轮换顺序，不读取或写入恐龙蛋进度。
    const data = {...chinese.levels, rotations:chinese.rotations, pictureTurn:chinese.turn, skills};
    try { (progressStorage || win.localStorage).setItem(key,JSON.stringify(data)); } catch {}
  }
  const session=GuardLiteracy.open({gameId:'starGuard',profile,skill,engine,save});
  let first = true;
  return () => {
    reviewStore?.syncSkill(skill,state);
    if (first && Object.keys(state.wrong).length) state.reviewSlot = 1;
    first = false;
    const card=session.next();
    const {task,attemptId}=card;
    session.shown(attemptId);
    const {answer, reverse, instruction, item, mastered} = card;
    const prompt = GuardReviewStore.promptFor(item);
    const symbols = card.options.map(o => o.value);
    return [{
      kind:'看图识字词', chinese:true, reverse, icon:card.prompt.icon, prompt, solution:answer,
      skill, level:task.level, challenge:task.purpose === 'challenge',
      reportPrompt:reverse ? '选图 ' + answer : prompt.startsWith('识字/') ? '字 ' + item.icon : prompt,
      illustrated:!reverse && item.extra && (mastered || answer === '田'), symbols, labels:symbols,
      instruction, hint:card.solution, describe:value => value,
      judge:value => value === answer ? 'hit' : 'retry',
      mistake(value) {
        const option=card.options.find(o=>o.value===value);
        if (option) session.submit(attemptId,{type:'choose',optionId:option.optionId});
        else session.hint(attemptId);
      },
      cancel:()=>session.cancel(attemptId),
      timeout:at=>session.submit(attemptId,{type:'timeout',at}),
      settle(clean) {
        if (!clean && !task.first) session.hint(attemptId);
        const option=card.options.find(o=>o.value===answer);
        session.submit(attemptId,{type:'choose',optionId:option.optionId});
      }
    }];
  };
}
