// 两款保卫战的语文低重复率验收。调用实际出题、计分、共享错题与存档逻辑。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ctx = vm.createContext({console});
for (const file of ['shared/exercise-batch','shared/prepositions','shared/game-difficulty','shared/game-math',
  'shared/generated/zh-bank', 'shared/guard-chinese', 'shared/literacy-session','shared/generated/policy-config','shared/literacy-policy','shared/generated/en-words','shared/generated/en-qa','shared/practice-bank','shared/guard-review','shared/adaptive-practice','shared/guard-literacy','shared/guard-meaning','shared/guard-qa',
  'cells/starGuard/chinese','cells/eggGuard/deck','cells/eggGuard/profile']) {
  vm.runInContext(fs.readFileSync(__dirname+'/../'+file+'.js','utf8'),ctx,{filename:file});
}
const [Bank,Review,A,Deck,Profile,star] = vm.runInContext(
  '[PracticeBank,GuardReviewStore,AdaptivePractice,EggGuardDeck,EggGuardProfile,guardChinesePractice]',ctx);
const config=vm.runInContext('GuardPolicyConfig',ctx);
function run(game,topic,seed,mode,policyId='default') {
  config.subjects.zh.scenarios.topic=policyId;
  const rng = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  ctx.rng = rng;
  vm.runInContext('Math.random=rng',ctx);
  const db = new Map(), storage = {getItem:k=>db.get(k), setItem:(k,v)=>db.set(k,v)};
  const skill = 'zh.'+(topic || 'all'), pool = Bank.chinesePoolFor(topic);
  const size = pool.length, singles = pool.filter(w=>w.length===1).length;
  let review, draw, page, profile;
  function reload() {
    const win = {localStorage:storage};
    review = Review.open(win);
    if (game==='star') draw = star({scenario:'topic',win,topic,reviewStore:review,review:review.starQueue().map(row=>row[0])});
    else {
      page = Deck.create({rng,scenario:'topic'});
      profile = Profile.load(storage).profile;
      A.beginRun(profile);
      const state = A.skillState(profile,skill);
      review.syncEgg(skill,state);
      page.beginRun(profile,skill);
    }
  }
  const shown=[], trace=[], lastDirection=new Map();
  for (let i=0;i<(mode==='clean' || mode==='review' ? size*3+6 : topic ? 65 : 180);i++) {
    if (i%(mode==='refresh'?1:9)===0) reload();
    const hit = mode==='clean' || (mode==='mixed' && rng()<.8) ||
      (mode==='review' && (i<size || i%5!==0));
    let answer, level, challenge, direction;
    if (game==='star') {
      const [card] = draw();
      answer=card.solution;
      level=card.level; challenge=card.challenge; direction=card.reverse;
      if (!hit) card.mistake();
      review.record(Review.keyFor(card.prompt),hit);
      card.settle(hit);
    } else {
      review.syncEgg(skill,A.skillState(profile,skill));
      const task=page.plan(profile,skill), card=page.draw(task,profile);
      answer=card.answer;
      level=card.level; challenge=task.purpose==='challenge'; direction=card.reverse;
      page.recordFirst(profile,task,card,hit?'independent':'difficult');
      review.record(card.key,hit);
      A.record(profile,skill,task,{type:'end',end:hit?'independent':'corrected'});
      Profile.save(storage,profile);
    }
    // 新档全对首轮零重复。其他场景检查最低间隔，含错题和挑战。
    const gap = mode==='clean' || mode==='review' ? (i<size ? size : topic ? 10 : 30) : topic ? singles : 13;
    assert(!shown.slice(1-gap).includes(answer),[game,skill,mode,i+1,answer,shown.slice(-gap)].join(' '));
    const expected = lastDirection.has(answer) ? !lastDirection.get(answer) : lastDirection.size % 2 === 1;
    assert.equal(direction,expected,game+' '+skill+' '+mode+' '+answer+' 第'+(i+1)+'题方向');
    lastDirection.set(answer,direction);
    shown.push(answer);
    const saved = JSON.parse(db.get(game==='star'?'star-guard-chinese-v1':Profile.KEY));
    if (mode==='clean' && skill==='zh.all' && i<3) {
      const interval=policyId==='reviewFocus'?2:3;
      assert.equal(saved.skills[skill].reviewByPolicy[policyId].slot,Number(i+1>=interval),game+' '+policyId+' 复习位开启时机');
    }
    trace.push([answer,level,challenge,direction,saved.skills[skill].level]);
  }
  if (mode==='clean') {
    assert.equal(new Set(shown.slice(0,size)).size,size);
    const rounds = trace.slice(0,2*size);
    for (const flag of [false,true]) {
      const seen = new Set(rounds.filter(row => row[3] === flag).map(row => row[0]));
      assert.equal(seen.size,size,game+' '+skill+' 前两轮覆盖方向 '+flag);
    }
  }
  return trace;
}
const strategies=['default','reviewFocus'];
for (const policyId of strategies) for (const topic of ['',...Object.keys(Bank.chineseTopics)]) {
  for (const seed of [1,19,771]) for (const mode of ['clean','mixed','wrong','refresh','review']) {
    const left = run('star',topic,seed,mode,policyId);
    const right = run('egg',topic,seed,mode,policyId);
    left.forEach((row,i)=>assert.deepEqual(row,right[i],JSON.stringify({policyId,topic,seed,mode,i,row,egg:right[i]})));
  }
}
console.log('default 和 reviewFocus 两款游戏全部主题与 12 个单主题，低重复、跨局、刷新、题序、方向与升降档一致性通过');

// 旧星球已到词语档。跨游戏传递错题，不能覆盖另一边的档位、轮换和逐字熟练度。
for (const policyId of strategies) {
  config.subjects.zh.scenarios.topic=policyId;
  const starKey='star-guard-chinese-v1', skill='zh.自然';
  const db=new Map(), storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  const win={localStorage:storage}, review=Review.open(win);
  const egg=Profile.defaults();
  A.skillState(egg,skill);
  Profile.save(storage,egg);
  const original=db.get(Profile.KEY);
  db.set(starKey,JSON.stringify({山:2,月:1,unlockedByTopic:{自然:2},rotations:{自然:['水','火']},pictureTurn:{recent:['水','火'],skip:1}}));
  const moon='zh/自然/月';
  review.record(moon,false);
  const draw=star({scenario:'topic',win,topic:'自然',reviewStore:review});
  const order=['水','火'];
  if (policyId==='reviewFocus') {
    // 旧档补字位归默认策略，切到强化不能再赠。两道常规题后当前策略自然到期。
    for (let i=0;i<2;i++) {
      const [regular]=draw();
      order.push(regular.solution);
      regular.settle(true);
      const reviews=JSON.parse(db.get(starKey)).skills[skill].reviewByPolicy;
      assert.equal(reviews.default.slot,1-i);
      assert.equal(reviews.reviewFocus.slot,i);
    }
  }
  const [card]=draw();
  assert.equal(card.solution,'月');
  card.mistake();
  review.record(moon,false);
  card.settle(false);
  const migrated=JSON.parse(db.get(starKey));
  assert.equal(migrated.skills[skill].level,2);
  assert.equal(migrated.山,2);
  assert.equal(migrated.月,0);
  assert.deepEqual(migrated.rotations.自然,[...order,'月']);
  assert.equal(db.get(Profile.KEY),original);
  const state=egg.skills[skill];
  review.syncSkill(skill,state);
  assert.equal(state.wrong[moon].weight,2);
  const page=Deck.create({scenario:'topic'});
  page.beginRun(egg,skill);
  const task=page.plan(egg,skill), other=page.draw(task,egg);
  assert.equal(other.key,moon);
  page.recordFirst(egg,task,other,'independent');
  A.record(egg,skill,task,{type:'end',end:'independent'});
  review.record(moon,true);
  Profile.save(storage,egg);
  assert.equal(state.level,0);
  assert.equal(egg.chinese.levels.月,1);
  assert.equal(review.starQueue().length,0);
  assert.deepEqual(JSON.parse(db.get(starKey)),migrated);
  console.log('星球旧档迁移、两端进度隔离与共享错题清除通过');
}
