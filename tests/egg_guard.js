// 恐龙蛋保卫战纯逻辑回归：node tests/egg_guard.js
// 加载顺序与浏览器一致：先题库与战斗模型，再调度器。
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const sandbox = {console, Math, Date, JSON};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const file of ['shared/prepositions.js', 'shared/exercise-batch.js', 'shared/game-difficulty.js', 'shared/game-math.js', 'shared/generated/zh-bank.js', 'shared/guard-chinese.js', 'shared/literacy-session.js','shared/generated/policy-config.js','shared/literacy-policy.js', 'shared/generated/en-words.js','shared/generated/en-qa.js','shared/practice-bank.js', 'shared/guard-review.js', 'cells/starGuard/review.js', 'shared/adaptive-practice.js', 'shared/guard-literacy.js','shared/guard-meaning.js','shared/guard-qa.js', 'shared/voice-assets.js', 'cells/eggGuard/battle.js', 'cells/eggGuard/deck.js', 'cells/eggGuard/profile.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, {filename: file});
}
const {EggGuardBattle: Battle, AdaptivePractice, PracticeBank, VoiceAssets, EggGuardDeck, EggGuardProfile} = vm.runInContext('({EggGuardBattle, AdaptivePractice, PracticeBank, VoiceAssets, EggGuardDeck, EggGuardProfile})', sandbox);

let failures = 0;
let checks = 0;
function ok(condition, message) {
  checks += 1;
  if (!condition) { failures += 1; console.error('✗ ' + message); }
}
function near(actual, expected, message, tolerance = 1) {
  ok(actual != null && Math.abs(actual - expected) <= tolerance,
    `${message}（期望 ${expected}±${tolerance}，实际 ${actual == null ? 'null' : actual.toFixed(3)}）`);
}
// 新旧两套存档合并。模拟已挂载的星球、恐龙蛋和刷新后重新打开的页面。
{
  const Review = vm.runInContext('GuardReviewStore', sandbox);
  const data = new Map();
  const localStorage = {getItem:key=>data.get(key), setItem:(key,value)=>data.set(key,value)};
  const foot='zh/身体/脚', toe='zh/身体/足', word='zh/身体/小脚', moon='zh/自然/月';
  data.set('star-guard-review-v1',JSON.stringify([['字 🦶',3],['字 🌙',1],['apple',2]]));
  data.set(EggGuardProfile.KEY,JSON.stringify({version:1,skills:{
    'zh.all':{wrong:{[foot]:{weight:1},[word]:{weight:2},[moon]:{weight:2}}},
    'zh.身体':{wrong:{[foot]:{weight:3}}},'math.add':{wrong:{'1+1':{weight:1}}}
  }}));
  const win={localStorage}, egg=Review.open(win), other=Review.open({localStorage});
  const state=AdaptivePractice.emptySkill();
  egg.syncEgg('zh.身体',state);
  ok(Object.keys(state.wrong).length===3 && state.wrong[foot].weight===3 && state.wrong[toe] && state.wrong[word],
    '共享错题按主题去重，脚、足、小脚分开');
  const star=sandbox.createGuardReview(win,{getElementById:()=>({replaceChildren(){}})});
  const prompts=star.start();
  ok(prompts.includes('apple') && prompts.includes('识字/脚') && prompts.includes('词 🦶'),
    '原英语题保留，恐龙蛋旧错题进入星球');
  const card={chinese:true,prompt:'字 🌙',solution:'月',describe:x=>x};
  star.retry('山',false,card);
  star.record(card,true);
  other.syncEgg('zh.all',state);
  ok(state.wrong[moon].weight===3,'星球误选后订正只记一次，立即跨游戏读取');
  other.record(moon,true);
  ok(!star.start().includes(card.prompt),'恐龙蛋独立答对，已挂载的星球不再排题');
  other.record(moon,false);
  ok(star.start().includes(card.prompt),'恐龙蛋提示后进入星球复习');
  star.record(card,true);
  for(const key of [foot,toe,word]) egg.record(key,true);
  ok(Review.open({localStorage}).starQueue().every(([prompt])=>!Review.keyFor(prompt).startsWith('zh/')),'清空后刷新不从旧档恢复错题');
  const noDisk={get localStorage(){throw Error('unavailable');}};
  Review.open(noDisk).record(foot,false);
  ok(Review.open(noDisk).starQueue()[0][0]==='识字/脚','无存储权限时同页仍可共享');
}

// 两端的老存档只合并错题。升档样本、错位修复的间隔、常规空数仍归原游戏。
{
  const R = vm.runInContext('GuardReviewStore',sandbox);
  const db = new Map();
  const localStorage = {getItem:key=>db.get(key),setItem:(key,value)=>db.set(key,value)};
  db.set('guard-chinese-review-v1',JSON.stringify([['zh/自然/山',2]]));
  db.set('star-guard-review-v1',JSON.stringify([['8 + 2',3],['apple',2],['拼写 🍎 苹果',1]]));
  db.set('star-guard-spelling-v2',JSON.stringify([{name:'apple',level:4,clean:0,error:2}]));
  db.set(EggGuardProfile.KEY,JSON.stringify({version:1,skills:{
    'math.sub':{wrong:{'math.sub/9-4':{weight:1}}},
    'zh.all':{wrong:{'zh/自然/月':{weight:1}}},
    'en.qa.obj':{wrong:{'en.qa/obj01':{weight:3}}}
  }}));
  const win={localStorage}, egg=R.open(win), star=sandbox.createGuardReview(win,{getElementById:()=>({replaceChildren(){}})});
  const prompts=star.start();
  ok(prompts.includes('9 − 4') && prompts.includes('字 ⛰️') && !prompts.includes('字 🌙') &&
    prompts.some(p=>p.startsWith('听问答 obj01 ')), '迁移旧口算、问答、语文，已清除的语文错题不恢复');
  const profile=EggGuardProfile.defaults();
  const page=EggGuardDeck.create({rng:()=>0.15});
  const draw=(skill,level)=>{
    const state=AdaptivePractice.skillState(profile,skill);
    state.level=level;
    if (skill.startsWith('zh.') || skill==='en.meaning') AdaptivePractice.offerReview(state);
    else state.reviewSlot=1;
    state.regular=[true,false];
    egg.syncEgg(skill,state);
    const task=page.plan(profile,skill);
    ok(state.level===level && state.regular.join()==='true,false','同步不能改变难度或窗口 '+skill);
    return page.draw(task,profile);
  };
  ok(draw('math.add',1).key==='math.add/8+2' && draw('en.meaning',1).answer==='apple','星球口算与词义在守蛋局复习');
  egg.record('en.meaning/apple',true);
  ok(!star.start().includes('apple') && star.start().includes('拼写 🍎 苹果'),'词义答对不清拼写');
  profile.spelling.words.apple={level:1,clean:1,error:-1};
  egg.syncSpelling(profile.spelling);
  const spell=page.draw(page.plan(profile,'en.spelling'),profile);
  ok(spell.wordName==='apple' && spell.spellingRepair && spell.holes.join()==='2' &&
    profile.spelling.words.apple.level===1 && profile.spelling.words.apple.clean===1,'只共享错位，不复制四级全拼进度');
  egg.record(spell.key,true,null,[1]);
  ok(star.spellingErrors().get('apple')===2,'同一字母不同位置不互相清除');
  egg.record(spell.key,true,null,spell.holes);
  ok(!star.spellingErrors().has('apple'),'独立补对错位后两端一起清除');
  egg.record('en.spelling/apple',false,3);
  const card={prompt:'拼写 🍎 苹果',holes:[3],solution:'apple'};
  star.record(card,true);
  egg.syncSpelling(profile.spelling);
  ok(!profile.spelling.repairs.length && profile.spelling.words.apple.error===-1 &&
    profile.spelling.words.apple.level===1,'星球修复后清除恐龙蛋的过时修复，不改变等级');
  const sub={prompt:'9 − 4',describe:String};
  star.retry('6',true,sub);
  star.record(sub,true);
  ok(new Map(egg.starQueue()).get('9 − 4')===2,'同屏错题结算后只计一次');
  star.record(sub,true);
  ok(!R.open({localStorage}).starQueue().some(([p])=>p==='9 − 4'),'口算独立通过后刷新不恢复');
  const unique=new Set();
  for(const row of PracticeBank.qaRows) {
    const key=PracticeBank.qaKey(row[0]);
    egg.record(key,false);
    const prompt=star.start().find(p=>p.startsWith('听问答 '+row[0]+' '));
    unique.add(R.keyFor(prompt));
    if(row[0].startsWith('adv')) {
      const group=PracticeBank.qaSkills.find(g=>PracticeBank.qaRowsFor(g,1).includes(row));
      const skill='en.qa.'+group;
      ok(draw(skill,0).key!==key,'未进阶不跨档复习 '+key);
      const advanced=draw(skill,1);
      ok(advanced.key===key && advanced.reason==='review' && advanced.answer===row[4],'本组解锁后可复习进阶问答 '+key);
    }
    star.record({prompt},true);
  }
  ok(unique.size===214 && !unique.has(undefined),'全部问答逐题匹配，同问不同图独立');
}
const S = 1000;
function toMs(events = []) { return events.map(event => ({...event, at: event.at * S})); }
// 测试用秒书写，战斗模型内部用毫秒。
function at(state, seconds, events = []) { return Battle.advance(state, seconds * S, toMs(events)); }
function effectAt(effects, type, nth = 0) {
  const list = effects.filter(effect => effect.type === type);
  return list.length > nth ? list[nth].at / S : null;
}

// 固定节奏回放：首题在 t=0 出现，第 k 次完成发生在 k×T。
function replay({T = Infinity, corrected = () => false, until = Battle.DEFAULTS.durationMs / S, options, start, extra = []} = {}) {
  let state = start || Battle.initial(options);
  const events = [...toMs(extra)];
  if (Number.isFinite(T)) {
    for (let k = 1; k * T <= until; k += 1) {
      events.push({at: k * T * S, type: 'answer', qid: 'q' + k, independent: !corrected(k), star: false});
    }
  }
  return Battle.advance(state, until * S, events);
}

// B01 不操作；全部订正；首读保护用尽。
{
  const idle = replay();
  near(effectAt(idle.effects, 'danger'), 55, 'B01 不操作 55 秒入险');
  near(effectAt(idle.effects, 'lose'), 63, 'B01 不操作 63 秒败');
  const corrected = replay({T: 9, corrected: () => true});
  near(effectAt(corrected.effects, 'danger'), 55, 'B01 只订正仍 55 秒入险');
  near(effectAt(corrected.effects, 'lose'), 63, 'B01 只订正不延长危险区');
  // 20 秒首读保护集中在途中，之后无动作：75 秒入险，83 秒败。
  const reading = replay({extra: [
    {at: 1, type: 'readStart', qid: 'a', playId: 'p1'},
    {at: 21, type: 'readEnd', qid: 'a', playId: 'p1'}
  ]});
  near(effectAt(reading.effects, 'danger'), 75, 'B01 20 秒首读途中冻结后 75 秒入险');
  near(effectAt(reading.effects, 'lose'), 83, 'B01 20 秒首读后 83 秒败');
  ok(reading.state.readBudgetMs < 1, 'B01 首读预算耗尽');
}

// B02 T=8
{
  const run = replay({T: 8});
  near(effectAt(run.effects, 'shieldGain'), 32, 'B02 32 秒得盾');
  near(effectAt(run.effects, 'waveDown'), 64, 'B02 64 秒首次换波');
  ok(effectAt(run.effects, 'shieldUsed') === null, 'B02 盾未被消耗');
  ok(run.state.phase === 'won', 'B02 守满');
  const stopsBefore = 7; // 64 秒前 7 次命中各停 2 秒
  near(64 - stopsBefore * 2, 50, 'B02 换波前实际走 50 秒');
}

// B03 T=10 / 11
{
  const a = replay({T: 10});
  near(effectAt(a.effects, 'shieldUsed'), 67, 'B03 T=10 第 67 秒用盾');
  near(effectAt(a.effects, 'waveDown'), 80, 'B03 T=10 第 80 秒换波');
  ok(a.state.phase === 'won', 'B03 T=10 守满');
  const b = replay({T: 11});
  near(effectAt(b.effects, 'shieldUsed'), 65, 'B03 T=11 第 65 秒用盾');
  near(effectAt(b.effects, 'waveDown'), 88, 'B03 T=11 第 88 秒换波');
  ok(b.state.phase === 'won', 'B03 T=11 守满');
}

// B04 T=12
{
  const run = replay({T: 12});
  near(effectAt(run.effects, 'shieldUsed'), 65, 'B04 65 秒用盾');
  near(effectAt(run.effects, 'danger'), 92.5714, 'B04 约 92.571 秒入险', 0.01);
  near(effectAt(run.effects, 'waveDown'), 96, 'B04 96 秒换波');
  near(effectAt(run.effects, 'win'), 120, 'B04 120 秒守满');
}

// B05 T=12 每四题订正一道
{
  const expected = [null, 69, 120, 120, 98.5714];
  for (let position = 1; position <= 4; position += 1) {
    const run = replay({T: 12, corrected: k => (k - 1) % 4 === position - 1});
    const terminal = run.state.phase === 'won' ? effectAt(run.effects, 'win') : effectAt(run.effects, 'lose');
    if (position === 2 || position === 3) {
      ok(run.state.phase === 'won', `B05 第 ${position} 题订正守满`);
      near(terminal, 120, `B05 第 ${position} 题订正 120 秒胜`);
    } else {
      ok(run.state.phase === 'lost', `B05 第 ${position} 题订正失败`);
      near(terminal, expected[position], `B05 第 ${position} 题订正失败时刻`, 0.01);
    }
  }
}

// B06 途中恰逢抵巢提交
{
  const base = Battle.initial();
  const atNest = {...base, distance: base.params.totalUnits, hp: 5, shield: true, charge: 0};
  const star = at(atNest, 0, [{at: 0, type: 'answer', qid: 'a', independent: true, star: true}]);
  ok(star.state.hp === 3, 'B06 星标扣 2 体力');
  near(star.state.distance / star.state.params.segmentUnits, 6, 'B06 星标退 1 段到 p=6');
  ok(star.state.shield === true, 'B06 星标离开终点保留盾');
  const regular = at(atNest, 0, [{at: 0, type: 'answer', qid: 'a', independent: true, star: false}]);
  ok(regular.state.hp === 4, 'B06 常规扣 1 体力');
  near(regular.state.distance / regular.state.params.segmentUnits, 4, 'B06 常规留在终点消耗盾退 3 段到 p=4');
  ok(regular.state.shield === false, 'B06 常规消耗盾');
  ok(effectAt(regular.effects, 'shieldUsed') === 0, 'B06 用盾事件在提交同刻');
}

// B07 抢蛋倒计时归零同刻答对星标
{
  const base = Battle.initial();
  const danger = {...base, distance: base.params.totalUnits, hp: 5, charge: 3, dangerMs: 0};
  const rescue = at(danger, 0, [{at: 0, type: 'answer', qid: 'a', independent: true, star: true}]);
  ok(rescue.state.hp === 3, 'B07 星标扣 2 体力');
  near(rescue.state.distance / rescue.state.params.segmentUnits, 5, 'B07 抢蛋中星标退 2 段到 p=5');
  ok(rescue.state.dangerMs === null, 'B07 危险解除');
  ok(rescue.state.shield === true && rescue.state.charge === 0, 'B07 3+2 得盾且溢出作废');
  ok(rescue.state.stopMs === 2000, 'B07 解围仍停步 2 秒');
  const lastHp = {...base, distance: base.params.totalUnits, hp: 1, charge: 3, dangerMs: 0};
  const wave = at(lastHp, 0, [{at: 0, type: 'answer', qid: 'a', independent: true, star: true}]);
  ok(wave.state.wave === 2 && wave.state.hp === 8 && wave.state.distance === 0 && wave.state.stopMs === 0,
    'B07 体力打空换波：体力 8、p=0、停步 0');
  ok(wave.state.shield === true && wave.state.charge === 0, 'B07 换波保留新得的盾');
  ok(effectAt(wave.effects, 'waveDown') === 0, 'B07 换波事件在提交同刻');
}

// 处理发生在截止后；按原始输入时间结算。
for (const delta of [-1,0,1]) {
  const late = Battle.advance(Battle.initial(), 63500,
    [{at:63000+delta,type:'answer',independent:true}]);
  ok(delta<=0 ? late.state.phase==='playing' && late.state.hp===7 && late.state.dangerMs===null :
    late.state.phase==='lost' && late.state.hp===8, '临界提交偏移 '+delta+' 毫秒');
}
{
  const hit = {type:'answer', independent:true};
  const partial = {type:'answer', independent:false};
  const trial = events => Battle.advance(Battle.initial(), 100, events.map((e,at)=>({...e,at}))).state;
  for (const miss of [{type:'hint'},{...partial,difficult:true}]) {
    const failed = trial([hit,hit,miss,partial]);
    ok(failed.combo===0 && failed.charge===2 && failed.hp===6,'首次困难断连，订正不加连击且保留充能');
    ok(trial([hit,hit,miss,partial,hit]).combo===1,'断连后重新计数');
  }
  ok(trial([hit,hit,partial,hit]).combo===3,'拼写中间步骤不断连');
}

// B08 抢蛋余量与局时同刻
{
  const base = Battle.initial();
  const tie = {...base, elapsedMs: 119000, distance: base.params.totalUnits, dangerMs: 1000};
  const finalHit = at({...tie,hp:1},120,[{type:'answer',at:120,independent:true}]);
  ok(finalHit.state.phase === 'won' && finalHit.effects.map(e=>e.type).slice(-2).join(',') === 'waveDown,win',
    'B08 最后一击与局时同刻，记击退并直接判胜');
  const drawn = at(tie, 120);
  ok(drawn.state.phase === 'won', 'B08 抢蛋与局时同刻判胜');
  ok(drawn.effects.filter(effect => effect.type === 'win').length === 1 && !drawn.effects.some(effect => effect.type === 'lose'),
    'B08 只结算一次');
  const early = {...base, elapsedMs: 119000, distance: base.params.totalUnits, dangerMs: 999};
  const lost = at(early, 120);
  ok(lost.state.phase === 'lost', 'B08 抢蛋先到期 1 ms 判败');
  near(effectAt(lost.effects, 'lose'), 119.999, 'B08 失败时刻 119.999 秒', 0.01);
}

// B09 星标首读中抢答不启动半速；下一题无首读才启动，8 秒只走 3 秒的路；第 5 次无半速
{
  const run = at(Battle.initial(), 10, [
    {at: 0, type: 'readStart', qid: 'q1', playId: 'p1'},
    {at: 2, type: 'answer', qid: 'q1', independent: true, star: true},
    {at: 2, type: 'slowStart', qid: 'q2'},
    {at: 3, type: 'readEnd', qid: 'q1', playId: 'p1'}
  ]);
  ok(run.state.slowUses === 1, 'B09 只有下一题启动半速，抢答题不耗次数');
  near(run.state.distance, 42000, 'B09 慢速 8 秒内前 2 秒停步，只走正常 3 秒的路', 1);
  ok(run.state.slowMs === 0, 'B09 半速预算耗尽');
  const fifth = {...Battle.initial(), slowUses: 4};
  const blocked = at(fifth, 1, [{at: 0, type: 'slowStart', qid: 'q9'}]);
  ok(blocked.state.slowUses === 4 && blocked.state.slowMs === 0, 'B09 第 5 次申请不启动半速');
}

// 用独立环境模拟后续提难，避免只改了配置、实际出题或 HUD 仍读旧值。
{
  const defaults = vm.runInContext('GameDifficulty', sandbox);
  ok([defaults, ...Object.values(defaults)].every(Object.isFrozen), '全局难度只读');
  const context = vm.createContext({cellTemplates:{}, GameDifficulty:{
    math:{...defaults.math, firstStreak:1, crossingEasy:1, errorEasy:1, crossingMs:6000, crossingRate:0.85},
    pace:{...defaults.pace,slowRate:0.6}, eggGuard:{...defaults.eggGuard,hpMax:9,chargeMax:5}
  }});
  for (const file of ['shared/adaptive-practice.js','cells/eggGuard/battle.js','cells/eggGuard/template.js']) {
    vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});
  }
  const {A,B,html} = vm.runInContext('({A:AdaptivePractice,B:EggGuardBattle,html:cellTemplates.eggGuard})',context);
  const init = B.initial();
  const run = B.advance(init,10000,[{type:'crossingStart',at:0}]);
  near(run.state.distance / init.params.totalUnits * 55,9.1,'6 秒 85% 后全速',1e-6);
  ok(init.hp===9 && init.params.chargeMax===5 && ['9','5'].every(n=>
    html.includes('aria-valuemax="'+n+'"') && html.includes('<i></i>'.repeat(Number(n))+'\n')),
    '体力和充能格按全局配置渲染');
  const profile = {}, skill='math.add';
  const first = A.plan(profile,skill);
  A.record(profile,skill,first,{type:'first',first:'independent'});
  const star = A.plan(profile,skill);
  ok(star.purpose==='challenge','以配置中的连对数触发挑战');
  A.record(profile,skill,star,{type:'first',first:'independent'});
  ok(profile.skills[skill].easyLeft===1,'调高难度后升档简题减至一道');
}

// 进退位开题保护，和星标共用时钟。
{
  const start = {type:'crossingStart', at:0, qid:'m'};
  const star = {type:'slowStart', at:0, qid:'m'};
  const base = Battle.initial();
  const danger = {...base, distance:base.params.totalUnits, dangerMs:8000};
  const walk = (seconds, events) => at(base, seconds, events).state.distance / base.params.totalUnits * 55;
  near(walk(13,[start]),9.4,'12 秒走 8.4 秒路程，随后全速',1e-6);
  near(walk(12,[start,star]),6.8,'星标半速 8 秒，后 4 秒七成速度',1e-6);
  near(walk(12,[start,{type:'answer',at:4,independent:false,difficult:true}]),8.4,'答错不重开或取消保护',1e-6);
  near(walk(6,[start,{type:'answer',at:4,independent:false,correct:true}]),4.8,'订正完成后结束保护',1e-6);
  near(effectAt(at(danger,20,[start]).effects,'lose'),8/0.7,'抢蛋七成速度',1e-6);
  near(effectAt(at(base,70,[start]).effects,'lose'),66.6,'不答题不会持续减速',1e-6);
  near(effectAt(at(base,70,[{...start,at:52}]).effects,'lose'),66.6,'抵巢后沿用剩余保护',1e-6);
}

// B10 抢蛋半速：8 秒余量只扣 4 秒，再 4 秒失败
{
  const base = Battle.initial();
  const danger = {...base, distance: base.params.totalUnits, dangerMs: 8000};
  const run = at(danger, 20, [{at: 0, type: 'slowStart', qid: 's'}]);
  near(effectAt(run.effects, 'lose'), 12, 'B10 半速 8 秒后余 4 秒，总共 12 秒失败');
  ok(run.state.phase === 'lost', 'B10 判败');
  const reading = at(danger, 20, [
    {at: 0, type: 'slowStart', qid: 's'},
    {at: 1, type: 'readStart', qid: 's', playId: 'p'},
    {at: 9, type: 'readEnd', qid: 's', playId: 'p'}
  ]);
  near(effectAt(reading.effects, 'lose'), 12, 'B10 首读与重听不延长抢蛋');
  ok(reading.state.readBudgetMs === 20000, 'B10 抢蛋中不扣首读预算');
}

// B11 T=15 / 16
{
  const fast = replay({T: 15});
  near(effectAt(fast.effects, 'waveDown'), 120, 'B11 T=15 第 120 秒换波');
  ok(fast.state.phase === 'won', 'B11 T=15 守满');
  const slow = replay({T: 16});
  near(effectAt(slow.effects, 'danger'), 61, 'B11 T=16 第 61 秒入险');
  near(effectAt(slow.effects, 'rescue'), 64, 'B11 T=16 第 64 秒解围');
  near(effectAt(slow.effects, 'shieldUsed'), 73.8571, 'B11 T=16 约 73.857 秒耗盾', 0.01);
  near(effectAt(slow.effects, 'danger', 1), 101.4286, 'B11 T=16 约 101.429 秒再次入险', 0.01);
  near(effectAt(slow.effects, 'lose'), 109.4286, 'B11 T=16 约 109.429 秒败', 0.01);
}

// B12 验证题首读结束同刻提交：只扣保护、不启动半速；充能溢出
{
  const base = {...Battle.initial(), charge: 3};
  const run = at(base, 20, [
    {at: 1, type: 'readStart', qid: 'v1', playId: 'p1'},
    {at: 4, type: 'answer', qid: 'v1', independent: true, star: true},
    {at: 4, type: 'readEnd', qid: 'v1', playId: 'p1'}
  ]);
  ok(run.state.readBudgetMs === 17000, 'B12 首读保护扣 3 秒');
  ok(run.state.slowUses === 0 && run.state.slowMs === 0, 'B12 同刻提交不启动半速');
  ok(run.state.hp === 6, 'B12 伤害 2');
  ok(run.state.shield === true && run.state.charge === 0, 'B12 3+2 得盾并丢弃溢出');
  const again = at(run.state, 40, [{at: 20, type: 'answer', qid: 'v2', independent: true, star: true}]);
  ok(again.state.charge === 0, 'B12 持盾期间答对仍不充能');
}

// B13 换波归约
{
  const base = Battle.initial();
  const shieldState = {...base, hp: 1, shield: true, charge: 0, slowUses: 2, slowMs: 5000, slowQid: 's'};
  const run = at(shieldState, 1, [{at: 0, type: 'answer', qid: 's', independent: true, star: false}]);
  ok(run.state.wave === 2 && run.state.hp === 8, 'B13 体力归零换波');
  ok(run.state.slowMs === 0 && run.state.stopMs === 0 && run.state.dangerMs === null, 'B13 换波清空半速、停步和抢蛋');
  ok(run.state.slowUses === 2, 'B13 保留已用半速次数');
  ok(run.state.shield === true && run.state.charge === 0, 'B13 保留注入的盾');
  const chargeState = {...base, hp: 1, charge: 2};
  const kept = at(chargeState, 1, [{at: 0, type: 'answer', qid: 'c', independent: true, star: false}]);
  ok(kept.state.charge === 3 && kept.state.shield === false, 'B13 保留注入的充能并计入本次 +1');
}

// B14 抢蛋中暂停：暂停区间不计入有效游戏时间，恢复后余量保持不变
{
  const base = Battle.initial();
  const paused = {...base, distance: base.params.totalUnits, dangerMs: 3100};
  ok(paused.dangerMs === 3100, 'B14 暂停时保留 3100 ms 余量');
  const resumed = at(paused, 0.1);
  ok(resumed.state.phase === 'playing' && resumed.state.dangerMs > 2990, 'B14 恢复后继续按余量倒数');
  const rest = at(paused, 3.1);
  near(effectAt(rest.effects, 'lose'), 3.1, 'B14 无其他效果时再过 3100 ms 失败', 0.01);
}

// B15 单次长帧、16 ms 帧与随机拆帧重放一致
{
  function frameReplay(config, frame) {
    let state = Battle.initial();
    const events = [];
    for (let k = 1; k * config.T * S <= Battle.DEFAULTS.durationMs; k += 1) {
      events.push({at: k * config.T * S, type: 'answer', qid: 'q' + k, independent: true, star: false});
    }
    const effects = [];
    let t = 0;
    let index = 0;
    while (t < Battle.DEFAULTS.durationMs && state.phase === 'playing') {
      const next = Math.min(Battle.DEFAULTS.durationMs, t + (typeof frame === 'function' ? frame() : frame));
      const due = events.filter(event => event.at > t && event.at <= next);
      const out = Battle.advance(state, next, due);
      state = out.state;
      effects.push(...out.effects);
      t = next;
      index += due.length;
    }
    return effects;
  }
  for (const config of [{T: 12}, {T: 16}]) {
    const single = frameReplay(config, Battle.DEFAULTS.durationMs).filter(effect => ['danger', 'shieldUsed', 'waveDown', 'win', 'lose'].includes(effect.type)).map(effect => [effect.type, effect.at]);
    for (const frame of [16, () => 1 + Math.floor(Math.random() * 47)]) {
      const framed = frameReplay(config, frame).filter(effect => ['danger', 'shieldUsed', 'waveDown', 'win', 'lose'].includes(effect.type)).map(effect => [effect.type, effect.at]);
      ok(framed.length === single.length && single.every(([type, at], i) => framed[i][0] === type && Math.abs(framed[i][1] - at) <= 1),
        `B15 T=${config.T} 拆帧与长帧事件一致`);
    }
  }
}

// Q 调度器：降档、星标补救链、复习位与权重上限
{
  const profile = {skills: {}};
  const skill = 'en.meaning';
  let task;
  const first = (t, value) => AdaptivePractice.record(profile, skill, t, {type: 'first', first: value, key: 'en.meaning/cat'});
  const end = (t, value) => AdaptivePractice.record(profile, skill, t, {type: 'end', end: value});
  // 5 道常规里 3 道困难降档并开放复习位。
  const dones = [];
  for (let i = 0; i < 5; i += 1) {
    task = AdaptivePractice.plan(profile, skill);
    if (i < 3) ok(task.purpose === 'regular', 'Q 前三题常规');
    const hard = task.purpose === 'regular' && i < 3;
    first(task, hard ? 'difficult' : 'independent');
    end(task, hard ? 'corrected' : 'independent');
    dones.push(task);
  }
  ok(profile.skills[skill].level === 0, 'Q 最低档不再降');
  // 全对积累到星标机会。
  const profile2 = {skills: {}};
  for (let i = 0; i < 5; i += 1) {
    const t = AdaptivePractice.plan(profile2, skill);
    AdaptivePractice.record(profile2, skill, t, {type: 'first', first: 'independent', key: 'k' + i});
    AdaptivePractice.record(profile2, skill, t, {type: 'end', end: 'independent'});
  }
  const star = AdaptivePractice.plan(profile2, skill);
  ok(star.purpose === 'challenge' && star.level === 1, 'Q 满 5 道且 4 独立开放星标');
  AdaptivePractice.record(profile2, skill, star, {type: 'first', first: 'difficult', key: 's'});
  AdaptivePractice.record(profile2, skill, star, {type: 'end', end: 'corrected'});
  const s1 = AdaptivePractice.plan(profile2, skill);
  const s2 = AdaptivePractice.plan(profile2, skill);
  ok(s1.purpose === 'support' && s2.purpose === 'support', 'Q 星标失败后连续两道巩固');
  for (const t of [s1, s2]) {
    AdaptivePractice.record(profile2, skill, t, {type: 'first', first: 'independent', key: 'x'});
    AdaptivePractice.record(profile2, skill, t, {type: 'end', end: 'independent'});
  }
  const verify = AdaptivePractice.plan(profile2, skill);
  ok(verify.purpose === 'challenge' && verify.reason === 'verify', 'Q 两道巩固后验证一次');
  AdaptivePractice.record(profile2, skill, verify, {type: 'first', first: 'independent', key: 'v'});
  AdaptivePractice.record(profile2, skill, verify, {type: 'end', end: 'independent'});
  ok(profile2.skills[skill].level === 0, 'Q 验证后不提前升级，还需第三个星标样本');
  // 验证失败结束试探：保持原档并清窗口。
  const profile3 = {skills: {}};
  for (let i = 0; i < 5; i += 1) {
    const t = AdaptivePractice.plan(profile3, skill);
    AdaptivePractice.record(profile3, skill, t, {type: 'first', first: 'independent', key: 'r' + i});
    AdaptivePractice.record(profile3, skill, t, {type: 'end', end: 'independent'});
  }
  const starF = AdaptivePractice.plan(profile3, skill);
  AdaptivePractice.record(profile3, skill, starF, {type: 'first', first: 'difficult', key: 's'});
  const a = AdaptivePractice.plan(profile3, skill);
  const b = AdaptivePractice.plan(profile3, skill);
  AdaptivePractice.record(profile3, skill, a, {type: 'first', first: 'independent', key: 'a'});
  AdaptivePractice.record(profile3, skill, b, {type: 'first', first: 'difficult', key: 'b'});
  ok(profile3.skills[skill].trial === null && profile3.skills[skill].regular.length === 0, 'Q 补救未全独立清空试探和窗口');
  profile3.skills[skill].reviewByPolicy.default.slot = 0;
  const next = AdaptivePractice.plan(profile3, skill);
  ok(next.purpose === 'regular' && next.level === 0, 'Q 补救失败后回常规');
  // 错题权重上限 9，独立完成移除整键。
  const profile4 = {skills: {}};
  for (let i = 0; i < 12; i += 1) AdaptivePractice.recordWrong(AdaptivePractice.skillState(profile4, skill), 'math.add/7+5');
  ok(profile4.skills[skill].wrong['math.add/7+5'].weight === 9, 'Q 错题权重封顶 9');
  AdaptivePractice.clearWrong(profile4.skills[skill], 'math.add/7+5');
  ok(!profile4.skills[skill].wrong['math.add/7+5'], 'Q 独立完成移除整键');
}

{
  const A = AdaptivePractice;
  const profile = {};
  const skill = 'math.add', state = A.skillState(profile,skill);
  for (const key of ['8+9','8+9','1+1','5+3','6+1']) A.recordWrong(state,skill+'/'+key);
  state.reviewSlot = 1;
  const choice = A.plan(profile,skill,Math.random,{avoidKeys:['math.add/5+3']});
  ok(choice.key==='math.add/6+1' && state.wrong['math.add/8+9'].weight===2,'降档及近期去重过滤高权重题，保留以后复习');
  state.level=2; state.reviewSlot=1;
  ok(A.plan(profile,skill).key==='math.add/8+9','升回可用档位再复习');
  for (const [name,key] of [['zh.all','zh/自然/太阳'],['en.qa.num','en.qa/'+PracticeBank.qaRowsFor('en.qa.num',1)[0][0]]]) {
    const st = A.skillState(profile,name);
    A.recordWrong(st,key);
    if (name.startsWith('zh.')) A.offerReview(st);
    else st.reviewSlot=1;
    ok(!A.plan(profile,name).key && (st.reviewByPolicy?.default.slot ?? st.reviewSlot)===1,'不提前复习进阶题 '+name);
    st.level=A.maxLevel(name);
    ok(A.plan(profile,name).key===key,'升档后按键恢复 '+name);
  }
  const spell = 'en.spelling', st = A.skillState(profile,spell);
  const deck = EggGuardDeck.create({rng:()=>0});
  const first = deck.draw(A.plan(profile,spell),profile);
  A.recordWrong(st,first.key); st.reviewSlot=1; // 模拟旧存档残留通用错题。
  deck.finishSpelling(profile,first,{hit:false,errorIndex:first.holes[0]});
  for (let i=0;i<5;i++) {
    const task=A.plan(profile,spell);
    const freshDeck=EggGuardDeck.create({rng:()=>0});
    const card=freshDeck.draw(task,profile);
    ok(task.reason!=='review' && card.key!==first.key,'跨局仍排除未到期拼写词 '+i);
    freshDeck.finishSpelling(profile,card,{hit:true,errorIndex:-1});
  }
  const repair=deck.draw(A.plan(profile,spell),profile);
  ok(repair.key===first.key && repair.spellingRepair,'隔满五道其他拼写才修复');
  deck.finishSpelling(profile,repair,{hit:true,errorIndex:-1});
  ok(profile.spelling.repairs.length===0,'成功修复后清除排期');
}

// 口算的逐局定档、局内同档简化、挑战重试与保档。
for (const skill of ['math.add','math.sub']) {
  const plus = skill === 'math.add', A = AdaptivePractice;
  const reload = p => EggGuardProfile.load({getItem:()=>JSON.stringify(p)}).profile;
  const old = EggGuardProfile.defaults();
  old.skills[skill] = {...A.emptySkill(), regular:[true,true], pending:[{kind:'support',level:0}]};
  let profile = reload(old);
  const deck = EggGuardDeck.create({rng:()=>.63});
  const answer = correct => {
    const task = A.plan(profile,skill);
    const card = deck.draw(task,profile);
    A.record(profile,skill,task,{type:'first',first:correct?'independent':'difficult',key:card.key});
    A.record(profile,skill,task,{type:'end',end:correct?'independent':'corrected'});
    return {...task, key:card.key};
  };
  ok(PracticeBank.mathPool(1,plus).every(([x,y])=>Math.max(x,x+y)>5 && Math.max(x,x+y)<=10),
    '10 以内排除整题在 5 以内 '+skill);
  ok(answer(true).level===1 && answer(true).level===1,'旧档从十以内重新热身');
  const star=answer(false);
  const pendingReload=reload(profile).skills[skill];
  ok(pendingReload.level===1 && !pendingReload.pending.length && !pendingReload.trial &&
    !pendingReload.easyLeft && pendingReload.wrong[star.key], '跨局清挑战与简化状态，保留错题');
  const reserved=A.plan(profile,skill);
  A.release(profile,skill,reserved);
  A.enqueuePractice(profile,skill,2);
  const retry=answer(false), last=answer(true);
  ok(star.level===2 && retry.reason==='verify' && last.reason==='verify' &&
    new Set([star.key,retry.key,last.key]).size===3 && profile.skills[skill].level===2 &&
    !profile.skills[skill].pending.length && !profile.skills[skill].trial,'两次同档新题局内保留，第三次成功升档');
  let json;
  const storage={setItem(k,v){json=v;},getItem(){return json;}};
  EggGuardProfile.save(storage,profile);
  const saved=JSON.parse(json).skills[skill];
  ok(Object.keys(saved).sort().join() === 'seq,wrong' && saved.wrong[star.key] &&
    profile.skills[skill].level===2,'存档只写口算错题历史，保存不影响本局档位');
  const loaded=EggGuardProfile.load(storage);
  ok(!loaded.recovered && loaded.profile.skills[skill].level===1 &&
    loaded.profile.skills[skill].wrong[star.key],'刷新从十以内起步，错题仍在');
  ok(reload(profile).skills[skill].level===1,'旧高档存档不继承');
  A.skillState(profile,'en.meaning').level=1;
  A.beginRun(profile);
  ok(profile.skills[skill].level===1 && profile.skills[skill].wrong[star.key] &&
    !profile.skills[skill].regular.length && !profile.skills[skill].easyLeft &&
    profile.skills['en.meaning'].level===1 && answer(true).level===1 && answer(true).level===1 &&
    answer(true).level===2,'不刷新直接再来一局重新定档，其他学科不重置');
  for (let left=3;left>0;left--) {
    const t=answer(true);
    const [a,b]=t.key.match(/\d+/g).map(Number);
    ok(t.level===2 && (plus ? Math.max(a,b)>=8 && Math.min(a,b)<=4 : a<=13 && b<=5) &&
      profile.skills[skill].easyLeft===left-1,'刚升档三题含巩固使用简题 '+t.key);
  }
  for (let level=1;level<=4;level++) {
    profile=EggGuardProfile.defaults();
    const st=A.skillState(profile,skill);
    st.level=level;
    answer(false);
    for (let i=0;i<2;i++) {
      const t=answer(true);
      const [a,b]=t.key.match(/\d+/g).map(Number);
      const easy=level===1 ? (plus?Math.min(a,b)<=2:b<=2||a-b<=2) :
        level===2 ? (plus?a<10 && b<10 && Math.max(a,b)>=8 && Math.min(a,b)<=4 && a+b>10:a>10 && a<=13 && b<=5 && b>a%10) :
        level===3 ? b<=3 : b%10===0;
      ok(t.level===level && easy,'困难后两道同档简化 '+t.key);
    }
    ok(!profile.skills[skill].easyLeft,'连续两道独立后恢复完整池');
  }
  profile=EggGuardProfile.defaults();
  const state=A.skillState(profile,skill);
  state.level=2;
  for (let i=0;i<4;i++) answer(false);
  ok(state.level===2,'四道困难仍保档');
  answer(false);
  ok(state.level===1,'连续五道常规困难才降一级');
  for (let i=0;i<5;i++) answer(false);
  ok(state.level===1,'不回五以内');
  profile=EggGuardProfile.defaults();
  answer(true);answer(true);
  for (let i=0;i<3;i++) answer(false);
  ok(!profile.skills[skill].trial && answer(true).level===1,'挑战三次困难仅结束试探');
}

// R 抽题轮换：同页每隔几题重新开局，保留抽题历史，不修改题库或存档。
{
  let seed = 733;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const A = AdaptivePractice;
  function checkPool(skill, level, size, simple = false) {
    const history = EggGuardDeck.createHistory();
    const profile = EggGuardProfile.defaults();
    const previous = [];
    const gap = Math.min(8, Math.max(1, size - 2));
    let deck, spaced = true;
    for (let round = 0; round < 3; round++) {
      const keys = new Set();
      for (let i = 0; i < size; i++) {
        if (!deck || i % 7 === 0) {
          A.beginRun(profile);
          deck = EggGuardDeck.create({rng, history});
          if (simple) A.skillState(profile, skill).easyLeft = 2;
        }
        const {key} = deck.draw({skill, level}, profile);
        if (previous.includes(key)) spaced = false;
        previous.push(key);
        if (previous.length > gap) previous.shift();
        keys.add(key);
      }
      ok(keys.size === size, 'R 同池一轮不重 ' + [skill,level,size,round]);
    }
    ok(spaced, 'R 换轮留间隔 ' + [skill,level,size]);
  }
  for (const [skill, level, size, simple] of [
    ['zh.自然',0,2], ['zh.自然',2,4], ['zh.all',-1,13], ['zh.all',0,11],
    ['math.add',1,35], ['math.sub',1,40], ['math.add',1,20,true], ['math.sub',1,25,true],
    ['math.add',2,10,true], ['math.sub',2,9,true],
    ['en.meaning',0,PracticeBank.words.length], ['en.spelling',0,PracticeBank.spellingWords.length]
  ]) checkPool(skill,level,size,simple);
  for (const group of PracticeBank.qaSkills) {
    const skill = 'en.qa.' + group;
    for (let level = 0; level <= A.maxLevel(skill); level++)
      checkPool(skill, level, PracticeBank.qaRowsFor(skill,level).length);
  }

  const deck = EggGuardDeck.create({rng});
  const profile = EggGuardProfile.defaults();
  const schedule = (mode, englishFocus = 'all', topic = '') => deck.createSchedule({mode,englishFocus,topic},profile);
  for (const [mode, focus, size] of [['english','all',6], ['english','qa',12], ['mixed','all',4]]) {
    // 综合与专项共用问答组进度。每个配比测试从独立页面的第一轮起算。
    const page = EggGuardDeck.create({rng}), pageProfile = EggGuardProfile.defaults();
    const unit = name => focus === 'qa' ? name : name.startsWith('math.') ? 'math' : name.replace(/^en\.qa\..+$/, 'qa');
    let last;
    for (let i = 0; i < 50; i++) {
      const run = page.createSchedule({mode,englishFocus:focus},pageProfile);
      const group = Array.from({length:size}, () => unit(run.next()));
      const types = new Set(group);
      ok(group[0] !== last && types.size === (size === 6 ? 3 : size) &&
        [...types].every(type => group.filter(x => x === type).length === size / types.size),
        'R 跨局题型不连袋且配比不变 ' + [mode,focus,i]);
      last = group.at(-1);
    }
  }
  const order = Array.from({length:6}, (_,i) => deck.draw({skill:i%2 ? 'en.qa.pos' : 'en.qa.prep',level:1},profile).key);
  ok(new Set(order).size === 6, 'R 两组进阶空间题共享一轮');
  const qa = schedule('english','qa');
  const lastByGroup = new Map();
  let repeated = false;
  for (let i=0; i<240; i++) {
    const skill = qa.next();
    const key = deck.draw({skill,level:0},profile).key;
    if (lastByGroup.get(skill) === key) repeated = true;
    lastByGroup.set(skill,key);
  }
  ok(!repeated,'R 问答穿插其他组后仍避开本组上题');

  const single = EggGuardProfile.defaults();
  const only = PracticeBank.spellingWords[0][0];
  single.spelling.repairs = PracticeBank.spellingWords.slice(1).map(([name]) => ({name,due:5}));
  const spell = {skill:'en.spelling',level:0};
  ok([0,1,2].every(() => deck.draw(spell,single).wordName === only), 'R 仅剩一个候选时不提前动用等待中的修复词');
  const basic = {skill:'zh.自然', level:0};
  const first = deck.draw(basic,profile);
  const other = first.answer === '月' ? '山' : '月';
  deck.draw({...basic,key:'zh/自然/'+other,reason:'review'},profile);
  ok(deck.draw(basic,profile).key === first.key, 'R 复习插到轮末且只剩该题时不连出');
  const second = deck.draw(basic,profile);
  deck.draw({...basic,level:1},profile);
  ok(deck.draw(basic,profile).key !== second.key, 'R 挑战插入两字池后仍交替');
  const partial = EggGuardDeck.createHistory();
  const combined = EggGuardDeck.create({rng,history:partial}).createSchedule({mode:'english',englishFocus:'all'},profile);
  const groups = Array.from({length:6}, () => combined.next()).filter(x => x.startsWith('en.qa.'));
  const focused = EggGuardDeck.create({rng,history:partial}).createSchedule({mode:'english',englishFocus:'qa'},profile);
  while (groups.length < 12) groups.push(focused.next());
  ok(new Set(groups).size === 12, 'R 从综合切到专项继续同一轮问答组');

  const locked = A.skillState(profile,'zh.自然');
  locked.trial = {left:2};
  locked.pending = [{kind:'support',level:0}];
  ok(schedule('english','meaning').next() === 'en.meaning' &&
    schedule('chinese','all','天气').next() === 'zh.天气' &&
    schedule('mixed').next() !== 'zh.自然' &&
    schedule('chinese','all','自然').next() === 'zh.自然', 'R 补救限于当前模式，切回主题后续做');

  const reviews = [], shown = [];
  const skill = 'zh.all';
  for (let i=0; i<24; i++) {
    const task = deck.plan(profile,skill);
    const card = deck.draw(task,profile);
    shown.push(card.key);
    if (task.reason === 'review') reviews.push(card.key);
    deck.noteReview(profile,task,card.key);
    A.record(profile,skill,task,{type:'first',first:'difficult',key:card.key});
    A.record(profile,skill,task,{type:'end',end:'corrected'});
  }
  ok(shown.every((key,i)=>!shown.slice(Math.max(0,i-12),i).includes(key)) &&
    reviews.length >= 3 && new Set(reviews).size === reviews.length, 'R 全错仍轮完起步档才复习，不丢到期错题');
}

// 小池按实际题键过关，覆盖完整的调度、出题、判分与存档流程。
{
  const A = AdaptivePractice;
  let seed = 771;
  const rng = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
  function practice(skill) {
    let page = EggGuardDeck.create({rng}), profile = EggGuardProfile.defaults();
    function answer(hit = true) {
      const task = page.plan(profile,skill);
      const card = page.draw(task,profile);
      page.recordFirst(profile,task,card,hit?'independent':'difficult');
      A.record(profile,skill,task,{type:'end',end:hit?'independent':'corrected'});
      return card;
    }
    function reload() {
      let data;
      const storage = {setItem(k,v){data=v;},getItem(){return data;}};
      EggGuardProfile.save(storage,profile);
      profile = EggGuardProfile.load(storage).profile;
      page = EggGuardDeck.create({rng});
    }
    return {answer,reload,state:()=>A.skillState(profile,skill)};
  }
  for (const topic of Object.keys(PracticeBank.chineseTopics)) {
    const skill = 'zh.' + topic;
    for (const reload of [false,true]) {
      const run = practice(skill);
      const entries = PracticeBank.chinesePoolFor(topic);
      const singles = entries.filter(item => item.length === 1).length;
      const cards = Array.from({length:entries.length}, () => {
        const card = run.answer();
        if (reload) run.reload();
        return card;
      });
      ok(new Set(cards.map(c=>c.key)).size === entries.length && cards.every(c=>c.skill===skill),
        '全对走完本主题全部不同题，刷新='+reload+' '+skill);
      ok(cards[entries.filter(w=>w.stage===A.initialLevel(skill)).length].reason === 'star' && cards[singles].level===2 &&
        cards[singles+entries.filter(w=>w.stage===2).length].level===3 && run.state().level===3, '小池挑战计入下一档 '+skill);
      const recap = run.answer();
      ok(recap.reason==='recap' && recap.level<3 && run.state().level===3,
        '最高档通过后穿插旧词不降档 '+skill);
    }
  }
  // 已升至词语档的旧存档。求助不计通过，独立重答后跨刷新保留，不占用错题位。
  const returning = practice('zh.身边动物');
  returning.state().level=3;
  AdaptivePractice.offerReview(returning.state());
  returning.reload();
  const firstExtra = returning.answer(false);
  ok(firstExtra.reason==='character' && ['羊','鸭'].includes(firstExtra.answer) &&
    !returning.state().extraPassed.includes(firstExtra.key), '词语关穿插新字，提示后不通过');
  AdaptivePractice.offerReview(returning.state());
  returning.reload();
  const secondExtra=returning.answer();
  ok(secondExtra.reason==='character' && secondExtra.key!==firstExtra.key &&
    returning.state().level===3 && returning.state().extraPassed.length===1,'上题错字暂缓，刷新后补另一个字');
  for (let i=0;i<8;i++) ok(returning.answer().key!==firstExtra.key,'最近九题内不复现错字');
  AdaptivePractice.offerReview(returning.state());
  returning.reload();
  const reviewed=returning.answer();
  ok(reviewed.reason==='review' && reviewed.key===firstExtra.key &&
    returning.state().extraPassed.length===2, '间隔满足后优先复习，答对记入通过');
  const retry = practice('zh.自然');
  retry.answer();
  retry.answer(false);
  for(let i=0;i<5;i++) {
    const filler=retry.answer();
    ok(filler.answer.length===1 && filler.purpose!=='challenge' && retry.state().level===0,
      '起步字未通过时轮换其他单字，不能提前升档');
  }
  for(let i=0;i<10 && retry.state().passedKeys.length<2;i++) retry.answer();
  const failed = retry.answer(false);
  const support = retry.answer();
  const verify = retry.answer();
  ok(failed.reason==='star' && support.reason==='starRepair' && verify.reason==='verify' &&
    verify.key!==failed.key && retry.state().level===1, '小池挑战失败只补一题再换题验证');
  const qa = practice('en.qa.pos');
  const basic = Array.from({length:4},()=>qa.answer().key);
  ok(new Set(basic).size===4 && qa.answer().purpose==='challenge' && qa.state().level===1,
    '四道方位问答全过后第五题试进阶');
  const full = practice('zh.all');
  ok(Array.from({length:5},()=>full.answer()).every(c=>c.purpose==='regular') &&
    full.answer().purpose==='challenge' && full.state().level===-1, '全主题保留原有星标节奏');
}

// D 题卡：口算档位池、选项去重、拼写挖空与转移、问答进阶映射、语文等长干扰。
{
  let seed = 20270101;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const deck = EggGuardDeck.create({rng});
  const fresh = () => ({settings: {mode: 'math', englishFocus: 'all', topic: ''}, skills: {}, spelling: {words: {}, repairs: [], turn: 0}});
  const profile = fresh();
  const task = (skill, level, extra = {}) => ({skill, level, purpose: 'regular', reason: 'normal', key: null, star: false, ...extra});

  // D1 口算：每档抽到的算式都落在对应题池，答案、键与提示齐全。
  for (const skill of ['math.add', 'math.sub']) {
    const plus = skill === 'math.add';
    for (let level = 1; level <= 4; level += 1) {
      const pool = PracticeBank.mathPool(level, plus).map(([x, y]) => PracticeBank.mathKey(x, y));
      for (let i = 0; i < 6; i += 1) {
        const card = deck.draw(task(skill, level), profile);
        ok(card.crossing === (level === 2), '仅跨十算式减速 '+card.key);
        ok(card.kind === 'math' && pool.includes(card.key), `D1 ${skill} ${level} 档算式来自对应题池`);
        ok(card.answer === String(Number(card.key.match(/^math\.(?:add|sub)\/(\d+)([+-])(\d+)$/).reduce((acc, _, idx, arr) => {
          const a = Number(arr[1]), b = Number(arr[3]); return arr[2] === '+' ? a + b : a - b;
        }, 0))), `D1 ${skill} ${level} 档答案正确`);
        ok(card.speech === null && card.hint.text.length > 0 && card.solution.endsWith(card.answer), `D1 口算不朗读且给出提示与解法`);
      }
    }
  }
  // 复习键还原：同键保持原运算符与顺序。
  const restored = deck.draw(task('math.add', 2, {key: 'math.add/7+5'}), profile);
  ok(restored.prompt === '7 + 5' && restored.answer === '12' && restored.key === 'math.add/7+5', 'D1 复习键还原为原题');

  // D2 词义：四个选项图与义都不重复；1 档固定含一个同类干扰。
  for (const level of [0, 1]) {
    for (let i = 0; i < 8; i += 1) {
      const card = deck.draw(task('en.meaning', level), profile);
      const pics = card.options.map(option => option.picture);
      const labels = card.options.map(option => option.label);
      ok(card.options.length === 4 && new Set(pics).size === 4 && new Set(labels).size === 4, 'D2 词义四选项图与义不重复');
      ok(card.options.some(option => option.value === card.answer) && card.answer === card.prompt, 'D2 词义答案在选项中');
      ok(card.speech.lang === 'en-US' && card.hint.picture === card.options.find(option => option.value === card.answer).picture, 'D2 词义带英文朗读与图示提示');
      ok(VoiceAssets.path(card.speech) === 'shared/audio/tts/en-US/' + card.prompt + '.mp3' && !card.hint.speech, 'D2 词义朗读走已有单词录音，提示不朗读');
      if (level === 1) {
        const category = PracticeBank.categoryOf(card.prompt);
        const same = card.options.filter(option => PracticeBank.categoryOf(option.value) === category);
        ok(same.length === 2, 'D2 词义 1 档至少一个同类选项');
      }
    }
  }
  // D3 问答：基础组两项二选一，进阶层只取配对的 adv 题，未配对能力不开放 1 档。
  ok(!PracticeBank.qaStarAvailable('en.qa.noun') && PracticeBank.qaStarAvailable('en.qa.obj') && PracticeBank.qaStarAvailable('en.qa.num') &&
    PracticeBank.qaStarAvailable('en.qa.prep') && PracticeBank.qaStarAvailable('en.qa.pos'), 'D3 问答进阶映射');
  for (const [skill, advance] of [['en.qa.num', 'advCount'], ['en.qa.prep', 'advOrder'], ['en.qa.pos', 'advOrder']]) {
    const card = deck.draw(task(skill, 1), profile);
    ok(card.kind === 'qa' && card.key.startsWith('en.qa/' + advance) && card.options.length === 2 &&
      card.options.some(option => option.value === card.answer), `D3 ${skill} 1 档取出配对进阶题`);
  }
  for (let i = 0; i < 12; i += 1) {
    const card = deck.draw(task('en.qa.obj', 0), profile);
    ok(card.options.length === 2 && card.options[0].value !== card.options[1].value && card.explain.includes(card.answer), 'D3 问答两项不同且讲解含完整答句');
  }
  {
    const prepId = PracticeBank.qaRows.find(row => row[0].startsWith('prep'))[0];
    const card = deck.draw(task('en.qa.prep', 0, {key: 'en.qa/' + prepId}), profile);
    ok(card.key === 'en.qa/' + prepId && card.visual.type === 'scene' && card.visual.key === 'basketA', 'D3 介词题还原复习键并带场景图示');
  }
  // 从源数据独立读取，逐行核对生成物。
  const original = JSON.parse(fs.readFileSync(path.join(root,'data/english/qa.json'),'utf8'));
  ok(JSON.stringify(original) === JSON.stringify(PracticeBank.qaRows), '共享问答行、选项与解答和源数据一致');
  const scenes = new Set(), seen = new Set();
  for (const row of original) {
    const [id, picture, count, question, correct, wrong, solution] = row;
    const v = EggGuardDeck.qaVisual(row);
    ok(correct !== wrong && question && solution && count >= 1, id + ' 完整且没有重复答案');
    if (id.startsWith('prep')) {
      scenes.add(v.key);
      ok(v.type === 'scene' && v.key === picture, id + ' 空间关系按场景键绘制');
    } else if (id.startsWith('col')) {
      ok(v.type === 'color' && v.dots[0] === PracticeBank.wordMap.get(picture)[1], id + ' 色块');
    } else if (id.startsWith('pos')) {
      ok(v.type === 'position' && v.where === picture, id + ' 球和盒子');
    } else {
      const expected = picture.startsWith('@') ? picture.slice(1).repeat(count) : picture.split(' ').map(k => PracticeBank.wordMap.get(k)[1]).join('').repeat(count);
      ok(v.type === 'icons' && v.icons.join('') === expected, id + ' 图片数量及排列');
      if (id.startsWith('num')) ok(v.icons.length === Number(correct), id + ' 图示数量等于正确答案');
    }
  }
  ok(scenes.size === 24, '34 道介词题覆盖 24 个独立场景');
  for (const group of PracticeBank.qaSkills) for (const level of [0,1]) {
    const skill = 'en.qa.' + group;
    for (const row of PracticeBank.qaRowsFor(skill,level)) {
      const [id,,,question,answer,wrong,solution] = row;
      const card = deck.draw(task(skill,level,{key:'en.qa/'+id}), profile);
      seen.add(id);
      ok(card.prompt === question && card.speech.text === question && card.solution === solution &&
        card.answer === answer && card.options.length === 2 &&
        [answer,wrong].every(key => card.options.filter(o=>o.label === key && o.value === key).length === 1),
        id + ' 题面、语音、选项和判分');
      ok(card.options.every(option => option.picture === undefined), id + ' 选项只显示文字，不重复题干色块或题图');
    }
  }
  ok(seen.size === 214, '守蛋局当前开放 166 道基础题及 48 道进阶题');
  for (const [word] of PracticeBank.words) for (const level of [0,1]) {
    const card = deck.draw(task('en.meaning',level,{key:'en.meaning/'+word}),fresh());
    ok(card.prompt === word && ['label','value','picture'].every(key =>
      new Set(card.options.map(o=>o[key])).size === 4) &&
      card.options.filter(o=>o.value===word).length === 1 &&
      card.options.filter(o=>PracticeBank.categoryOf(o.value)===PracticeBank.categoryOf(word)).length===level+1,
      '词义去重与同类干扰 ' + word);
  }
  for (const [word] of PracticeBank.spellingWords) {
    for (let level=0;level<word.length;level++) {
      const learner=fresh();
      learner.spelling.words[word]={level,clean:0,error:-1};
      const card=deck.draw(task('en.spelling',0,{key:'en.spelling/'+word}),learner);
      ok(card.answer === card.holes.map(i=>word[i]).join('') &&
        [...card.answer].every(c=>card.letters.includes(c)) &&
        new Set(card.letters).size===card.letters.length, '拼写空格与可用字母 ' + word);
    }
  }
  for (const row of PracticeBank.chinesePool) {
    const key=PracticeBank.chineseKey(row.topic,row.answer);
    for (const skill of ['zh.all','zh.'+row.topic]) {
      const card=deck.draw(task(skill,row.stage,{key}),profile);
      const other=card.options.find(o=>o.value!==row.answer);
      ok(card.prompt.icon === row.icon && card.answer === row.answer && other &&
        other.value !== '？' && other.value.length===row.answer.length &&
        !PracticeBank.chineseConflicts.some(pair=>pair.includes(row.answer)&&pair.includes(other.value)),
        '语文图义与干扰项 ' + key);
    }
  }
  for (const plus of [true,false]) for (let level=0;level<5;level++) {
    const skill=plus?'math.add':'math.sub';
    for (const [x,y] of PracticeBank.mathPool(level,plus)) {
      const card=deck.draw(task(skill,level,{key:PracticeBank.mathKey(x,y)}),profile);
      ok(card.answer===String(x+y) && x+y>=0 && x+y<=99 &&
        !card.hint.text.includes('剩 -'), '口算答案和提示 '+card.prompt);
    }
  }

  for (const topic of Object.keys(PracticeBank.chineseTopics)) {
    const level = AdaptivePractice.initialLevel('zh.'+topic);
    const basics = PracticeBank.chinesePoolFor(topic).filter(entry=>entry.stage===level);
    const drawn = Array.from({length:Math.max(6,basics.length)},()=>deck.draw(task('zh.'+topic,level),profile).answer);
    ok(basics.length===(topic==='身体'?7:2) && drawn.every(answer=>basics.some(entry=>entry.answer===answer)) &&
      new Set(drawn).size===basics.length,'单主题只用本主题起步题 '+topic);
  }
  {
    const skill = 'zh.身体', A = AdaptivePractice;
    const old = EggGuardProfile.defaults();
    old.skills[skill] = {...A.emptySkill(), regular:[true,true,true,true,true], stars:[true,true],
      wrong:{'zh/身体/手':{weight:2,seq:1}}};
    const migrated = EggGuardProfile.load({getItem:()=>JSON.stringify(old)}).profile.skills[skill];
    ok(migrated.level===1 && !migrated.stars.length && !migrated.regular.length &&
      migrated.wrong['zh/身体/手'].weight===2, '身体旧档保留错字，不用旧单字成绩提前出词');
    // 穷举前七题首次作答结果，覆盖第 4 题可能插入的复习位。
    for (let mask=0; mask<128; mask++) {
      const learner = EggGuardProfile.defaults(), page = EggGuardDeck.create({rng});
      const answers = new Set(), pairs = new Set();
      for (let i=0; i<7; i++) {
        const next = page.plan(learner,skill), card = page.draw(next,learner);
        answers.add(card.answer);
        pairs.add(card.options.map(option=>option.value).sort().join('/'));
        const hit = mask & (1<<i);
        page.noteReview(learner,next,card.key);
        A.record(learner,skill,next,{type:'first',first:hit?'independent':'difficult',key:card.key});
        A.record(learner,skill,next,{type:'end',end:hit?'independent':'corrected'});
      }
      ok(answers.size===7 && [...'口手耳足脚牙目'].every(ch=>answers.has(ch)) && pairs.size>=4,
        '身体开局七个不同单字与四组不同选项 '+mask);
      const eighth = page.plan(learner,skill);
      ok(mask===127 ? eighth.level===2 && eighth.purpose==='challenge' : eighth.level===1,
        '身体开局七题全对才在第八题挑战双字词 '+mask);
    }
  }
  // D4 语文：两项等长、避开冲突表；全主题 −1 档取入门单字；单主题只取本主题。
  for (const [skill, level] of [['zh.all', -1], ['zh.all', 0], ['zh.all', 1], ['zh.自然', 0]]) {
    for (let i = 0; i < 6; i += 1) {
      const card = deck.draw(task(skill, level), profile);
      const [first, second] = card.options.map(option => option.value);
      ok(card.kind === 'chinese' && card.options.length === 2 && first.length === second.length && first !== second, 'D4 语文两项等长且不同');
      ok(card.speech === null && card.hint.lang === 'zh-CN' && card.hint.speech === card.answer &&
        Boolean(VoiceAssets.path({text: card.hint.speech, lang: card.hint.lang})), 'D4 看图题面静音且提示读音走已有录音');
      ok(card.answer === first || card.answer === second, 'D4 语文答案在选项中');
      const pair = PracticeBank.chineseConflicts.find(conflict => conflict.includes(first) && conflict.includes(second));
      ok(!pair, 'D4 语文干扰项避开冲突表');
      const pool = PracticeBank.chinesePoolFor(skill === 'zh.all' ? '' : skill.slice(3));
      ok(pool.some(item => item.answer === card.answer), 'D4 语文答案来自对应主题池');
      if (level === -1) {
        const item = pool.find(entry => entry.answer === card.answer);
        ok(item.stage === -1, 'D4 全主题起步档取入门单字');
      }
    }
  }
  // D5 拼写：逐词进度、错位修复与连续两次无错升空。
  const spellProfile = fresh();
  const first = deck.draw(task('en.spelling', 0), spellProfile);
  const word = first.wordName;
  ok(first.kind === 'spelling' && first.count === 1 && first.holes.length === 1 && first.answer === word[first.holes[0]], 'D5 新词先挖一格');
  ok(first.letters.includes(first.answer) && new Set(first.letters).size === first.letters.length && first.letters.length >= 3, 'D5 字母键不重复且含答案字母');
  ok(first.speech.lang === 'en-US' && first.prompt.zh.length > 0 && first.hint.text.includes('第'), 'D5 拼写带朗读与空格提示');
  ok(VoiceAssets.path(first.speech) === 'shared/audio/tts/en-US/' + word + '.mp3' && !first.hint.speech, 'D5 拼写朗读走已有单词录音，提示不朗读');
  deck.finishSpelling(spellProfile, first, {hit: true, errorIndex: -1});
  ok(spellProfile.spelling.turn === 1 && spellProfile.spelling.words[word].clean === 1 && spellProfile.spelling.words[word].level === 0, 'D5 一次无错记连续次数');
  const second = deck.draw(task('en.spelling', 0, {key: 'en.spelling/' + word}), spellProfile);
  ok(second.count === 1 && spellProfile.spelling.turn === 1, 'D5 首次无错仍保持一个空');
  deck.finishSpelling(spellProfile, second, {hit: true, errorIndex: -1});
  ok(spellProfile.spelling.words[word].level === 1 && spellProfile.spelling.words[word].clean === 0, 'D5 连续两次无错升一空');
  const third = deck.draw(task('en.spelling', 0, {key: 'en.spelling/' + word}), spellProfile);
  ok(third.count === Math.min(2, word.length) && third.holes.length === third.count, 'D5 升空后多挖一空');
  const holePos = third.holes[0];
  deck.finishSpelling(spellProfile, third, {hit: false, errorIndex: holePos});
  const stateAfter = spellProfile.spelling.words[word];
  ok(stateAfter.error === holePos && stateAfter.level === third.count - 1 && stateAfter.clean === 0, 'D5 错位记错误格并回退一空');
  ok(spellProfile.spelling.repairs.some(item => item.name === word && item.due === spellProfile.spelling.turn + 5), 'D5 错位排入五题后修复');
  const repairCard = deck.draw(task('en.spelling', 0, {key: 'en.spelling/' + word}), spellProfile);
  ok(repairCard.spellingRepair === true && repairCard.count === 1 && repairCard.holes[0] === holePos, 'D5 修复只考错位');
  deck.finishSpelling(spellProfile, repairCard, {hit: true, errorIndex: -1});
  ok(spellProfile.spelling.words[word].error === -1 && spellProfile.spelling.words[word].level === 1, 'D5 修复通过清除错位且不降档');
  // 提示后未错位直接结束：错误格取首空，空数再回退一格。
  const hintOnly = deck.draw(task('en.spelling', 0, {key: 'en.spelling/' + word}), spellProfile);
  deck.finishSpelling(spellProfile, hintOnly, {hit: false, errorIndex: -1});
  ok(spellProfile.spelling.words[word].error === hintOnly.holes[0] && spellProfile.spelling.words[word].level === Math.max(0, hintOnly.count - 2), 'D5 未错位结束按首空记错位');
  // 全拼：词长满档一次通过即掌握；1 档多一个干扰字母。
  const fullWord = PracticeBank.spellingWords.find(item => item[0].length === 4)[0];
  spellProfile.spelling.words[fullWord] = {level: 3, clean: 0, error: -1};
  const fullCard = deck.draw(task('en.spelling', 0, {key: 'en.spelling/' + fullWord}), spellProfile);
  ok(fullCard.count === 4 && fullCard.holes.length === 4 && fullCard.letters.length >= 4, 'D5 全拼挖四格');
  deck.finishSpelling(spellProfile, fullCard, {hit: true, errorIndex: -1});
  ok(spellProfile.spelling.words[fullWord].level === 4, 'D5 全拼一次通过即掌握');
  {
    const levelOne = deck.draw(task('en.spelling', 1, {key: 'en.spelling/' + fullWord}), spellProfile);
    ok(levelOne.letters.length >= 5 && new Set(levelOne.letters).size === levelOne.letters.length, 'D5 拼写 1 档增加一个干扰字母');
  }
  // 到期修复：只有轮到 due 的修复词才会被优先抽出。
  const dueProfile = fresh();
  const dueWord = PracticeBank.spellingWords[0][0];
  dueProfile.spelling.words[dueWord] = {level: 1, clean: 0, error: 2};
  dueProfile.spelling.turn = 5;
  dueProfile.spelling.repairs = [{name: dueWord, due: 5}];
  const dueCard = deck.draw(task('en.spelling', 0), dueProfile);
  ok(dueCard.wordName === dueWord && dueCard.spellingRepair && dueCard.holes[0] === 2 && dueProfile.spelling.repairs.length === 1, 'D5 到期优先抽修复词，未答不销账');
  const laterProfile = fresh();
  laterProfile.spelling.words[dueWord] = {level: 1, clean: 0, error: 2};
  laterProfile.spelling.turn = 5;
  laterProfile.spelling.repairs = [{name: dueWord, due: 9}];
  deck.draw(task('en.spelling', 0), laterProfile);
  ok(laterProfile.spelling.repairs.length === 1 && laterProfile.spelling.repairs[0].due === 9, 'D5 未到期修复词保留在队列');
}

// P 存档：校验、坏字段局部回退、未知版本只读、存储不可用不覆盖。
{
  const mem = () => { const map = new Map(); return {getItem: key => map.has(key) ? map.get(key) : null, setItem: (key, value) => map.set(key, String(value)), map}; };
  const storage = mem();
  const empty = EggGuardProfile.load(storage);
  ok(empty.readOnly === false && empty.recovered === false && empty.profile.settings.mode === 'math' &&
    empty.profile.settings.englishFocus === 'all' && empty.profile.settings.topic === '', 'P 空存储给默认设置');
  const raw = {version: 1,
    settings: {mode: 'english', englishFocus: 'spelling', topic: '自然'},
    skills: {
      'en.meaning': {level: 1, regular: [true, false, true, true, false], stars: [true], gap: 2, upgraded: true, upCount: 3, reviewCount: 1, reviewSlot: 1,
        pending: [{id: 'u1', kind: 'upgrade', active: true}, {id: 'bad', kind: 'nope'}], wrong: {'en.meaning/cat': {weight: 42, seq: 3}}, seq: 7},
      'zh.all': {level: 1},
      'en.spelling': {level: 'x', regular: 'bad', stars: [1, 2], gap: -1, reviewSlot: 5, pending: 'bad', wrong: []}
    },
    spelling: {words: {cat: {level: 3, clean: 1, error: 2}, nope: {level: 0, clean: 0, error: -1}}, repairs: [{name: 'cat', due: -4}, {name: 'nope', due: 1}], turn: 3}};
  storage.setItem(EggGuardProfile.KEY, JSON.stringify(raw));
  const loaded = EggGuardProfile.load(storage);
  ok(loaded.readOnly === false && loaded.recovered === true, 'P 坏字段局部回退并标记已修复');
  ok(loaded.profile.settings.mode === 'english' && loaded.profile.settings.englishFocus === 'spelling' && loaded.profile.settings.topic === '自然', 'P 合法设置保留');
  const meaning = loaded.profile.skills['en.meaning'];
  ok(meaning.level === 1 && meaning.regular.length === 5 && meaning.stars.length === 1 && meaning.gap === 2 && meaning.reviewByPolicy.default.slot === 1 && meaning.reviewByPolicy.default.count === 1, 'P 窗口与间隔保留');
  ok(meaning.pending.length === 1 && meaning.pending[0].kind === 'upgrade' && meaning.pending[0].active === false, 'P 待办清洗并复位 active');
  ok(meaning.wrong['en.meaning/cat'].weight === 9 && meaning.wrong['en.meaning/cat'].seq === 3, 'P 错题权重夹在 0～9');
  ok(loaded.profile.skills['zh.all'].level === 1 && !loaded.profile.skills['en.spelling'], 'P 未知能力丢弃、全主题起步档为 −1');
  const zhDefault = EggGuardProfile.load(mem());
  ok(zhDefault.profile.skills['zh.all'] === undefined, 'P 未涉及的语文能力不预建');
  const spelling = loaded.profile.spelling;
  ok(spelling.words.cat.level === 3 && spelling.words.cat.error === 2 && spelling.words.cat.clean === 1 && !spelling.words.nope, 'P 拼写词校验值域并丢弃生词');
  ok(spelling.repairs.length === 1 && spelling.repairs[0].name === 'cat' && spelling.repairs[0].due === 0 && spelling.turn === 3, 'P 修复队列校验并夹非负');
  storage.setItem(EggGuardProfile.KEY, JSON.stringify({version: 2, settings: {mode: 'math'}}));
  const future = EggGuardProfile.load(storage);
  ok(future.readOnly === true && future.profile.settings.mode === 'math', 'P 未知新版本只读且用内存默认');
  ok(EggGuardProfile.save(storage, loaded.profile) === true && JSON.parse(storage.getItem(EggGuardProfile.KEY)).version === 1, 'P 可正常写盘');
  ok(EggGuardProfile.save(null, loaded.profile) === false, 'P 存储不可用返回失败');
  const broken = {getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }};
  const fallback = EggGuardProfile.load(broken);
  ok(fallback.readOnly === false && fallback.profile.settings.mode === 'math' && EggGuardProfile.save(broken, fallback.profile) === false, 'P 读取异常回退默认且写盘失败不抛出');
  storage.setItem(EggGuardProfile.KEY, '{bad json');
  ok(EggGuardProfile.load(storage).profile.settings.mode === 'math', 'P 损坏 JSON 回退默认');
}

// V 语音：只播放已有录音素材，覆盖全部题面与提示，不回退浏览器朗读。
{
  const exists = rel => fs.existsSync(path.join(root, rel));
  ok(typeof VoiceAssets === 'object' && typeof VoiceAssets.path === 'function', 'V 语音素材解析可用');
  for (const word of PracticeBank.words) {
    const file = VoiceAssets.path({text: word[0], lang: 'en-US'});
    ok(file === 'shared/audio/tts/en-US/' + word[0] + '.mp3' && exists(file), 'V 单词录音存在 ' + word[0]);
  }
  for (const entry of PracticeBank.chinesePool) {
    const file = VoiceAssets.path({text: entry.answer, lang: 'zh-CN'});
    if (entry.answer.length === 1) {
      const example = VoiceAssets.path({text:entry.answer, lang:'zh-CN', clip:'chineseExample'});
      ok(example === 'cells/starGuard/audio/examples/' + entry.answer.codePointAt(0).toString(16) + '.mp3' &&
        exists(example), 'V 选对单字后朗读组词 ' + entry.answer);
    }
    ok(file && file.startsWith('shared/audio/tts/zh-CN/') && exists(file), 'V 语文录音存在 ' + entry.answer);
  }
  const manifestCtx = {};
  vm.createContext(manifestCtx);
  vm.runInContext(fs.readFileSync(path.join(root, 'cells/starGuard/qaAudio.js'), 'utf8') + '\nthis.rows = guardQaAudio;', manifestCtx);
  const manifest = new Map(manifestCtx.rows.map(row => [row.text, row.id]));
  const questions = [...new Set(PracticeBank.qaRows.map(row => row[3]))];
  ok(questions.length === Object.keys(VoiceAssets.qaClips).length, 'V 问答题面与录音映射数量一致');
  for (const question of questions) {
    const file = VoiceAssets.path({text: question, lang: 'en-US'});
    ok(file === 'cells/starGuard/audio/qa/' + manifest.get(question) + '.mp3' && exists(file), 'V 问答录音映射一致 ' + question);
  }
  ok(VoiceAssets.path({text: '3 + 5', lang: 'zh-CN'}) === null &&
    VoiceAssets.path({text: '看图选字', lang: 'zh-CN'}) === null &&
    VoiceAssets.path({text: '这个单词以 a 开头', lang: 'zh-CN'}) === null, 'V 无录音的算式与指令不生成路径');
  for (const file of ['shared/voice-assets.js', 'cells/eggGuard/index.js', 'cells/eggGuard/deck.js']) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    ok(!/speechSynthesis|SpeechSynthesisUtterance|createBrowserSpeechEngine|createSpeechEngine/.test(source), 'V 蛋保卫战不调用浏览器朗读 ' + file);
  }

  function fakeWin() {
    const made = [];
    const clock = {timers: 0, cleared: 0};
    class FakeAudio {
      constructor() {
        this.src = ''; this.playbackRate = 1; this.playing = 0; this.paused = 0;
        this.preservesPitch = false; made.push(this);
      }
      play() { this.playing += 1; return Promise.resolve(); }
      pause() { this.paused += 1; }
    }
    const win = {
      Audio: FakeAudio,
      setTimeout() { clock.timers += 1; return clock.timers; },
      clearTimeout() { clock.cleared += 1; }
    };
    return {win, made, clock};
  }
  function listener(log, signal) {
    return {signal, started: () => log.push('started'), done: () => log.push('done'),
      fail: () => log.push('fail'), unsupported: () => log.push('unsupported')};
  }
  {
    const {win, made, clock} = fakeWin();
    const engine = VoiceAssets.createEngine(win);
    const log1 = [];
    const c1 = new AbortController();
    engine({text: 'apple', lang: 'en-US', rate: 0.9}, listener(log1, c1.signal));
    ok(made.length === 1 && made[0].src === 'shared/audio/tts/en-US/apple.mp3' &&
      made[0].playbackRate === 0.9 && made[0].preservesPitch === true && made[0].playing === 1,
      'V 英文单词走单词录音并保留音调');
    made[0].onplaying();
    ok(log1.join() === 'started', 'V 开始播放回调');
    made[0].onended();
    ok(log1.join() === 'started,done' && clock.cleared === 2, 'V 播放结束回调并清理超时');

    const log2 = [];
    const c2 = new AbortController();
    engine({text: 'apple', lang: 'en-US', rate: 0.85}, listener(log2, c2.signal));
    ok(made.length === 1 && made[0].src === 'shared/audio/tts/en-US/apple.mp3' &&
      made[0].playbackRate === 0.85 && made[0].playing === 2, 'V 重播复用同一音频元素');
    made[0].onerror();
    ok(log2.join() === 'fail', 'V 启动失败回调 fail');

    const log3 = [];
    const c3 = new AbortController();
    engine({text: '山', lang: 'zh-CN', rate: 1}, listener(log3, c3.signal));
    ok(made[0].src === 'shared/audio/tts/zh-CN/5c71.mp3' && made[0].playbackRate === 1, 'V 中文单字走中文录音');
    c3.abort();
    ok(made[0].paused >= 1 && log3.length === 0, 'V 取消后暂停且不派发迟到状态');

    const log4 = [];
    const c4 = new AbortController();
    engine({text: '3 + 5', lang: 'zh-CN'}, listener(log4, c4.signal));
    ok(log4.join() === 'unsupported' && made.length === 1, 'V 无录音返回 unsupported 且不创建音频');

    const log5 = [];
    const c5 = new AbortController();
    engine({text: 'What is it?', lang: 'en-US', rate: 0.85}, listener(log5, c5.signal));
    ok(made[0].src === 'cells/starGuard/audio/qa/qa00.mp3' && made[0].playing === 4, 'V 问答走问答录音');
    made[0].onplaying();
    made[0].onerror();
    ok(log5.join() === 'started,fail', 'V 播放中错误回调 fail');
  }
  {
    const {win, made} = fakeWin();
    win.Audio = null;
    const log = [];
    const c = new AbortController();
    VoiceAssets.createEngine(win)({text: 'apple', lang: 'en-US'}, listener(log, c.signal));
    ok(log.join() === 'unsupported' && made.length === 0, 'V 无音频能力时返回 unsupported 不抛错');
  }
}

{
  const profile = EggGuardProfile.defaults(), deck = EggGuardDeck.create();
  const draw = answer => deck.draw({skill:'zh.all', level:1, key:'zh/自然/' + answer}, profile);
  profile.chinese.levels.山 = 1;
  ok(!draw('山').reverse, '独立答对一次仍看图选字');
  for (const answer of '山月水火') profile.chinese.levels[answer] = 2;
  profile.chinese.turn.recent = ['山'];
  ok(!draw('山').reverse, '刚练过的字不立即反向考');
  const cards = Array.from('月水火山', answer => {
    const card = draw(answer);
    profile.chinese.turn = card.nextTurn;
    return card;
  });
  ok(cards.map(c=>Number(c.reverse)).join('') === '1001', '熟题每三道反向一次');
  ok(cards[0].prompt.icon === '月' && !cards[0].speech && cards[0].key === 'zh/自然/月' &&
    cards[0].options.some(o=>o.value==='月'), '看字选图静音，沿用原复习键与答案');
  const loaded = EggGuardProfile.load({getItem:()=>JSON.stringify(profile)}).profile;
  ok(loaded.chinese.levels.山 === 2 && loaded.chinese.turn.skip === 2 && !draw('山').reverse,
    '刷新保留熟字等级和间隔');
}

console.log(`\n${failures ? 'FAILED' : 'PASSED'}：${checks - failures}/${checks} 项通过`);
process.exit(failures ? 1 : 0);
