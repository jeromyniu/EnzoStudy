// 英语词义专项、英语综合和跨科混合共用轮换记录。题型编排仍由各游戏负责。
const GuardMeaning = (() => {
  const Bank=PracticeBank, A=AdaptivePractice, skill='en.meaning';
  const keyOf=name=>skill+'/'+name;
  const conflicts=new Map(Bank.words.map(([name])=>[name,new Set([name])]));
  for (const [a,b] of GuardEnglishWords.conflicts) {
    conflicts.get(a).add(b);
    conflicts.get(b).add(a);
  }

  // 基础档三个跨类选项，进阶档一个同类、两个跨类。构建已验证有解。
  function optionsFor(word,level,rng) {
    const category=Bank.categoryOf(word[0]);
    const same=level ? Bank.shuffle(Bank.byCategory.get(category).slice(),rng) : [];
    const other=Bank.shuffle(Bank.words.filter(w=>Bank.categoryOf(w[0])!==category),rng);
    const picked=[word];
    function fill() {
      if (picked.length===4) return true;
      for (const candidate of level && picked.length===1 ? same : other) {
        if (picked.some(([w])=>conflicts.get(w).has(candidate[0]))) continue;
        picked.push(candidate);
        if (fill()) return true;
        picked.pop();
      }
      return false;
    }
    if (!fill()) throw Error('词义题无法组成四选一 '+word[0]);
    return Bank.shuffle(picked,rng).map(([value,picture,label])=>({value,picture,label}));
  }

  function create(scenario,rng=Math.random) {
    const policyId=GuardScenario.resolve({subject:'en',scenario});
    const rules=LiteracyPolicy.resolve(policyId).plan({});
    const reviewCounts=new WeakMap();
    let started=false;
    function plan(profile) {
      const state=A.skillState(profile,skill);
      if (!started) {
        started=true;
        if (Object.keys(state.wrong).length) A.offerReview(state,policyId,true);
      }
      const avoidKeys=(state.recentWords || []).map(keyOf);
      const task=A.plan(profile,skill,rng,{policyId,reviewCounts,avoidKeys,rules});
      return {...task,rules};
    }
    function draw(task,profile) {
      const state=A.skillState(profile,skill);
      const recent=state.recentWords ||= [];
      const seen=state.roundWords ||= [];
      if (seen.length>=Bank.words.length) seen.length=0;
      let word=task.key && Bank.wordMap.get(task.key.slice(skill.length+1));
      if (!word || recent.includes(word[0])) {
        const blocked=new Set(recent), used=new Set(seen);
        const available=Bank.words.filter(([name])=>!blocked.has(name));
        const fresh=available.filter(([name])=>!used.has(name));
        word=Bank.pick(fresh.length ? fresh : available,rng);
      }
      const [name,icon,zh]=word;
      const options=optionsFor(word,task.level,rng);
      if (!seen.includes(name)) seen.push(name);
      recent.push(name);
      if (recent.length>Math.min(29,Bank.words.length-1)) recent.shift();
      return {
        kind:'meaning',key:keyOf(name),prompt:name,answer:name,options,
        speech:{text:name,lang:'en-US',rate:0.9},instruction:'选出单词的意思',
        hint:{text:icon+' 的首字母是 '+name[0].toUpperCase(),picture:icon},
        solution:name+' '+icon+' '+zh,explain:name+' 是「'+zh+'」'
      };
    }
    function recordFirst(profile,task,card,first) {
      if (task.first || task.end) return;
      const rank=profile.skills[skill].wrong[card.key];
      if (task.reason==='review' && rank) reviewCounts.set(rank,(reviewCounts.get(rank)||0)+1);
      A.record(profile,skill,task,{type:'first',first,key:card.key});
    }
    return {plan,draw,recordFirst};
  }
  return {create,skill};
})();
