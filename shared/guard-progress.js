// 一个浏览器存储区内单标签使用。v1 永不覆盖，v2 快照回读通过后才写启用标记。
const GuardProgress = (() => {
  const STAR='star-guard-chinese-v1', EGG='egg-guard-progress-v1', REVIEW='guard-shared-review-v1';
  const snapshot='guard-progress-v2', marker='guard-progress-active';
  const slots=new Map([[STAR,'star'],['star-guard-meaning-v1','starMeaning'],['star-guard-qa-v1','starQa'],[EGG,'egg'],[REVIEW,'review']]);
  const sessions=new WeakMap();
  const legacy=GuardZhData.legacy;
  const current=Object.fromEntries(GuardZhData.topics.map(t=>[t.id,t.name]));
  const invert = map => new Map(Object.entries(map).map(([id,name])=>[name,id]));
  const legacyTopics=invert(legacy.topics), topics=invert(current);
  const legacyWords=invert(Object.fromEntries(Object.entries(legacy.items).map(([id,w])=>[id,w.text])));
  const legacyKeys=new Map(Object.entries(legacy.items).map(([id,w])=>['zh/'+legacy.topics[w.topicId]+'/'+w.text,id]));
  const byText=new Map(GuardZhData.items.map(w=>[w.text,w.id]));
  const currentKeys=new Map(guardChinesePool.map(w=>[PracticeBank.chineseKey(w.topic,w.answer),w.id]));
  // 未映射的字面量不能暴露给 restore，即便以后新增同名字词。
  function isolateLevels(star,unresolved,known) {
    for (const k of Object.keys(star || {})) {
      if (!/^[一-龥]{1,2}$/.test(k) || known?.has(k)) continue;
      (star.quarantine ||= {})[k]=star[k];
      unresolved.add(k);
      delete star[k];
    }
  }
  const copy = x=>JSON.parse(JSON.stringify(x));
  // 只转换约定字段，英语、口算、未知字段和未匹配原值均保留。
  function convert(slot,raw,mode,unresolved) {
    if (raw==null) return null;
    const value=copy(raw), read=mode==='decode', old=mode==='legacy';
    const unknown = key => {unresolved.add(key);return key;};
    const topic = t=>!t || t==='all' ? t : read ? current[t] || unknown(t) :
      (old?legacyTopics:topics).get(t) || unknown(t);
    const word = t=> read ? guardZhById.get(t)?.answer || unknown(t) :
      (old?legacyWords:byText).get(t) || unknown(t);
    function key(k) {
      if (typeof k!=='string' || !k.startsWith('zh/')) return k;
      if (read) {
        const w=guardZhById.get(k.slice(3));
        return w ? PracticeBank.chineseKey(w.topic,w.answer) : unknown(k);
      }
      const id=(old?legacyKeys:currentKeys).get(k);
      return id ? 'zh/'+id : unknown(k);
    }
    function mapKeys(obj,fn,transform=x=>x) {
      const out=Object.create(null);
      for (const [k,v] of Object.entries(obj)) {
        const target=fn(k);
        if (Object.hasOwn(out,target)) throw Error('存档映射冲突 '+k);
        out[target]=transform(v);
      }
      return out;
    }
    if (slot==='review') {
      if (!Array.isArray(value)) throw Error('错题本结构异常');
      return value.map(([k,v])=>[key(k),v]);
    }
    if (typeof value!=='object' || Array.isArray(value) ||
        (slot==='egg' && value.version!==1) || (slot==='star' && value.version!=null && value.version!==1))
      throw Error('未知进度版本');
    if (value.skills) {
      for (const [name,s] of Object.entries(value.skills)) {
        if (!name.startsWith('zh.') || !s) continue;
        if (s.wrong) s.wrong=mapKeys(s.wrong,key);
        for (const field of ['extraPassed','passedKeys']) if (Array.isArray(s[field])) s[field]=s[field].map(key);
        for (const entry of s.pending || []) if (entry?.key) entry.key=key(entry.key);
      }
      value.skills=mapKeys(value.skills,n=>n.startsWith('zh.')?'zh.'+topic(n.slice(3)):n);
    }
    if (slot==='star') {
      if (value.unlockedByTopic) value.unlockedByTopic=mapKeys(value.unlockedByTopic,topic);
      if (value.pictureTurn?.recent) value.pictureTurn.recent=value.pictureTurn.recent.map(word);
      if (value.rotations) value.rotations=mapKeys(value.rotations,topic,list=>list.map(word));
      if (!read) isolateLevels(value,unresolved,old?legacyWords:byText);
      return mapKeys(value,k=>(read?/^zh\d{6}$/:/^[一-龥]{1,2}$/).test(k)?word(k):k);
    }
    if (value.settings?.topic) value.settings.topic=topic(value.settings.topic);
    const zh=value.chinese;
    if (zh?.levels) zh.levels=mapKeys(zh.levels,word);
    if (zh?.rotations) zh.rotations=mapKeys(zh.rotations,topic,list=>list.map(word));
    if (zh?.turn?.recent) zh.turn.recent=zh.turn.recent.map(word);
    return value;
  }
  // 缺少词义区是正常的旧档。结构损坏时只在内存重建这一区，保留其余快照可读。
  function validMeaning(value) {
    const object=v=>v && typeof v==='object' && !Array.isArray(v);
    if (value==null) return true;
    if (!object(value) || ![0,1].includes(value.level)) return false;
    for (const key of ['regular','stars','pending','recentWords','roundWords'])
      if (key in value && !Array.isArray(value[key])) return false;
    for (const key of ['wrong','reviewByPolicy','retiredWords'])
      if (key in value && !object(value[key])) return false;
    return ['recentWords','roundWords'].every(k=>!value[k] || value[k].every(w=>typeof w==='string')) &&
      ['regular','stars'].every(k=>!value[k] || value[k].every(b=>typeof b==='boolean')) &&
      Object.values(value.reviewByPolicy || {}).every(r=>object(r) && Number.isSafeInteger(r.count) &&
        r.count>=0 && [0,1].includes(r.slot));
  }
  function connect(storage,report=console.warn) {
    const unresolved=new Set();
    let raw, data, writable=false, active=false, reason='';
    const listeners=new Set();
    function onMemoryOnly(fn) {
      if (reason) fn(reason);
      else listeners.add(fn);
      return ()=>listeners.delete(fn);
    }
    function degrade(error) {
      writable=false;
      reason=error.name==='QuotaExceededError' ? '存储空间不足' : error.message || '存储不可用';
      report('进度只在当前页面保留',reason);
      for (const fn of listeners) fn(reason);
      listeners.clear();
    }
    try {
      const flag=storage.getItem(marker);
      if (flag!=null && flag!=='2') throw Error('未知存档版本');
      active=flag==='2';
      if (active) {
        raw=storage.getItem(snapshot);
        data=JSON.parse(raw);
        if (data?.version!==2 || !data.records) throw Error('新版快照无效');
        // 兼容早期 v2 快照中仍放在顶层的未知字面量。
        isolateLevels(data.records.star,unresolved);
      } else {
        const records={};
        for (const [name,slot] of slots) {
          const input=JSON.parse(storage.getItem(name) ?? 'null');
          records[slot]=convert(slot,input,'legacy',unresolved);
        }
        data={version:2,records};
      }
      const qa=data.records.starQa;
      const object=v=>v && typeof v==='object' && !Array.isArray(v);
      if (qa!=null && (!object(qa) || !object(qa.skills) || !object(qa.qaRotation))) {
        data.records.starQa=null;
        degrade(Error('星球问答进度格式异常'));
      } else if (!validMeaning(data.records.starMeaning)) {
        data.records.starMeaning=null;
        degrade(Error('星球词义进度格式异常'));
      } else writable=true;
      if (writable && !active) {
        raw=JSON.stringify(data);
        storage.setItem(snapshot,raw);
        if (storage.getItem(snapshot)!==raw) throw Error('迁移回读失败');
        storage.setItem(marker,'2');
        active=true;
      }
    } catch (error) {
      degrade(error);
      data=null;
    }
    const memory=new Map();
    function getItem(name) {
      if (memory.has(name)) return memory.get(name);
      if (!slots.has(name) || !data) return storage.getItem(name);
      const item=data.records[slots.get(name)];
      return item==null ? null : JSON.stringify(convert(slots.get(name),item,'decode',unresolved));
    }
    function setItem(name,text) {
      const slot=slots.get(name);
      if (!slot) throw Error('不支持的进度键');
      if (!writable) {memory.set(name,text);return;}
      try {
        if (storage.getItem(snapshot)!==raw) throw Error('其他页面已更新进度，请重新打开');
        const value=convert(slot,JSON.parse(text),'encode',unresolved);
        if (slot==='star' && data.records.star?.quarantine)
          value.quarantine={...data.records.star.quarantine,...value.quarantine};
        const next={...data,records:{...data.records,[slot]:value}};
        const json=JSON.stringify(next);
        storage.setItem(snapshot,json);
        data=next;
        raw=json;
      } catch (error) {
        memory.set(name,text);
        degrade(error);
      }
    }
    if (unresolved.size) report('未映射的旧记录仍保留在原档',Array.from(unresolved));
    return {getItem,setItem,onMemoryOnly,get reason(){return reason;},get persistent(){return writable;},unresolved};
  }
  function open(win) {
    if (!sessions.has(win)) {
      let storage;
      try {storage=win.localStorage;} catch {}
      sessions.set(win,connect(storage || {getItem:()=>null,setItem(){throw Error('存储不可用');}}));
    }
    return sessions.get(win);
  }
  return {open,connect,marker,snapshot};
})();
