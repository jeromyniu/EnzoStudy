// Run the actual exercise factories without a browser or saved progress.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const source = name => fs.readFileSync(__dirname + '/../cells/starGuard/' + name + '.js','utf8');
const ctx = vm.createContext({shuffleExerciseItems:items => items});
for (const name of ['voice','english','chinese','questions']) vm.runInContext(source(name),ctx);
const decks = vm.runInContext('guardDecks',ctx);
const expected = process.argv.includes('--stdin')
  ? JSON.parse(fs.readFileSync(0,'utf8'))
  : JSON.parse(require('node:child_process').execFileSync(process.env.PYTHON || 'python3',
      ['-B','-c','import json, speech_assets; print(json.dumps(list(speech_assets.catalog().values())))'],
      {cwd:__dirname+'/../scripts',encoding:'utf8'}));
assert.ok(Array.isArray(expected) && expected.length,'empty catalog');
const calls = source('index').match(/speaker\.play\(.*\);/g);
assert.deepEqual(calls, [
  "speaker.play({text:card.speech, lang:'en-US', rate:.86});",
  "speaker.play({text:card.solution, lang:'zh-CN', rate:.9});"
]);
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
