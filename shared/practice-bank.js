// 恐龙蛋保卫战与星球保卫战共用的只读题库数据与纯生成器。不含界面、存档或战斗逻辑。
const PracticeBank = (() => {
  'use strict';
  const words = GuardEnglishWords.items.map(w=>[w.word,w.icon,w.meaning]);
  const chineseTopics = guardChineseTopics;
  const chineseConflicts = guardChineseConflicts;
  const qaRows = GuardEnglishQa;

  const wordMap = new Map(words.map(word => [word[0], word]));
  const spellingWords = words.filter((_,i)=>GuardEnglishWords.items[i].availableTypes.includes('spelling'));
  const spellingNames = new Set(spellingWords.map(([name])=>name));
  const categories = new Map(GuardEnglishWords.items.map(w=>[w.word,w.category]));
  function categoryOf(name) { return categories.get(name) || 'other'; }
  const byCategory = new Map();
  for (const word of words) {
    const category = categoryOf(word[0]);
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category).push(word);
  }

  function shuffle(list, rng = Math.random) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function pick(list, rng = Math.random) {
    return list[Math.floor(rng() * list.length)];
  }

  // 语文：与星球保卫战相同的主题、层次与图义冲突表。
  const chinesePool = guardChinesePool;
  const extraChineseKeys = new Set(chinesePool.filter(item => item.extra)
    .map(item => chineseKey(item.topic, item.answer)));
  function chinesePoolFor(topic) {
    // 起步层只属于全主题。单主题要把这些字放回基础层，避免空池回退到整套高难题。
    if (!topic) return chinesePool;
    return chinesePool.filter(item => item.topic === topic)
      .map(item => {
        // 身体专项合并两组单字，保留原有词语档号和全主题分层。
        if (item.topicId === 't003' && item.length === 1) return {...item, stage: 1};
        return item.stage === -1 ? {...item, stage: 0} : item;
      });
  }
  function chineseKey(topic, answer) {
    return 'zh/' + topic + '/' + answer;
  }

  // 英语问答按能力组归并：介词 17 组共用 prep 能力。
  function qaPrefix(id) { return id.replace(/\d+$/, ''); }
  function qaSkillOf(id) {
    const prefix = qaPrefix(id);
    return prefix.startsWith('prep') ? 'qa.prep' : 'qa.' + prefix;
  }
  const qaSkills = ['obj', 'yn', 'num', 'col', 'animal', 'use', 'weather', 'pos', 'prep', 'noun', 'form', 'same'];
  // 只有存在内容对应进阶题的能力组开放 1 档。未配对进阶题暂不抽。
  const qaStar = {num: 'advCount', prep: 'advOrder', pos: 'advOrder'};
  function qaSkillName(skill) { return String(skill).replace(/^(?:en\.)?qa\./, ''); }
  function qaRowsFor(skill, level) {
    const base = qaSkillName(skill);
    if (level === 0) return qaRows.filter(row => qaSkillOf(row[0]) === 'qa.' + base);
    const advance = qaStar[base];
    return advance ? qaRows.filter(row => qaPrefix(row[0]) === advance) : [];
  }
  function qaStarAvailable(skill) {
    return Boolean(qaStar[qaSkillName(skill)]);
  }
  function qaKey(id) { return 'en.qa/' + id; }
  function qaPrompt(row) {
    return (row[2] > 1 ? row[2] + ' × ' + row[1] : row[1]) + ' · ' + row[3];
  }

  return {
    words, wordMap, spellingWords, spellingNames, categoryOf, byCategory,
    chineseTopics, chineseConflicts, chinesePool, chinesePoolFor, chineseKey,
    isExtraChineseKey:key => extraChineseKeys.has(key),
    qaRows, qaSkills, qaRowsFor, qaStarAvailable, qaSkillName, qaKey, qaPrompt,
    shuffle, pick, mathPool: GameMath.mathPool, mathText: GameMath.mathText, mathKey: GameMath.mathKey
  };
})();
