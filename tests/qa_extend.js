// 在临时构建的站点里，按入口配置加载共享脚本，让两款游戏自然抽到新增题。
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const ctx = vm.createContext({console});
const load = path => vm.runInContext(fs.readFileSync(path,'utf8'),ctx,{filename:path});
load('config/cells.js');
const config = vm.runInContext('CELL_CONFIG',ctx);
const files = config.starGuard.sharedDependencies;
assert.deepEqual(files.filter(f => f.startsWith('generated/')),config.eggGuard.sharedDependencies.filter(f => f.startsWith('generated/')));
load('shared/exercise-batch.js');
for (const file of files) load('shared/'+file);
for (const file of ['starGuard/qa','eggGuard/deck','eggGuard/profile']) load('cells/'+file+'.js');
const [bank,star,egg,profile] = vm.runInContext(
  '[PracticeBank,guardQaDeck(PracticeBank.words),EggGuardDeck.create({rng:()=>0.5}),EggGuardProfile.defaults()]',ctx);
assert.equal(bank.spellingWords.length,350);
const stars = Array.from(bank.qaRows,()=>star()[0]);
const skill = 'en.qa.obj';
const eggs = Array.from(bank.qaRowsFor(skill,0),()=>egg.draw({skill,level:0},profile));
const a = stars.find(card=>card.id==='obj99'), b = eggs.find(card=>card.key==='en.qa/obj99');
assert.equal(a.correctKey,'apple');
assert.equal(b.answer,a.correctKey);
assert.equal(b.prompt,a.speech);
assert.equal(b.solution,a.solution);
assert.ok(a.symbols.includes('dog') && b.options.some(option=>option.value==='dog'));
