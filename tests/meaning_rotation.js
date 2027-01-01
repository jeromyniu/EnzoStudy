// 同一随机序列和作答下，逐题比较两个真实题源，反复重建存档和游戏实例。
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({console,shuffleExerciseItems:items=>items});
for (const name of ['shared/game-difficulty','shared/game-math','shared/generated/zh-bank','shared/guard-chinese',
  'shared/literacy-session','shared/generated/policy-config','shared/literacy-policy','shared/generated/en-words','shared/generated/en-qa',
  'shared/practice-bank','shared/guard-review','shared/adaptive-practice','shared/guard-literacy','shared/guard-meaning','shared/guard-qa',
  'shared/guard-progress','cells/starGuard/english','cells/starGuard/chinese','cells/starGuard/qaAudio',
  'shared/prepositions','cells/starGuard/qa','cells/starGuard/questions','cells/eggGuard/deck','cells/eggGuard/profile']) {
  const source=name.endsWith('en-words') && process.argv.includes('--stdin') ? fs.readFileSync(0,'utf8') :
    fs.readFileSync(__dirname+'/../'+name+'.js','utf8');
  vm.runInContext(source,ctx,{filename:name});
}
const [B,R,P,A,D,E,star,config,data]=vm.runInContext(
  '[PracticeBank,GuardReviewStore,GuardProgress,AdaptivePractice,EggGuardDeck,EggGuardProfile,guardMeaningDeck,GuardPolicyConfig,GuardEnglishWords]',ctx);
const skill='en.meaning', size=B.words.length;
const conflicts=new Set(data.conflicts.map(pair=>pair.join('/')));
const windows={star:0,egg:0};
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
      assert.equal(task.policyId,config.subjects.en.scenarios[scenario]);
      assert.equal(task.rules.reviewEvery,task.policyId==='reviewFocus'?2:3);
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
    if (shown.length>=30) windows[isStar?'star':'egg']++;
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
const decks=vm.runInContext('guardDecks',ctx);
const addedSpelling=process.argv.includes('--spelling');
assert.equal(B.spellingWords.length,addedSpelling ? 351 : 350);
assert.equal(B.qaRows.length,214);
if (process.argv.includes('--stdin')) {
  assert.equal(size,443);
  assert(B.wordMap.has('lynx'));
  assert.equal(B.spellingNames.has('lynx'),addedSpelling);
  if (addedSpelling) {
    const next=decks[1].create({focus:'spelling'});
    const deck=D.create(), profile=E.defaults();
    const starWords=new Set(),eggWords=new Set();
    for (let i=0;i<351;i++) {
      starWords.add(next()[0].solution);
      eggWords.add(deck.draw(deck.plan(profile,'en.spelling'),profile).wordName);
    }
    for (const words of [starWords,eggWords]) {
      assert.equal(words.size,351);
      assert(words.has('lynx'));
    }
  }
} else assert.equal(size,442);
for (const policy of ['default','meaning','english','mixed']) {
  for (const scenario of ['meaning','english','mixed'])
    config.subjects.en.scenarios[scenario]=scenario===policy ? 'reviewFocus' : 'default';
  for (const mode of ['clean','mixed','wrong','refresh']) {
    const left=run(true,mode,47),right=run(false,mode,47);
    for (let i=0;i<left.length;i++) assert.deepEqual(left[i],right[i],policy+' '+mode+' '+i);
  }
}
console.log('连续 30 题滑动窗口无重复，星球',windows.star,'守蛋',windows.egg);
console.log('双端词义 '+size+' 词首轮覆盖，30 题间隔、跨场景、重开、刷新、选项及升降档逐题一致');

// 旧档迁移幂等。未知词及待办不参与出题，旧计数不会覆盖已迁移的值。
{
  const legacy={level:1,regular:[true,false],gap:2,stars:[true],reviewCount:2,reviewSlot:1,
    pending:[{kind:'review',id:7,active:true,key:'en.meaning/obsolete'}],
    wrong:{'en.meaning/obsolete':{weight:99,seq:-1},'en.meaning/cat':{weight:1,seq:2}}};
  const restore=raw=>JSON.parse(JSON.stringify(A.restoreSkill(skill,raw).state));
  const state=restore(legacy);
  assert.equal(state.level,1);
  assert.equal(state.reviewByPolicy.default.count,2);
  assert.equal(state.reviewByPolicy.default.slot,1);
  assert.equal(state.reviewByPolicy.reviewFocus.slot,0);
  assert.deepEqual(state.retiredWords.wrong['en.meaning/obsolete'],{weight:9,seq:0});
  assert.equal(state.retiredWords.pending[0].active,false);
  assert.equal(state.retiredWords.pending.length,1);
  assert.equal(state.pending.length,0);
  assert.deepEqual(restore({...state,reviewCount:0,reviewSlot:0}),state);
  const retiredWords={wrong:{'en.meaning/obsolete':{weight:99,seq:-1}},pending:legacy.pending};
  assert.deepEqual(restore({...state,retiredWords}),state);
}

const cat=skill+'/cat',dog=skill+'/dog';
function memory(initial={}) {
  const map=new Map(Object.entries(initial));
  return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
}
// 两题均达到权重上限。模拟经过 29 道其他词，排除冷却对跨局轮换的干扰。
{
  const profile=E.defaults(),state=A.skillState(profile,skill),history=D.createHistory();
  state.wrong={[cat]:{weight:9,seq:1},[dog]:{weight:9,seq:2}};
  for (const expected of [cat,dog,cat,dog]) {
    A.beginRun(profile);
    state.recentWords=B.words.slice(2,31).map(w=>w[0]);
    const deck=D.create({history}),task=deck.plan(profile,skill),card=deck.draw(task,profile);
    assert.equal(card.key,expected);
    assert.equal(task.reason,'review');
    deck.recordFirst(profile,task,card,'difficult');
    A.record(profile,skill,task,{type:'end',end:'corrected'});
  }
}
// 预订后目标进入冷却，检查替补复习与退回常规题两条路径。
for (const alternate of [true,false]) {
  const profile=E.defaults(),state=A.skillState(profile,skill),deck=D.create();
  A.recordWrong(state,cat);
  if (alternate) A.recordWrong(state,dog);
  const task=deck.plan(profile,skill);
  assert.equal(task.key,cat);
  state.recentWords=['cat'];
  const card=deck.draw(task,profile);
  assert.notEqual(card.key,cat);
  assert.equal(task.reason,alternate?'review':'normal');
  assert.equal(task.key,alternate?dog:undefined);
  assert.equal(state.reviewByPolicy.default.slot,alternate?0:1);
  if (alternate) assert.equal(card.key,dog);
  deck.recordFirst(profile,task,card,'independent');
  A.record(profile,skill,task,{type:'end',end:'independent'});
  assert.deepEqual(Object.keys(state.wrong),[cat]);
  assert.equal(state.reviewByPolicy.default.count,alternate?0:1);
}
{
  const raw=JSON.stringify([['cat',2],['拼写 🐱 猫',3]]);
  const disk=memory({'star-guard-review-v1':raw}),store=P.connect(disk);
  R.open({},store).starQueue();
  const rows=new Map(JSON.parse(disk.getItem(P.snapshot)).records.review);
  assert.equal(rows.get(cat).weight,2);
  assert.equal(rows.get('en.spelling/cat').weight,3);
  assert.equal(disk.getItem('star-guard-review-v1'),raw);
}
for (const bad of [[],42,{level:'1'},{level:0,regular:'bad'},{level:0,reviewByPolicy:{default:[]}}]) {
  const raw=JSON.stringify({version:2,records:{starMeaning:bad,egg:E.defaults()}});
  const disk=memory({[P.snapshot]:raw,[P.marker]:'2'}),store=P.connect(disk,()=>{});
  let reason;
  store.onMemoryOnly(msg=>reason=msg);
  assert.match(reason,/词义/);
  assert.equal(store.persistent,false);
  const [card]=star({progressStorage:store})();
  card.settle(true);
  assert.equal(JSON.parse(store.getItem('star-guard-meaning-v1')).recentWords[0],card.prompt);
  const profile=E.load(store).profile,deck=D.create();
  assert(deck.draw(deck.plan(profile,skill),profile).answer);
  E.save(store,profile);
  assert.equal(disk.getItem(P.snapshot),raw);
}

// 用真实题型袋把词义安排在其他题之后。两道错题保证若重复赠位，第二次会立即暴露。
ctx.exerciseRandomInt=()=>0;
ctx.shuffleExerciseItems=items=>items.length===6 && typeof items[0]==='function' ? items.reverse() : items;
for (const scenario of ['english','mixed']) for (const isStar of [true,false]) {
  const disk=memory(),store=P.connect(disk),profile=E.defaults();
  const state=A.skillState(profile,skill);
  A.recordWrong(state,cat);
  A.recordWrong(state,dog);
  const deck=D.create({meaningScenario:scenario,rng:()=>scenario==='english' ? .4 : .99});
  const schedule=deck.createSchedule({mode:scenario,englishFocus:'all'},profile);
  const next=decks[scenario==='english'?1:3].create({review:['cat','dog'],progressStorage:store});
  const counters=()=>isStar ? JSON.parse(store.getItem('star-guard-meaning-v1'))?.reviewByPolicy : state.reviewByPolicy;
  const policy=config.subjects.en.scenarios[scenario],every=policy==='reviewFocus'?2:3;
  let n=0;
  for (let i=0;i<30 && n<every+2;i++) {
    const before=JSON.stringify(counters());
    let meaning,reason;
    if (isStar) {
      const [card]=next();
      meaning=card.kind==='单词含义';
      reason=card.reason;
      card.settle?.(true);
      if (card.kind==='拼写') card.complete(true,'');
    } else {
      const name=schedule.next(),task=deck.plan(profile,name),card=deck.draw(task,profile);
      meaning=name===skill;
      reason=task.reason;
      deck.recordFirst(profile,task,card,'independent');
      A.record(profile,name,task,{type:'end',end:'independent'});
    }
    if (!meaning) {
      assert.equal(JSON.stringify(counters()),before);
      continue;
    }
    assert(i>0,scenario+' '+isStar+' 首题必须是其他题型');
    assert.equal(reason,n===0 || n===every+1?'review':'normal');
    assert.equal(counters()[policy].count,Math.min(n,every));
    assert.equal(counters()[policy].slot,Number(n===every));
    n++;
  }
  assert.equal(n,every+2);
}

// 从当前词库选一易一难，校准词条评级后仍按实际数据验证。
const basic=data.items.find(w=>w.difficulty===0);
assert(basic,'需要基础词');
const advanced=data.items.find(w=>w.difficulty===1 &&
  !conflicts.has([basic.word,w.word].sort().join('/')));
assert(advanced,'需要一对无冲突的基础词和进阶词');
const pair=[basic.word,advanced.word];
const names=Array.from(data.items,w=>w.word);
const weight=vm.runInContext('GameDifficulty.meaning.matchWeight',ctx);

function drawRated(isStar,level,seen,recent,roll) {
  const rng=()=>roll;
  const profile=E.defaults(),state=A.skillState(profile,skill);
  state.level=level;
  state.roundWords=seen.slice();
  state.recentWords=recent.slice();
  if (isStar) {
    const key='star-guard-meaning-v1',disk=memory({[key]:JSON.stringify(state)});
    const answer=star({rng,progressStorage:disk})()[0].prompt;
    return [answer,JSON.parse(disk.getItem(key)).roundWords];
  }
  const deck=D.create({rng});
  return [deck.draw(deck.plan(profile,skill),profile).answer,state.roundWords];
}

for (const isStar of [true,false]) for (const level of [0,1]) {
  const counts=[0,0];
  const used=names.filter(w=>!pair.includes(w));
  for (let ticket=0;ticket<=weight;ticket++) {
    const [answer]=drawRated(isStar,level,used,[],(ticket+.5)/(weight+1));
    assert(pair.includes(answer));
    counts[pair.indexOf(answer)]++;
  }
  assert.equal(counts[level],weight);
  assert.equal(counts[1-level],1);

  // 满轮先清空已出记录。另一种边界是仅剩的未出词在冷却中，此时回退到 available。
  const recent=names.slice(0,29);
  const pool=data.items.filter(w=>!recent.includes(w.word));
  const tickets=pool.flatMap(w=>Array(w.difficulty===level ? weight : 1).fill(w.word));
  const different=tickets.findIndex((w,i)=>pool[Math.floor((i+.5)*pool.length/tickets.length)].word!==w);
  if (weight>1) assert(different>=0,'测试抽样必须能区分加权和等概率');
  for (const reset of [true,false]) {
    const seen=reset ? names : names.slice(1);
    for (const i of [0,Math.max(0,different),Math.floor(tickets.length/2),tickets.length-1]) {
      const [answer,round]=drawRated(isStar,level,seen,recent,(i+.5)/tickets.length);
      assert(!recent.includes(answer));
      assert.equal(answer,tickets[i]);
      assert.deepEqual(Array.from(round),reset ? [answer] : seen);
    }
  }
}
console.log('双端两档加权、满轮重置、未出词全部冷却时的回退通过');
