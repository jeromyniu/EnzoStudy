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
      chinese: GuardLiteracy.restore(),
      spelling: {words: {}, repairs: [], turn: 0}
    };
  }

  const validSkillName = name => typeof name === 'string' && (/^(math\.(add|sub)|en\.(meaning|spelling|qa\.[a-z]+))$/.test(name) ||
    (name.startsWith('zh.') && (name === 'zh.all' || Object.prototype.hasOwnProperty.call(PracticeBank.chineseTopics, name.slice(3)))));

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
    base.chinese = GuardLiteracy.restore(raw.chinese);
    if (raw.qaRotation) base.qaRotation=GuardQa.restore(raw.qaRotation);
    if (raw.skills && typeof raw.skills === 'object') {
      for (const [name, value] of Object.entries(raw.skills)) {
        if (!validSkillName(name)) { recovered = true; continue; }
        const cleaned = AdaptivePractice.restoreSkill(name, value);
        if (!cleaned) { recovered = true; continue; }
        if (cleaned.dropped) recovered = true;
        base.skills[name] = cleaned.state;
      }
    } else if (raw.skills !== undefined) recovered = true;
    if (raw.spelling && typeof raw.spelling === 'object') {
      const words = raw.spelling.words && typeof raw.spelling.words === 'object' ? raw.spelling.words : {};
      for (const [name, value] of Object.entries(words)) {
        if (!PracticeBank.spellingNames.has(name) || !value || typeof value !== 'object') { recovered = true; continue; }
        const length = name.length;
        const level = Number.isInteger(value.level) && value.level >= 0 && value.level <= length ? value.level : 0;
        const clean = Number.isInteger(value.clean) && value.clean >= 0 ? value.clean : 0;
        const error = Number.isInteger(value.error) && value.error >= -1 && value.error < length ? value.error : -1;
        base.spelling.words[name] = {level, clean, error};
      }
      if (Array.isArray(raw.spelling.repairs)) {
        for (const item of raw.spelling.repairs) {
          if (item && PracticeBank.spellingNames.has(item.name) && Number.isInteger(item.due)) base.spelling.repairs.push({name: item.name, due: Math.max(0, item.due)});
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
