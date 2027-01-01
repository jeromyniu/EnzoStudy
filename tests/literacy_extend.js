const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({console,GuardZhData:JSON.parse(fs.readFileSync(0,'utf8'))});
for (const name of ['shared/guard-chinese','shared/literacy-session','shared/generated/policy-config','shared/literacy-policy','shared/game-difficulty',
  'shared/game-math','shared/generated/en-words','shared/generated/en-qa','shared/practice-bank','shared/guard-review','shared/adaptive-practice','shared/guard-literacy','shared/guard-meaning','shared/guard-qa',
  'cells/starGuard/chinese','cells/eggGuard/deck','cells/eggGuard/profile']) {
  vm.runInContext(fs.readFileSync(__dirname+'/../'+name+'.js','utf8'),ctx);
}
const [star,D,P,A]=vm.runInContext('[guardChinesePractice,EggGuardDeck,EggGuardProfile,AdaptivePractice]',ctx);
const rng=()=>.7, topic='校园', draw=star({topic,rng}), deck=D.create({rng}),profile=P.defaults();
const size=ctx.GuardZhData.stats.topics.t010,seen=new Set();
for(let i=0;i<size;i++) {
  const [s]=draw(),t=deck.plan(profile,'zh.校园'),c=deck.draw(t,profile);
  assert.equal(s.solution,c.answer);
  assert(!seen.has(c.answer));seen.add(c.answer);
  s.settle(true);deck.recordFirst(profile,t,c,'independent');
  A.record(profile,t.skill,t,{type:'end',end:'independent'});
}
assert(seen.has('灯'));
console.log('新增灯后两端首轮自动覆盖');
