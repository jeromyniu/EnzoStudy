// Run the actual exercise factories without a browser or saved progress.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const source = name => fs.readFileSync(__dirname + (['prepositions','voice-assets','generated/zh-bank','guard-chinese','literacy-session','generated/policy-config','literacy-policy','game-difficulty','game-math','generated/en-words','generated/en-qa','practice-bank','guard-review','adaptive-practice','guard-literacy','guard-meaning','guard-qa'].includes(name) ? '/../shared/' : '/../cells/starGuard/') + name + '.js','utf8');
const ctx = vm.createContext({shuffleExerciseItems:items => items});
for (const name of ['voice-assets','voice','english','generated/zh-bank','guard-chinese','literacy-session','generated/policy-config','literacy-policy','game-difficulty','game-math','generated/en-words','generated/en-qa','practice-bank','guard-review','adaptive-practice','guard-literacy','guard-meaning','guard-qa','chinese','qaAudio','prepositions','qa','questions']) vm.runInContext(source(name),ctx);
const decks = vm.runInContext('guardDecks',ctx);
const sharedReview = vm.runInContext('GuardReviewStore',ctx);
const expected = process.argv.includes('--stdin')
  ? JSON.parse(fs.readFileSync(0,'utf8'))
  : JSON.parse(require('node:child_process').execFileSync(process.env.PYTHON || 'python3',
      ['-B','-c','import json, speech_assets; print(json.dumps(list(speech_assets.catalog().values())))'],
      {cwd:__dirname+'/../scripts',encoding:'utf8'}));
assert.ok(Array.isArray(expected) && expected.length,'empty catalog');
const {examples,stats} = vm.runInContext('GuardZhData',ctx);
assert.equal(Object.keys(examples).length,expected.filter(([lang,word])=>lang==='zh-CN' && word.length===1).length);
for (const [lang,word] of expected) {
  if (lang !== 'zh-CN') continue;
  if (word.length !== 1) { assert.equal(examples[word],undefined); continue; }
  const example = examples[word].word;
  assert.ok(example.includes(word) && example.length === 2);
  assert.equal(ctx.guardVoicePath(lang,word+'，'+example+'。'),
    'cells/starGuard/audio/examples/'+word.codePointAt(0).toString(16)+'.mp3');
}
const pool = vm.runInContext('guardChinesePool',ctx);
assert.equal(pool.length,stats.items);
assert.equal(new Set(pool.flatMap(w=>[...w.answer])).size,stats.characters);
const oldLevels = Object.fromEntries(pool.filter(w=>!w.extra).map(w=>[w.answer,2]));
const returning = {localStorage:{getItem:()=>JSON.stringify(oldLevels), setItem(){}}};
const oldDraw = decks[2].create({win:returning,topic:'身边动物',rng:()=>0});
const batch = Array.from({length:6},()=>{const [card]=oldDraw(); card.settle(true); return card;});
assert.ok(batch.some(c=>c.solution==='羊') && batch.some(c=>c.solution.length===2));
for(const word of pool.filter(w=>w.extra)){
  const levels={...oldLevels};
  const win={localStorage:{getItem:()=>JSON.stringify(levels),setItem:(_,json)=>Object.assign(levels,JSON.parse(json))}};
  const review=['识字/'+word.answer];
  for(const clean of [false,true,true,true]){
    // 单独验证指定题的分级；连续出题间隔由 guard_rotation.js 检查。
    delete levels.rotations;
    levels.skills = {['zh.'+word.topic]:{level:word.stage}};
    const [card]=decks[2].create({topic:word.topic,win,review})();
    assert.equal(card.solution,word.answer);
    assert.equal(card.symbols.length,levels[word.answer]===2 ? 4 : 2);
    assert.equal(card.illustrated,!card.reverse && (word.answer==='田'||levels[word.answer]===2));
    if (card.reverse) assert.equal(card.reportPrompt,'选图 '+word.answer);
    else assert.ok(!card.reportPrompt.includes(word.answer));
    card.settle(clean);
  }
}
const clips = vm.runInContext('guardQaAudio',ctx);
const sentences = new Set();
const ids = new Set(), prompts = new Set();
const focus = 'qa';
const allQa = vm.runInContext('guardQaRows.map(row=>guardQaView(GuardQa.cardFor(row)))',ctx);
assert.equal(allQa.length,214);
function firstRound(review) {
  const draw=decks[1].create({focus,review});
  return Array.from({length:12},()=>draw()[0]);
}
for (const card of allQa) {
  assert.equal(card.kind,'问答');
  assert.equal(sharedReview.keyFor(card.prompt),'en.qa/'+card.id);
  assert.ok(!ids.has(card.id) && !prompts.has(card.prompt),card.id);
  ids.add(card.id);
  prompts.add(card.prompt);
  assert.equal(new Set(card.symbols).size,2);
  assert.equal(card.symbols.filter(key => card.judge(key)==='hit').length,1);
  assert.equal(card.judge(card.correctKey),'hit');
  assert.ok(card.icon,card.id);
  assert.deepEqual(card.labels,card.symbols,card.id + ' 问答选项仅显示答案文本');
  for (const key of card.symbols) assert.equal(card.describe(key),key,card.id);
  if (card.id.startsWith('num')) assert.equal(Array.from(card.icon).length,+card.correctKey);
  sentences.add(card.speech);
  sentences.add(card.solution);
}

assert.equal(allQa.filter(card=>card.id.startsWith('adv')).length,48);
const nouns = allQa.filter(card => card.id.startsWith('noun'));
assert.equal(nouns.length,32);
const forms = new Map([
  ['cat','cats'],['dog','dogs'],['apple','apples'],['book','books'],['key','keys'],['toy','toys'],
  ['bus','buses'],['fox','foxes'],['box','boxes'],['peach','peaches'],['dress','dresses'],
  ['watch','watches'],['sheep','sheep'],['deer','deer'],['baby','babies'],['butterfly','butterflies'],
  ['leaf','leaves'],['wolf','wolves'],['knife','knives'],['mouse','mice'],['goose','geese'],
  ['foot','feet'],['tooth','teeth'],['tomato','tomatoes']
]);
const pluralWords = new Set();
const nounRows = vm.runInContext('guardQaRows',ctx).filter(row => row[0].startsWith('noun'));
for (const card of nouns) {
  const [,word,n] = nounRows.find(row => row[0] === card.id);
  const number = ['', 'one', 'two', 'three'][n];
  assert.equal(card.speech,'Which word fits after ' + number + '?');
  assert.equal(card.correctKey,n === 1 ? word : forms.get(word));
  const count = nounRows.find(row => row[1] === word && row[2] > 1)[2];
  assert.equal(card.solution,'One ' + word + ', ' + (count === 2 ? 'two' : 'three') + ' ' + forms.get(word) + '.');
  assert.equal(Array.from(card.icon).length,n);
  if (n > 1) pluralWords.add(word);
}
assert.deepEqual(pluralWords,new Set(forms.keys()));
assert.equal(firstRound([nouns[0].prompt]).find(c=>c.skill==='en.qa.noun').id,nouns[0].id);
const special = allQa.filter(card => card.id.startsWith('form'));
assert.equal(special.length,26);
const agreement = special.filter(card => card.speech.endsWith('Is or are?'));
assert.equal(agreement.length,18);
for (const card of special) {
  if (agreement.includes(card)) {
    const verb = card.speech.startsWith('This pair of') ? 'is' : 'are';
    assert.equal(card.correctKey,verb);
    assert.ok(card.solution.startsWith(card.speech.split('.')[0] + ' ' + verb + ' '));
  }
}
assert.deepEqual(new Set(special.filter(card => !agreement.includes(card)).map(card => card.correctKey)),
  new Set(['children','people','men','women','oxen','lice','dice','pence']));
const same = allQa.filter(card => card.id.startsWith('same'));
assert.equal(same.length,14);
for (const card of same) {
  const expected = card.speech.endsWith('Is or are?')
    ? (card.speech.startsWith('One ') ? 'is' : 'are')
    : {same12:'Chinese',same13:'Japanese',same14:'yuan'}[card.id];
  assert.equal(card.correctKey,expected);
  assert.ok(card.solution.split(/[ .,]+/).includes(expected));
}
const prep = allQa.filter(card=>card.prep);
assert.equal(prep.length,34);
assert.equal(new Set(prep.map(c=>c.prep)).size,24);
assert.equal(new Set(prep.map(c=>c.reportPrompt)).size,34);
for (const card of prep) {
  const pair = prep.filter(c=>c.speech===card.speech);
  assert.equal(pair.length,2);
  assert.notEqual(pair[0].prep,pair[1].prep);
  assert.notEqual(pair[0].correctKey,pair[1].correctKey);
}
assert.equal(firstRound([prep[1].prompt]).find(c=>c.skill==='en.qa.prep').id,prep[1].id);
const oldKeys = ['听问答 advStory03 · 1 × duck duck fish · One duck leaves. How many animals now?',
                 '听问答 num01 · 3 × fish · How many fish do you see?'];
const priority = firstRound(['apple',...oldKeys]);
assert.equal(new Set(priority.map(c=>c.skill)).size,12);
assert.ok(priority.every(c=>c.level===0));
assert.equal(priority.find(c=>c.skill==='en.qa.num').prompt,oldKeys[1]);
console.log(focus,allQa.length);
assert.equal(ids.size,vm.runInContext('guardQaRows.length',ctx));
assert.equal(sentences.size,clips.length);
assert.deepEqual(new Set(clips.map(c=>c.text)),sentences);
console.log('clips',clips.length);
// 构造组内连题与跨组相同题型相接的情况，同时保留其他题库的确定性顺序。
const originalShuffle = ctx.shuffleExerciseItems;
let group = 0;
ctx.shuffleExerciseItems = items => {
  if (items.length !== 6 || typeof items[0] !== 'function') return originalShuffle(items);
  const indices = group++ % 2 ? [2,2,1,1,0,0] : [0,0,1,1,2,2];
  return indices.map(i=>items[i]);
};
const combined = decks[1].create({focus:'all',review:oldKeys,
  win:{localStorage:{getItem:()=>null,setItem(){}}}});
const counts = {'单词含义':0,'拼写':0,'问答':0};
const kinds = [];
const seenQa = new Set();
for (let i=0; i<3600; i++) {
  const batch = combined();
  assert.equal(batch.length,1);
  const [card] = batch;
  kinds.push(card.kind);
  counts[card.kind]++;
  assert.ok(Math.max(...Object.values(counts))-Math.min(...Object.values(counts)) <= 2);
  if (i%6 === 5) assert.ok(Object.values(counts).every(n=>n===(i+1)/3));
  if (i>=2) assert.ok(new Set(kinds.slice(-3)).size>1);
  if (card.qa) { seenQa.add(card.id); card.settle(true); }
  if (card.holes) card.complete(true,card.holes.map(j=>card.solution[j]).join(''));
}
assert.equal(seenQa.size,214);
assert.equal(kinds[0],kinds[1]);
assert.equal(group,600);
ctx.shuffleExerciseItems = originalShuffle;
console.log('English mix',counts);
for (const focus of ['meaning','spelling','zh']) {
  const zh = focus === 'zh';
  const missing = new Set(expected.filter(([lang,, ,kind]) =>
    zh ? lang === 'zh-CN' : lang === 'en-US' && (focus==='meaning' || kind.includes('拼写'))
  ).map(row => row[5]));
  assert.ok(missing.size,focus+" empty");
  const all = new Set(missing);
  const win = {localStorage:{getItem:()=>null,setItem(){}}};
  const draw = decks[zh?2:1].create({win,focus,review:[]});
  for (let i=0; i<2000 && missing.size; ++i) {
    for (const card of draw()) {
      const word = zh ? card.solution : card.speech;
      if (!zh) {
        assert.equal(card.kind,focus==='meaning'?'单词含义':'拼写');
        assert.equal(word,focus==='meaning'?card.prompt:card.solution,'题卡与朗读词不一致');
      }
      if (!zh) assert.equal(sharedReview.keyFor(card.prompt),'en.'+focus+'/'+word);
      const path = ctx.guardVoicePath(zh?'zh-CN':'en-US',word);
      assert.ok(all.has(path),focus+' unexpected '+word);
      missing.delete(path);
      if (zh) card.settle(true);
      if (focus==='spelling') card.complete(true,card.holes.map(j=>word[j]).join(''));
    }
  }
  assert.equal(missing.size,0,focus+' not reached: '+[...missing]);
  console.log(focus,all.size);
}
