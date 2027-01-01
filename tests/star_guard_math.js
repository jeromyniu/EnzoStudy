// 星球保卫战口算与下落回归。独立加载，确保不依赖先打开恐龙蛋保卫战。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({});
for (const file of ['shared/exercise-batch','shared/prepositions','shared/generated/zh-bank', 'shared/guard-chinese', 'shared/literacy-session','shared/generated/policy-config','shared/literacy-policy','shared/game-difficulty','shared/game-math','shared/generated/en-words','shared/generated/en-qa','shared/practice-bank','shared/guard-review',
  'shared/adaptive-practice','shared/guard-literacy','shared/guard-meaning','shared/guard-qa','cells/starGuard/flight','cells/starGuard/english','cells/starGuard/chinese',
  'cells/starGuard/qaAudio','cells/starGuard/qa','cells/starGuard/questions']) {
  vm.runInContext(fs.readFileSync(__dirname + '/../' + file + '.js','utf8'),context,{filename:file});
}
const {create,flight} = vm.runInContext('({create:guardDecks[0].create,flight:guardFlight})',context);
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
for (const [cross,star,ms] of [[false,false,15000],[true,false,18600],[false,true,19000],[true,true,20200]]) {
  const route = flight(15000,cross,star);
  near(route.duration,ms);
  near(route.fraction(ms),1);
  near(route.fraction(8000),8000*(star ? .5 : cross ? .7 : 1)/15000);
  near(route.fraction(12000),(8000*(star ? .5 : cross ? .7 : 1)+4000*(cross ? .7 : 1))/15000);
  assert.ok(route.fraction(ms-1)<1);
}
near(flight(6000,true,false).duration,6000/.7);
near(flight(6000,true,true).duration,8000+2000/.7);
near(flight(15000,true,false,{math:{crossingMs:6000,crossingRate:.85},pace:{slowMs:8000,slowRate:.5}}).duration,15900);
const simple = item => {
  const [a,b] = item.prompt.match(/\d+/g).map(Number);
  assert.ok(item.crossing && (item.skill==='math.add' ? Math.max(a,b)>=8 && Math.min(a,b)<=4 : a<=13 && b<=5));
};
for (const double of [false,true]) {
  const draw = create({double});
  function round(level,success,challenge,easy=false) {
    const cards = double ? draw() : [...draw(),...draw()];
    assert.equal(cards.length,2);
    assert.notEqual(cards[0].skill,cards[1].skill);
    if (double) assert.ok(!cards[0].conflicts(cards[1].solution));
    for (const item of cards) {
      assert.equal(item.level,level);
      assert.equal(item.challenge,challenge);
      if (easy) simple(item);
      item.settle(success);
    }
  }
  round(1,true,false);
  round(1,true,false);
  round(2,false,true);
  round(2,false,true,true);
  round(2,true,true,true);
  for (let i=0;i<3;i++) round(2,true,false,true);
  round(2,false,false);
  round(2,true,false,true);
  round(2,true,false,true);
  assert.equal(create({double})()[0].level,1);
}
const refill = create({double:true}).refill;
for (let i=0;i<2;i++) refill('math.add').settle(true);
refill('math.add').settle(false);
assert.equal(refill('math.add',{conflicts:value=>value.startsWith('1')}),null);
assert.ok(refill('math.add').challenge);
console.log('星球保卫战口算、双题冲突、挑战重试和分段下落通过');
