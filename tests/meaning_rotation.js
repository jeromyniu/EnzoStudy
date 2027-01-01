// 同一随机序列和作答下，逐题比较两个真实题源，反复重建存档和游戏实例。
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({console});
for (const name of ['shared/game-difficulty','shared/game-math','shared/generated/zh-bank','shared/guard-chinese',
  'shared/literacy-session','shared/generated/policy-config','shared/literacy-policy','shared/generated/en-words',
  'shared/practice-bank','shared/guard-review','shared/adaptive-practice','shared/guard-literacy','shared/guard-meaning',
  'shared/guard-progress','cells/starGuard/english','cells/eggGuard/deck','cells/eggGuard/profile']) {
  const source=name.endsWith('en-words') && process.argv.includes('--stdin') ? fs.readFileSync(0,'utf8') :
    fs.readFileSync(__dirname+'/../'+name+'.js','utf8');
  vm.runInContext(source,ctx,{filename:name});
}
const [B,R,P,A,D,E,star,config,data]=vm.runInContext(
  '[PracticeBank,GuardReviewStore,GuardProgress,AdaptivePractice,EggGuardDeck,EggGuardProfile,guardMeaningDeck,GuardPolicyConfig,GuardEnglishWords]',ctx);
const skill='en.meaning', size=B.words.length;
const conflicts=new Set(data.conflicts.map(pair=>pair.join('/')));
function run(isStar,mode,seed) {
  const rng=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const db=new Map(),disk={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
  const trace=[],shown=[];
  let page,learner,store,review,scenario;
  const clean=mode==='clean';
  for (let i=0;i<(clean ? size+35 : 165);i++) {
    const group=Math.floor(i/(mode==='refresh'?1:13));
    const next=['meaning','english','mixed'][group%3];
    if (next!==scenario) {
      scenario=next;
      store=P.connect(disk);
      review=R.open({},store);
      if (isStar) page=star({rng,meaningScenario:scenario,progressStorage:store,reviewStore:review});
      else {
        learner=E.load(store).profile;
        A.beginRun(learner);
        page=D.create({rng,meaningScenario:scenario});
      }
    }
    const hit=clean || (mode!=='wrong' && i%5!==0);
    const cancel=!clean && i%11===7;
    let answer,level,challenge,reason,choices;
    if (isStar) {
      const [card]=page();
      answer=card.prompt;
      ({level,challenge,reason}=card);
      choices=Array.from(card.symbols,(w,j)=>[w,card.pictures[j],card.labels[j]]);
      if (cancel) card.cancel();
      else {
        if (!hit) card.mistake();
        review.record(skill+'/'+answer,hit);
        card.settle(hit);
      }
    } else {
      review.syncSkill(skill,A.skillState(learner,skill));
      const task=page.plan(learner,skill), card=page.draw(task,learner);
      ({answer,level,reason}=card);
      challenge=task.purpose==='challenge';
      choices=Array.from(card.options,o=>[o.value,o.picture,o.label]);
      if (cancel) A.release(learner,skill,task);
      else {
        page.recordFirst(learner,task,card,hit?'independent':'difficult');
        review.record(card.key,hit);
        A.record(learner,skill,task,{type:'end',end:hit?'independent':'corrected'});
      }
      assert(E.save(store,learner));
    }
    assert(!shown.slice(-29).includes(answer),[isStar,mode,i,answer].join(' '));
    shown.push(answer);
    assert.equal(choices.length,4);
    for (const j of [0,1,2]) assert.equal(new Set(choices.map(c=>c[j])).size,4);
    for (const [a] of choices) for (const [b] of choices)
      if (a<b) assert(!conflicts.has(a+'/'+b));
    assert.equal(choices.filter(([w])=>B.categoryOf(w)===B.categoryOf(answer)).length,level+1);
    const records=JSON.parse(db.get(P.snapshot)).records;
    const state=isStar ? records.starMeaning : records.egg.skills[skill];
    assert.equal(state.recentWords.at(-1),answer);
    assert(state.reviewByPolicy.default.slot+state.reviewByPolicy.reviewFocus.slot<=1);
    trace.push([answer,level,challenge,reason,choices,state.level,state.reviewByPolicy,records.review]);
  }
  if (clean) {
    assert.equal(new Set(shown.slice(0,size)).size,size);
    assert(trace.some(row=>row[5]===1));
  } else assert(trace.some(row=>row[3]==='review'));
  return trace;
}
assert.equal(B.spellingWords.length,350);
assert.equal(B.qaRows.length,214);
if (process.argv.includes('--stdin')) {
  assert.equal(size,443);
  assert(B.wordMap.has('lynx') && !B.spellingWords.some(([name])=>name==='lynx'));
} else assert.equal(size,442);
for (const policy of ['default','reviewFocus']) {
  config.subjects.en.scenarios.meaning=policy;
  for (const mode of ['clean','mixed','wrong','refresh']) {
    const left=run(true,mode,47),right=run(false,mode,47);
    for (let i=0;i<left.length;i++) assert.deepEqual(left[i],right[i],policy+' '+mode+' '+i);
  }
}
console.log('双端词义 '+size+' 词首轮覆盖，30 题间隔、跨场景、重开、刷新、选项及升降档逐题一致');

// 旧档迁移幂等。未知词及待办不参与出题，旧计数不会覆盖已迁移的值。
{
  const legacy={level:1,regular:[true,false],gap:2,stars:[true],reviewCount:2,reviewSlot:1,
    pending:[{kind:'review',id:7,key:'en.meaning/obsolete'}],
    wrong:{'en.meaning/obsolete':{weight:2,seq:1},'en.meaning/cat':{weight:1,seq:2}}};
  const restore=raw=>JSON.parse(JSON.stringify(A.restoreSkill(skill,raw).state));
  const state=restore(legacy);
  assert.equal(state.level,1);
  assert.equal(state.reviewByPolicy.default.count,2);
  assert.equal(state.reviewByPolicy.default.slot,1);
  assert.equal(state.reviewByPolicy.reviewFocus.slot,0);
  assert.equal(state.retiredWords.wrong['en.meaning/obsolete'].weight,2);
  assert.equal(state.retiredWords.pending.length,1);
  assert.equal(state.pending.length,0);
  assert.deepEqual(restore({...state,reviewCount:0,reviewSlot:0}),state);
}
