// 恐龙蛋保卫战存档：独立主键 egg-guard-progress-v1。逐项校验，坏字段局部回退，未知版本只读。
const EggGuardProfile = (() => {
  'use strict';
  const KEY = 'egg-guard-progress-v1';
  const VERSION = 1;

  function emptySkill() { return AdaptivePractice.emptySkill(); }

  function defaults() {
    return {
      version: VERSION,
      settings: {mode: 'math', englishFocus: 'all', topic: ''},
      skills: {},
      spelling: {words: {}, repairs: [], turn: 0}
    };
  }

  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const boolArray = (value, max) => Array.isArray(value) && value.length <= max && value.every(item => typeof item === 'boolean');
  const validSkillName = name => typeof name === 'string' && (/^(math\.(add|sub)|en\.(meaning|spelling|qa\.[a-z]+))$/.test(name) ||
    (name.startsWith('zh.') && (name === 'zh.all' || Object.prototype.hasOwnProperty.call(PracticeBank.chineseTopics, name.slice(3)))));

  function cleanSkill(name, raw) {
    const state = emptySkill();
    if (!raw || typeof raw !== 'object') return null;
    // 新旧口算存档均只读取错题历史，避免旧档位和未完成的挑战影响新局。
    if (name.startsWith('math.')) raw = {...emptySkill(), level:AdaptivePractice.initialLevel(name), ...mathHistory(raw)};
    state.level = AdaptivePractice.initialLevel(name);
    let dropped = false;
    let kept = false;
    if (Number.isInteger(raw.level) && raw.level >= -1 && raw.level <= 4) { state.level = raw.level; kept = true; } else dropped = true;
    if (boolArray(raw.regular, 5)) { state.regular = raw.regular.slice(); kept = true; } else dropped = true;
    if (boolArray(raw.stars, 3)) { state.stars = raw.stars.slice(); kept = true; } else if (raw.stars !== undefined) dropped = true;
    if (raw.gap === null || (Number.isInteger(raw.gap) && raw.gap >= 0)) state.gap = raw.gap; else if (raw.gap !== undefined) dropped = true;
    state.upgraded = raw.upgraded === true;
    if (Number.isInteger(raw.upCount) && raw.upCount >= 0) state.upCount = raw.upCount;
    if (Number.isInteger(raw.reviewCount) && raw.reviewCount >= 0) state.reviewCount = raw.reviewCount;
    if (raw.reviewSlot === 0 || raw.reviewSlot === 1) state.reviewSlot = raw.reviewSlot;
    if (raw.trial && Number.isInteger(raw.trial.left) && raw.trial.left >= 0 && raw.trial.left <= 2) state.trial = {left: raw.trial.left};
    if (Array.isArray(raw.pending)) {
      for (const entry of raw.pending) {
        if (!entry || typeof entry !== 'object') { dropped = true; continue; }
        if (!['support', 'verify', 'upgrade', 'review', 'star'].includes(entry.kind)) { dropped = true; continue; }
        const clean = {...entry, active: false};
        if (entry.kind === 'review' && typeof entry.key !== 'string') { dropped = true; continue; }
        if (entry.level !== undefined && !Number.isInteger(entry.level)) { dropped = true; continue; }
        state.pending.push(clean);
      }
    }
    if (name === 'zh.身体' && state.level === 0) {
      // 旧档的进阶单字并入起步池，原星标不能作为双字词挑战的成绩。
      state.level = AdaptivePractice.initialLevel(name);
      state.regular = [];
      state.stars = [];
      state.trial = null;
      state.gap = null;
      state.pending = state.pending.filter(entry => !entry.trial && entry.kind !== 'verify');
    }
    if (name.startsWith('zh.') && Array.isArray(raw.extraPassed)) {
      const topic = name === 'zh.all' ? '' : name.slice(3);
      state.extraPassed = PracticeBank.chinesePoolFor(topic).filter(item => item.extra)
        .map(item => PracticeBank.chineseKey(item.topic, item.answer)).filter(key => raw.extraPassed.includes(key));
    }
    const pool = AdaptivePractice.smallPool(name, state.level);
    if (pool) {
      state.upgraded = false;
      state.pending = state.pending.filter(entry => entry.kind !== 'upgrade');
      if (Array.isArray(raw.passedKeys)) state.passedKeys = pool.filter(key => raw.passedKeys.includes(key));
    }
    if (raw.wrong && typeof raw.wrong === 'object') {
      for (const [key, value] of Object.entries(raw.wrong)) {
        if (typeof key !== 'string' || !value || typeof value !== 'object') { dropped = true; continue; }
        const weight = Number.isInteger(value.weight) ? Math.max(0, Math.min(9, value.weight)) : 1;
        const seq = Number.isInteger(value.seq) ? value.seq : 0;
        state.wrong[key] = {weight, seq};
      }
    }
    state.seq = Number.isInteger(raw.seq) && raw.seq >= 0 ? raw.seq : 0;
    // 整个能力条目没有任何有效字段时视为损坏项丢弃，避免用空档占据能力表。
    return kept ? {state, dropped} : null;
  }

  function load(storage) {
    const base = defaults();
    let raw = null;
    try { raw = storage ? JSON.parse(storage.getItem(KEY)) : null; } catch { raw = null; }
    if (!raw || typeof raw !== 'object') return {profile: base, readOnly: false, recovered: false};
    if (raw.version !== VERSION) {
      // 未知新版本只读：沿用内存默认值，不回写覆盖磁盘。
      return {profile: base, readOnly: true, recovered: false};
    }
    let recovered = false;
    if (raw.settings && typeof raw.settings === 'object') {
      const {mode, englishFocus, topic} = raw.settings;
      if (['math', 'english', 'chinese', 'mixed'].includes(mode)) base.settings.mode = mode; else recovered = true;
      if (['all', 'meaning', 'spelling', 'qa'].includes(englishFocus)) base.settings.englishFocus = englishFocus; else recovered = true;
      if (typeof topic === 'string' && (topic === '' || Object.prototype.hasOwnProperty.call(PracticeBank.chineseTopics, topic))) base.settings.topic = topic; else recovered = true;
    }
    if (raw.skills && typeof raw.skills === 'object') {
      for (const [name, value] of Object.entries(raw.skills)) {
        if (!validSkillName(name)) { recovered = true; continue; }
        const cleaned = cleanSkill(name, value);
        if (!cleaned) { recovered = true; continue; }
        if (cleaned.dropped) recovered = true;
        base.skills[name] = cleaned.state;
      }
    } else if (raw.skills !== undefined) recovered = true;
    if (raw.spelling && typeof raw.spelling === 'object') {
      const words = raw.spelling.words && typeof raw.spelling.words === 'object' ? raw.spelling.words : {};
      for (const [name, value] of Object.entries(words)) {
        if (!PracticeBank.wordMap.has(name) || !value || typeof value !== 'object') { recovered = true; continue; }
        const length = name.length;
        const level = Number.isInteger(value.level) && value.level >= 0 && value.level <= length ? value.level : 0;
        const clean = Number.isInteger(value.clean) && value.clean >= 0 ? value.clean : 0;
        const error = Number.isInteger(value.error) && value.error >= -1 && value.error < length ? value.error : -1;
        base.spelling.words[name] = {level, clean, error};
      }
      if (Array.isArray(raw.spelling.repairs)) {
        for (const item of raw.spelling.repairs) {
          if (item && PracticeBank.wordMap.has(item.name) && Number.isInteger(item.due)) base.spelling.repairs.push({name: item.name, due: Math.max(0, item.due)});
          else recovered = true;
        }
      }
      if (Number.isInteger(raw.spelling.turn) && raw.spelling.turn >= 0) base.spelling.turn = raw.spelling.turn;
    }
    return {profile: base, readOnly: false, recovered};
  }

  function mathHistory({wrong, seq}) {
    return {wrong, seq};
  }

  function save(storage, profile) {
    if (!storage) return false;
    try {
      const skills = {...profile.skills};
      for (const name of ['math.add', 'math.sub']) {
        if (skills[name]) skills[name] = mathHistory(skills[name]);
      }
      storage.setItem(KEY, JSON.stringify({...profile, skills}));
      return true;
    } catch {
      return false;
    }
  }

  return {KEY, VERSION, defaults, load, save, emptySkill};
})();
