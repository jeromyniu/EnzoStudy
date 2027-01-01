// 比较两个游戏的真实问答题源，随机数只供问答使用，不计战斗动画。
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const ctx=vm.createContext({console});
const load=path=>vm.runInContext(fs.readFileSync(__dirname+'/../'+path,'utf8'),ctx,{filename:path});
load('config/cells.js');
load('shared/exercise-batch.js');
for (const file of vm.runInContext('CELL_CONFIG.starGuard.sharedDependencies',ctx)) load('shared/'+file);
for (const file of ['starGuard/english','starGuard/chinese','starGuard/qa','starGuard/questions','eggGuard/deck','eggGuard/profile'])
  load('cells/'+file+'.js');
const [B,P,R,A,D,E,star]=vm.runInContext(
  '[PracticeBank,GuardProgress,GuardReviewStore,AdaptivePractice,EggGuardDeck,EggGuardProfile,guardDecks[1]]',ctx);
function disk() {
  const map=new Map();
  return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
}
function trace(isStar,clean) {
  let seed=773,store,review,draw,deck,profile,schedule;
  const rng=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const storage=disk(), rows=[], seen=new Set(), groups=new Set();
  for (let i=0;i<(clean?1200:500);i++) {
    if (i%(clean?17:7)===0) {
      store=P.connect(storage);
      review=R.open({},store);
      if (isStar) draw=star.create({focus:'qa',rng,progressStorage:store,reviewStore:review});
      else {
        profile=E.load(store).profile;
        A.beginRun(profile);
        deck=D.create({rng});
        schedule=deck.createSchedule({mode:'english',englishFocus:'qa'},profile);
      }
    }
    const hit=clean || i%4!==0, cancel=!clean && i%13===6;
    let skill,key,level,reason,challenge,options,correct;
    if (isStar) {
      const [card]=draw();
      ({skill,level,reason,challenge,correctKey:correct}=card);
      key=R.keyFor(card.prompt);
      options=Array.from(card.symbols);
      if (cancel) card.cancel();
      else {
        if (!hit) card.mistake();
        card.settle(hit);
        review.record(key,hit);
      }
    } else {
      skill=schedule.next();
      review.syncSkill(skill,A.skillState(profile,skill));
      const task=deck.plan(profile,skill),card=deck.draw(task,profile);
      ({key,level,reason,answer:correct}=card);
      challenge=task.purpose==='challenge';
      options=Array.from(card.options,o=>o.value);
      if (cancel) A.release(profile,skill,task);
      else {
        deck.recordFirst(profile,task,card,hit?'independent':'difficult');
        review.record(key,hit);
        A.record(profile,skill,task,{type:'end',end:hit?'independent':'corrected'});
      }
      assert(E.save(store,profile));
    }
    const records=JSON.parse(storage.getItem('guard-progress-v2')).records;
    const state=(isStar?records.starQa:records.egg).skills[skill];
    if (clean) {
      groups.add(skill);
      if ((i+1)%12===0) { assert.equal(groups.size,12); groups.clear(); }
      if (i<12) assert.equal(level,0);
    }
    assert.notEqual(rows.at(-1)?.key,key);
    seen.add(key);
    rows.push({skill,key,level,reason,challenge,options,correct,levelAfter:state.level,regular:state.regular});
  }
  if (clean) assert.equal(seen.size,B.qaRows.length);
  else assert(rows.some(r=>r.reason==='review') && rows.some(r=>r.reason==='starRepair'));
  return rows;
}
for (const clean of [true,false]) {
  const a=trace(true,clean), b=trace(false,clean);
  a.forEach((row,i)=>assert.deepEqual(row,b[i],'第 '+(i+1)+' 题'));
  console.log('双端问答逐题一致',a.length,'题，覆盖',new Set(a.map(r=>r.key)).size,'题');
}

// 星球首错，守蛋复习消错。双方的窗口与轮换都不能相互覆盖。
{
  const storage=disk(), store=P.connect(storage), review=R.open({},store);
  const records=()=>JSON.parse(storage.getItem('guard-progress-v2')).records;
  const [card]=star.create({focus:'qa',rng:()=>0,progressStorage:store,reviewStore:review})();
  const key=R.keyFor(card.prompt), skill=card.skill;
  card.mistake(); card.settle(false); review.record(key,false);
  const before=records().starQa;
  const profile=E.load(store).profile, deck=D.create({rng:()=>0.8});
  review.syncSkill(skill,A.skillState(profile,skill));
  const task=deck.plan(profile,skill), egg=deck.draw(task,profile);
  assert.equal(task.reason,'review');
  assert.equal(egg.key,key);
  deck.recordFirst(profile,task,egg,'independent');
  review.record(key,true);
  A.record(profile,skill,task,{type:'end',end:'independent'});
  assert(E.save(store,profile));
  assert.deepEqual(records().starQa,before);
  assert.equal(review.starQueue().length,0);
  const after=records().egg;
  const next=star.create({focus:'qa',rng:()=>0,progressStorage:store,reviewStore:review});
  for (let i=0;i<24;i++) {
    const [c]=next();
    assert.notEqual(c.reason,'review');
    c.settle(true);
  }
  assert.deepEqual(records().egg,after);
  const saved=records();
  saved.starQa=[];
  const bad=JSON.stringify(saved);
  storage.setItem('guard-progress-v2',bad);
  const safe=P.connect(storage,()=>{});
  assert.equal(safe.persistent,false);
  star.create({focus:'qa',progressStorage:safe})()[0].timeout();
  assert.equal(storage.getItem('guard-progress-v2'),bad);
  console.log('问答跨游戏消错、进度隔离与坏档保护通过');
}

// 进阶常规 → 基础错题复习 → 进阶常规，随后应补一题未见基础题。
const Q=vm.runInContext('GuardQa',ctx);
{
  const p=E.defaults(), skill='en.qa.obj', state=A.skillState(p,skill), engine=Q.create(()=>0);
  state.level=1;
  function answer(reason) {
    const task=engine.plan(p,skill);
    assert.equal(task.reason,reason);
    const card=engine.draw(task,p);
    engine.recordFirst(p,task,card,'independent');
    A.record(p,skill,task,{type:'end',end:'independent'});
    return card.key;
  }
  answer('normal');
  A.recordWrong(state,'en.qa/obj01');
  state.reviewSlot=1;
  assert.equal(answer('review'),'en.qa/obj01');
  assert.equal(p.qaRotation.obj.regular,1);
  answer('normal');
  assert.equal(p.qaRotation.obj.regular,2);
  // 模拟未来常规任务附带进阶小池的指定题号。
  const plan=A.plan;
  A.plan=(...args)=>({...plan(...args),key:'en.qa/advStory01'});
  let recap;
  try { recap=engine.plan(p,skill); } finally { A.plan=plan; }
  assert.equal(recap.reason,'recap');
  assert.equal(recap.entryId,'regular');
  assert(!Object.hasOwn(recap,'key'));
  const card=engine.draw(recap,p);
  assert.match(card.key,/^en\.qa\/obj/);
  assert.notEqual(card.key,'en.qa/obj01');
  assert.equal(p.qaRotation.obj.regular,0);
}
// 旧待办不能绕过目标冷却，冷却到期后仍可执行。
{
  const p=E.defaults(), skill='en.qa.noun', state=A.skillState(p,skill), engine=Q.create(()=>0);
  const key=engine.draw(engine.plan(p,skill),p).key;
  state.pending.push({kind:'support',level:0,key,id:17,active:false});
  for (let i=0;i<8;i++) assert.notEqual(engine.draw(engine.plan(p,skill),p).key,key);
  assert.equal(engine.plan(p,skill).entryId,17);
}

// 每题刷新，核对真实存档里的轮次、跨轮冷却、完成标志和计数。
{
  const storage=disk(), skill='en.qa.noun', size=B.qaRowsFor(skill,0).length;
  const recent=[], groups=[], seen=new Set();
  for (let i=0;i<size*3;i++) {
    const p=E.load(storage).profile, engine=Q.create(()=>0.25);
    const group=engine.next(p);
    assert(!groups.slice(-8).includes(group));
    groups.push(group);
    if (groups.length%12===0) assert.equal(new Set(groups.slice(-12)).size,12);
    const card=engine.draw(engine.plan(p,skill),p);
    assert(!recent.slice(-8).includes(card.key));
    recent.push(card.key);
    if (i%size===0) seen.clear();
    assert(!seen.has(card.key));
    seen.add(card.key);
    assert(E.save(storage,p));
    const {noun}=E.load(storage).profile.qaRotation;
    assert.deepEqual(Array.from(noun.used),[...seen]);
    assert.deepEqual(Array.from(noun.recent),recent.slice(-8));
    assert.equal(noun.completed,i>=size-1);
    assert.equal(noun.regular,0);
  }
}
// 老题面键、已存在的新键、未知记录可共存，迁移后不复活已清错题。
for (const source of ['star-guard-review-v1','guard-shared-review-v1']) {
  const key='en.qa/advStory03', prompt='听问答 advStory03 · 1 × duck duck fish · One duck leaves. How many animals now?';
  const storage=disk(), shared=source==='guard-shared-review-v1';
  const raw=JSON.stringify(shared?[[prompt,{weight:3}],[key,{weight:1}],['unmapped',{weight:4}]]:[[prompt,3]]);
  storage.setItem(source,raw);
  const review=R.open({},P.connect(storage));
  assert.equal(new Map(review.starQueue()).get(prompt),3);
  const rows=new Map(JSON.parse(storage.getItem(P.snapshot)).records.review);
  assert.equal(rows.get(key).weight,3);
  assert(!rows.has(prompt));
  if (shared) assert.equal(rows.get('unmapped').weight,4);
  review.record(key,true);
  assert.equal(R.open({},P.connect(storage)).starQueue().length,0);
  assert.equal(storage.getItem(source),raw);
}
{
  const storage=disk(),skill='en.qa.obj',key='en.qa/advStory03';
  const old={...A.emptySkill(),level:1,regular:[true,false,true],stars:[true,false],gap:2,
    wrong:{[key]:{weight:3,seq:7}},pending:[{kind:'review',id:8,key,level:1,active:true}],seq:8};
  storage.setItem(E.KEY,JSON.stringify({version:1,skills:{[skill]:old}}));
  const store=P.connect(storage), profile=E.load(store).profile, state=profile.skills[skill];
  for (const field of ['level','regular','stars','gap','wrong','pending']) {
    const expected=field==='pending'?[{...old.pending[0],active:false}]:old[field];
    assert.equal(JSON.stringify(state[field]),JSON.stringify(expected));
  }
  const review=R.open({},store),deck=D.create();
  review.syncSkill(skill,state);
  const task=deck.plan(profile,skill);
  assert.equal(task.entryId,8);
  assert.equal(task.reason,'review');
  assert.equal(deck.draw(task,profile).key,key);
}
console.log('回顾计数、冷却待办、刷新轮换和旧问答存档通过');

// 英语综合 → 跨科混合 → 英语综合。固定问答随机数，其他题型按真实入口各自编排。
function interleaved(isStar) {
  const storage=disk(), history=D.createHistory(), rng=()=>0.41, trace=[];
  const decks=vm.runInContext('guardDecks',ctx);
  let profile;
  for (const [mode,n] of [['english',30],['mixed',24],['english',120]]) {
    const store=P.connect(storage),review=R.open({},store);
    profile=E.load(store).profile;
    A.beginRun(profile);
    const deck=D.create({rng,history,meaningScenario:mode});
    const schedule=deck.createSchedule({mode,englishFocus:'all'},profile);
    const draw=isStar && decks[mode==='english'?1:3].create({focus:'all',rng,progressStorage:store,reviewStore:review});
    const snapshot=()=>isStar ? store.getItem('star-guard-qa-v1') : JSON.stringify({
      rotation:profile.qaRotation,skills:Object.entries(profile.skills).filter(([k])=>k.startsWith('en.qa.'))});
    const total=trace.length;
    for (let i=0;i<n;i++) {
      const before=snapshot();
      let row;
      if (isStar) {
        const [card]=draw();
        if (card.qa) row=[card.skill,R.keyFor(card.prompt),card.reason,card.level];
        card.settle?.(true);
        if (card.holes) card.complete(true,'');
      } else {
        const skill=schedule.next();
        if (skill.startsWith('en.qa.')) review.syncSkill(skill,A.skillState(profile,skill));
        const task=deck.plan(profile,skill),card=deck.draw(task,profile);
        if (card.kind==='qa') row=[skill,card.key,task.reason,task.level];
        deck.recordFirst(profile,task,card,'independent');
        A.record(profile,skill,task,{type:'end',end:'independent'});
        assert(E.save(store,profile));
      }
      if (!row) assert.equal(snapshot(),before);
      else {
        const state=(isStar?JSON.parse(snapshot()):profile).skills[row[0]];
        trace.push([...row,state.reviewCount,state.reviewSlot]);
      }
    }
    assert.equal(trace.length-total,mode==='mixed'?0:n/3);
  }
  assert.equal(new Set(trace.slice(0,12).map(row=>row[0])).size,12);
  assert(trace.some(row=>row.at(-1)===1));
  return trace;
}
assert.deepEqual(interleaved(true),interleaved(false));
console.log('英语综合、跨科混合交错，双端问答序列及复习计数一致');

// 旧版曾在已升档的位置组复习故事题。迁移后只在认物组解锁时调度它。
{
  const key='en.qa/advStory03', storage=disk();
  const pos={...A.emptySkill(),level:1,wrong:{[key]:{weight:4,seq:1}}};
  storage.setItem(E.KEY,JSON.stringify({version:1,skills:{'en.qa.pos':pos}}));
  const store=P.connect(storage),review=R.open({},store),p=E.load(store).profile;
  const engine=Q.create(()=>0);
  for (const skill of ['en.qa.pos','en.qa.obj']) {
    review.syncSkill(skill,A.skillState(p,skill));
    assert.notEqual(engine.plan(p,skill).key,key);
  }
  p.skills['en.qa.obj'].level=1;
  const task=engine.plan(p,'en.qa.obj');
  assert.equal(task.reason,'review');
  assert.equal(engine.draw(task,p).key,key);
}
