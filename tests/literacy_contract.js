// 验收接口协议，尤其是旧进度切换前的失败路径。
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({console});
function load(file) {
  vm.runInContext(fs.readFileSync(__dirname+'/../'+file+'.js','utf8'),ctx,{filename:file});
}
load('shared/literacy-session');
const Session=vm.runInContext('LiteracySession',ctx);
const log=[];
function reserve() {
  log.push('reserve');
  return {card:{options:[{optionId:'1'},{optionId:'2'}],hint:'羊',feedback:'羊，绵羊'},
    correct:id=>id==='1',shown:()=>log.push('shown'),first:x=>log.push(x),
    release:v=>log.push('release:'+v),end:x=>log.push(x)};
}
assert.throws(()=>Session.open({gameId:'eggGuard',view:4,reserve}));
const session=Session.open({gameId:'starGuard',reserve});
const right={type:'choose',optionId:'1'};
let id=session.next().attemptId;
assert(session.submit(id,right).ignored);
session.cancel(id);
assert.deepEqual(log.splice(0),['reserve','release:false']);
id=session.next().attemptId;
session.shown(id);session.shown(id);session.cancel(id);
assert.deepEqual(log.splice(0),['reserve','shown','release:true']);
id=session.next().attemptId;
session.shown(id);
assert.equal(session.hint(id).hint,'羊');
session.hint(id);
assert.equal(session.submit(id,{type:'choose',optionId:'2'}).done,false);
assert.equal(session.submit(id,right).end,'corrected');
assert(session.submit(id,right).ignored);
assert.deepEqual(log.splice(0),['reserve','shown',false,'corrected']);
id=session.next().attemptId;session.shown(id);
assert(session.submit(id,{type:'timeout'}).ignored);
session.submit(id,{type:'timeout',at:1234});
assert.deepEqual(log.splice(0),['reserve','shown',false,'timeout']);
id=session.next().attemptId;session.shown(id);session.hint(id);session.close();
assert(session.next().ignored);
assert.deepEqual(log.splice(0),['reserve','shown',false,'unfinished']);
console.log('题次状态、提示、订正、超时、取消与幂等通过');
for(const file of ['generated/zh-bank','guard-chinese','literacy-policy','game-difficulty','game-math',
  'generated/en-words','generated/en-qa','practice-bank','guard-review','adaptive-practice','guard-literacy','guard-progress']) load('shared/'+file);
const {GuardProgress:P,GuardReviewStore:R,GuardZhData:bank,GuardLiteracy:L,LiteracyPolicy:Policy,AdaptivePractice:A}=
  vm.runInContext('({GuardProgress,GuardReviewStore,GuardZhData,GuardLiteracy,LiteracyPolicy,AdaptivePractice})',ctx);
const STAR='star-guard-chinese-v1',EGG='egg-guard-progress-v1',REVIEW='guard-shared-review-v1';
const sheep='zh/身边动物/羊',uid=bank.items.find(w=>w.text==='羊').id;
load('shared/guard-illustrations');
const render=vm.runInContext('guardIllustration',ctx);
for (const advanced of [false,true]) {
  for (const [a,b] of [['鸦','乌鸦'],['小桥','桥'],['桌子','桌'],['尾巴','尾'],['荷花','莲']]) {
    assert(render(a,advanced) && render(a,advanced) === render(b,advanced),a+' 与 '+b+' 应共图');
    const ids = [a,b].map(text=>bank.items.find(x=>x.text===text).id);
    assert(bank.conflicts.some(pair=>ids.every(id=>pair.includes(id))),a+' 与 '+b+' 同图互斥');
  }
  for (const ch of '站坐') assert.notEqual(render('鸦',advanced),render(ch,advanced));
}
const old=new Map([
  [STAR,JSON.stringify({羊:2,rotations:{身边动物:['羊']},pictureTurn:{recent:['羊'],skip:1},unlockedByTopic:{身边动物:2}})],
  [EGG,JSON.stringify({version:1,settings:{topic:'身边动物'},skills:{'zh.身边动物':{level:1,passedKeys:[sheep],
    wrong:{[sheep]:{weight:2,seq:5}},pending:[{key:sheep,kind:'review'}]},'math.add':{seq:3}},
    chinese:{levels:{羊:1},turn:{recent:['羊']},rotations:{all:['羊']}},spelling:{turn:4}})],
  [REVIEW,JSON.stringify([[sheep,{weight:2}],['en.meaning/cat',{weight:1}],['zh/未知/未',{weight:1}]])]
]);
function disk(fail) {
  const db=new Map(old);
  return {db,getItem:k=>fail==='read'&&k===P.snapshot?'bad':db.get(k)??null,
    setItem(k,v){if (fail===k) throw Error('quota');db.set(k,v);}};
}
for(const fail of [P.snapshot,P.marker,'read']) {
  const d=disk(fail),store=P.connect(d,()=>{});
  assert(!store.persistent && !d.db.has(P.marker));
  const alerts=[];
  store.onMemoryOnly(reason=>alerts.push(reason));
  assert.deepEqual(alerts,[fail==='read'?'迁移回读失败':'quota']);
  assert.equal(store.getItem(STAR),old.get(STAR));
  store.setItem(STAR,'{}');
  for(const [k,v] of old) assert.equal(d.getItem(k),v);
}
const d=disk(),store=P.connect(d,()=>{});
assert(store.persistent && store.unresolved.has('zh/未知/未'));
for(const [k,v] of old) assert.deepEqual(JSON.parse(store.getItem(k)),JSON.parse(v));
const snap=JSON.parse(d.getItem(P.snapshot));
assert.equal(snap.records.star[uid],2);
assert.equal(snap.records.egg.chinese.levels[uid],1);
assert.equal(snap.records.review[0][0],'zh/'+uid);
const once=d.getItem(P.snapshot);
P.connect(d);
assert.equal(d.getItem(P.snapshot),once);
const previous=P.connect(d,()=>{});
store.setItem(STAR,JSON.stringify({羊:1}));
const warnings=[];
previous.onMemoryOnly(reason=>warnings.push(reason));
previous.setItem(EGG,'{}');
previous.setItem(EGG,'{"version":1}');
assert.deepEqual(warnings,['其他页面已更新进度，请重新打开']);
assert.equal(previous.getItem(EGG),'{"version":1}');
assert(!previous.persistent);
const shared=R.open({},store);
shared.record(sheep,false);
const updated=JSON.parse(d.getItem(P.snapshot)).records.review;
assert.deepEqual(updated.find(([k])=>k==='zh/未知/未'),['zh/未知/未',{weight:1}]);
assert.equal(updated.find(([k])=>k==='zh/'+uid)[1].weight,3);
assert.equal(shared.starQueue().length,2);
const orphan=disk();
orphan.db.set(STAR,JSON.stringify({羊:1,旧字:2}));
const isolated=P.connect(orphan,()=>{});
assert(isolated.unresolved.has('旧字'));
assert.equal(JSON.parse(isolated.getItem(STAR)).旧字,undefined);
isolated.setItem(STAR,JSON.stringify({羊:2}));
const retained=JSON.parse(orphan.getItem(P.snapshot)).records.star;
assert.deepEqual(retained.quarantine,{旧字:2});
assert.equal(retained.旧字,undefined);
assert.equal(retained[uid],2);
assert.equal(store.getItem(EGG),old.get(EGG));
for(const [k,v] of old) assert.equal(d.getItem(k),v);
const future=disk();
future.db.set(EGG,'{"version":999}');
assert(!P.connect(future,()=>{}).persistent && !future.db.has(P.marker));
console.log('旧档副本转换、未知字段、幂等、空间不足、回读损坏、中断与并发保护通过');
assert.throws(()=>Policy.resolve('x',{x:{extends:'x'}}));
assert.throws(()=>Policy.resolve('x',{x:{fake:2}}));
assert.throws(()=>Policy.resolve('x',{x:{reviewEvery:0}}));
assert.throws(()=>Policy.resolve('bad',{bad:{rank:()=>[]}},true).rank({},['a']));
assert.deepEqual(Policy.resolve('bad',{bad:{rank:()=>['z']}}).rank({},['a']),['a']);
assert.equal(Policy.resolve('default').plan({}).reviewEvery,3);
assert.equal(Policy.resolve('reviewFocus').plan({}).reviewEvery,2);
const sample={skills:{},chinese:L.restore()};
const engine=L.create({policyId:'counter',policies:{counter:{extends:'reviewFocus',
  rank:(_,ids)=>ids.reverse(),update:s=>({seen:(s.seen||0)+1})}},strict:true});
const skill='zh.all';
for(let i=0;i<2;i++) {
  const task=engine.plan(sample,skill), card=engine.draw(task,sample);
  engine.recordFirst(sample,task,card,true);
  A.record(sample,skill,task,{type:'end',end:'independent'});
}
assert.equal(sample.skills[skill].reviewByPolicy.counter.slot,1);
assert.equal(sample.skills[skill].policyState.counter.seen,2);
const standard=L.create(),task=standard.plan(sample,skill);
standard.recordFirst(sample,task,standard.draw(task,sample),true);
assert.equal(sample.skills[skill].policyState.counter.seen,2);
assert.equal(sample.skills[skill].regular.length,3);
console.log('策略继承、越界回退、调度与私有状态隔离通过');

// 固定同一题和洗牌顺序，强制前两个干扰项首图不同、反向次图完全相同。
{
  const [words,picture]=vm.runInContext('[guardZhByAnswer,guardReversePicture]',ctx);
  const profile={chinese:L.restore({levels:{羊:2},turn:{firstSkip:0}})};
  const draw=()=>L.create({rng:()=>.4,fourChoices:true}).draw({skill,key:sheep,level:0},profile,true);
  const first=draw();
  assert(first.reverse && first.options.length===4);
  const [a,b]=first.options.filter(o=>o.value!=='羊').map(o=>words.get(o.value));
  assert.notEqual(a.icon,b.icon);
  const originals=[a.pictures,b.pictures];
  a.pictures=[a.pictures[0],'emoji:🟣'];
  b.pictures=[b.pictures[0],'emoji:🟣'];
  const card=draw();
  assert.equal(card.options.length,4);
  const images=card.options.map(o=>picture(words.get(o.value)));
  assert(images.includes('emoji:🟣'));
  assert.equal(new Set(images).size,4);
  [a.pictures,b.pictures]=originals;
}
console.log('看字选图按实际显示图片去重通过');

// 只迁移汉字复习节奏。重复读写时以新字段为准，保留普通窗口、星标和待办。
{
  const raw={level:0,regular:[true,false],stars:[true],gap:2,reviewCount:2,reviewSlot:1,
    trial:{left:1},pending:[{id:8,kind:'support',level:0}]};
  const restore=x=>JSON.parse(JSON.stringify(A.restoreSkill(skill,x).state));
  const migrated=restore(raw);
  const expected={default:{count:2,slot:1},reviewFocus:{count:0,slot:0}};
  assert.deepEqual(migrated.reviewByPolicy,expected);
  assert(!('reviewCount' in migrated || 'reviewSlot' in migrated));
  assert.deepEqual(restore(restore({...migrated,reviewCount:1,reviewSlot:1})),migrated);
  const bad=restore({...raw,reviewByPolicy:{default:{count:-3,slot:2},reviewFocus:{count:1.5,slot:1}}});
  assert.deepEqual(bad.reviewByPolicy,{default:{count:0,slot:0},reviewFocus:{count:0,slot:1}});
  assert.equal(restore({...raw,reviewByPolicy:{default:{slot:1},reviewFocus:{slot:1}}}).reviewByPolicy.reviewFocus.slot,0);
  for (const other of ['math.add','en.spelling','en.qa.num']) {
    const state=A.restoreSkill(other,raw).state;
    assert(!('reviewByPolicy' in state));
    assert.equal(state.reviewCount,other==='math.add'?0:2);
    assert.equal(state.reviewSlot,other==='math.add'?0:1);
  }
}

const scenario=vm.runInContext('GuardScenario',ctx);
const settings={configVersion:1,subjects:{en:{default:'default',scenarios:{meaning:'default',english:'default',mixed:'default'}},zh:{default:'default',scenarios:{topic:'reviewFocus',mixed:'default'}}}};
const resolve=name=>scenario.resolve({subject:'zh',scenario:name},settings);
assert.equal(scenario.resolve({subject:'zh'},settings),'default');
assert.throws(()=>Policy.resolve('dynamic',{dynamic:{plan:()=>({})}},true,true));
const warningsSeen=[];
ctx.console={warn:message=>warningsSeen.push(message)};
for (const invalid of [undefined,null,{}, {...settings,configVersion:7},
    {configVersion:1,subjects:{zh:{default:'default',scenarios:{topic:'bad',mixed:'default'}}}}])
  assert.equal(scenario.resolve({subject:'zh',scenario:'topic'},invalid),'default');
assert.equal(warningsSeen.length,1);
ctx.console=console;
for (const mode of ['topic','mixed']) {
  const policyId=resolve(mode),every=mode==='topic'?2:3;
  const profile={skills:{},chinese:L.restore()};
  const state=A.skillState(profile,skill);
  const engine=L.create({policyId,rng:()=>.2});
  engine.beginRun(profile,skill);
  for (let i=1;i<=every;i++) {
    const t=engine.plan(profile,skill);
    assert.equal(t.purpose,'regular');
    assert.equal(t.policyId,policyId);
    const c=engine.draw(t,profile);
    engine.recordFirst(profile,t,c,true);
    A.record(profile,skill,t,{type:'end',end:'independent'});
    assert.equal(state.reviewByPolicy[policyId].slot,Number(i===every));
  }
  const target=bank.items.find(w=>w.starter && !profile.chinese.rotations.all.includes(w.text));
  const key='zh/'+bank.topics.find(t=>t.id===target.topicId).name+'/'+target.text;
  A.recordWrong(state,key);
  const t=engine.plan(profile,skill);
  assert.equal(t.reason,'review');
  assert.equal(t.key,key);
  engine.beginRun(profile,skill);
  assert.equal(state.reviewByPolicy[policyId].slot,0,'每题打开会话不重复赠位');
  A.release(profile,skill,t);
  assert.equal(state.reviewByPolicy[policyId].slot,1);
  const otherId=resolve(mode==='topic'?'mixed':'topic');
  const other=L.create({policyId:otherId});
  other.beginRun(profile,skill);
  assert.equal(state.reviewByPolicy[otherId].slot,0);
  assert.equal(other.plan(profile,skill).purpose,'regular');
  assert.equal(state.reviewByPolicy[policyId].count,every);
  assert.equal(engine.plan(profile,skill).key,key);
  state.pending.push({kind:'support',id:88,level:-1});
  const pending=other.plan(profile,skill);
  assert.equal(pending.policyId,otherId);
  assert.equal(pending.entryId,88);
  A.release(profile,skill,pending);
  assert.equal(state.pending[0].active,false);
}
console.log('场景回退、迁移幂等、专项与混合复习节奏、跨局归还和非汉字兼容通过');
