// 两款保卫战共用汉字学习规则。进度由调用方提供，题面布局不参与升降档。
const GuardLiteracy = (() => {
  'use strict';
  const Bank = PracticeBank;
  function restore(raw) {
    const zh = {levels:{}, rotations:{}, turn:guardPictureState(raw?.turn)};
    for (const scope of ['all', ...Object.keys(PracticeBank.chineseTopics)]) {
      const order = raw?.rotations?.[scope];
      if (Array.isArray(order)) zh.rotations[scope] = order.slice(-guardChinesePool.length);
    }
    for (const {answer} of guardChinesePool) {
      const level = raw?.levels?.[answer];
      if (level === 1 || level === 2) zh.levels[answer] = level;
    }
    return zh;
  }

  function record(profile, card, independent) {
    const {answer} = card;
    const zh = profile.chinese;
    zh.levels[answer] = independent ? Math.min(2, (zh.levels[answer] || 0) + 1) : 0;
  }

  function create({rng = Math.random, fourChoices = false, reviewCounts = new WeakMap(),
                   avoidList, noteKey, pickRound, policyId='default', policies={}, strict=false} = {}) {
    const policy=LiteracyPolicy.resolve(policyId,policies,strict);
    const history = new Map();
    avoidList ??= skill => history.get(skill) || [];
    noteKey ??= (skill,key) => history.set(skill,[...avoidList(skill).slice(-2), key]);
    // 引擎按局创建。恐龙蛋每题都会新开题次，不能用题次判断首次入局。
    const started=new Set();
    function beginRun(profile,skill) {
      if (started.has(skill)) return;
      started.add(skill);
      const state=AdaptivePractice.skillState(profile,skill);
      if (Object.keys(state.wrong).length) AdaptivePractice.offerReview(state,policy.id,true);
    }
    function plan(profile, skill) {
      const state=AdaptivePractice.skillState(profile,skill);
      const ctx={skill,level:state.level,regular:state.regular,stars:state.stars,
        privateState:state.policyState?.[policy.id] || {}};
      const rules=policy.plan(ctx);
      return {...select(profile,skill,ctx,rules),rules,policyId:policy.id};
    }
    function select(profile,skill,ctx,rules) {
      const level=ctx.level;
      const scope = skill.slice(3);
      const entries = Bank.chinesePoolFor(scope === 'all' ? '' : scope);
      const order = profile.chinese?.rotations?.[scope];
      const rotation = guardChineseRotation(order, entries, level, scope !== 'all');
      const keyOf = w => Bank.chineseKey(w.topic, w.answer);
      const task = AdaptivePractice.plan(profile, skill, rng, {avoidKeys:rotation.blocked.map(keyOf), reviewCounts,rules,policyId:policy.id});
      if (task.key) return task;
      const pick = options => {
        const candidates=Bank.shuffle(options.slice(),rng);
        const ids=policy.rank(ctx,candidates.map(w=>w.id));
        return candidates.find(w=>w.id===ids[0]);
      };
      function required(word) {
        if (!word) throw Error('无可用识字题 '+skill+' '+task.purpose+' 档位 '+task.level+
          ' 候选 '+entries.map(w=>w.id).join(',')+' 冷却 '+rotation.blocked.map(w=>w.id).join(','));
        return word;
      }
      const sameStage = w => w.stage === task.level;
      // 拔高必须是真正的下一档。若候选都在冷却，保留验证待办，先穿插一道巩固。
      if (task.purpose === 'challenge') {
        const wrong=profile.skills[skill].wrong;
        const next=entries.filter(sameStage);
        const challenge = rotation.choose(next.filter(w=>!wrong[keyOf(w)]), sameStage, pick);
        if (challenge) return {...task, key:keyOf(challenge)};
        AdaptivePractice.release(profile,skill,task);
        // 下一档全是共享错题时先巩固，不把对方的错题直接用作升档挑战。
        const filler = required(rotation.choose(next.filter(w=>wrong[keyOf(w)]),sameStage,pick)
          || rotation.choose(rotation.available, w => w.stage <= level, pick));
        return {skill, purpose:'support', reason:'spacing', level:filler.stage, key:keyOf(filler), entryId:'regular'};
      }
      // 最高档轮换整套；低档优先本档，抽空时补入其他可用字词。
      // 已经学到词语的旧存档补入新字时，避免整组都回到单字。
      const needsWord = level >= 2 && order?.length >= 2 && order.slice(-2).every(a => a.length === 1);
      const preferred = needsWord ? w => w.length === 2 :
        level === AdaptivePractice.maxLevel(skill) ? () => true : sameStage;
      const word = required(rotation.choose(rotation.available, preferred, pick));
      if (word.stage > level && task.purpose === 'regular') {
        // 单主题起步仅两字，先认识其他单字，不把它算成一次升档挑战。
        return {...task, purpose:'support', reason:'spacing', level:word.stage, key:keyOf(word)};
      }
      return {...task, level:word.stage, key:keyOf(word)};
    }

    function draw(task, profile, deferShown=false) {
      const skill = task.skill;
      const topic = skill === 'zh.all' ? '' : skill.replace(/^zh\./, '');
      const pool = Bank.chinesePoolFor(topic);
      // 兼容旧存档中超出本主题范围的档位，不跨档随机出题。
      const level = pool.some(entry => entry.stage === task.level) ? task.level : AdaptivePractice.initialLevel(skill);
      let item = null;
      if (task.key && task.key.startsWith('zh/')) {
        const m = task.key.match(/^zh\/([^/]+)\/(.+)$/);
        if (m) item = pool.find(entry => entry.topic === m[1] && entry.answer === m[2]) || null;
      }
      if (!item) {
        const candidates = pool.filter(entry => entry.stage === level);
        item = !pickRound ? Bank.pick(candidates,rng) : pickRound(skill + ':' + level, candidates, entry => Bank.chineseKey(entry.topic, entry.answer), skill);
      }
      const {topic: itemTopic, answer, icon, stage} = item;
      const excluded = Bank.chineseConflicts.filter(pair => pair.includes(answer)).flat();
      // 对比图仅在成对练习中出现，两个方向都只在这对字之间选择。
      const others = item.contrastId ? pool.filter(entry => entry.id === item.contrastId)
        : pool.filter(entry => !entry.contrastId && entry.choiceGroup === item.choiceGroup && entry.answer.length === answer.length && entry.answer !== answer && entry.pictures[0] !== item.pictures[0] && !excluded.includes(entry.answer));
      const mastered = profile.chinese?.levels[answer] === 2;
      const {reverse, next} = guardPictureTurn(profile.chinese?.turn || guardPictureState(), item.id, task.rules?.reverseEvery);
      if (!deferShown) markShown(profile,skill,item,next);
      // 两种布局使用同一组候选和相同的随机步骤，避免按钮数量改变后续题序。
      const pairKey = other => [answer, other].sort().join('/');
      const pairs = avoidList(skill + ':pairs').slice(-3);
      const recent = avoidList(skill + ':distractors').slice(-3);
      const rank = w => (w.stage === stage ? 0 : 4) + Number(w.topic !== itemTopic && mastered)
        + 2 * Number(recent.includes(w.answer)) + 8 * Number(pairs.includes(pairKey(w.answer)));
      const candidates = Bank.shuffle(others,rng).sort((a,b) => rank(a)-rank(b));
      const icons = new Set([guardReversePicture(item)]), choices = [answer];
      for (const candidate of candidates) {
        if (reverse) {
          const picture=guardReversePicture(candidate);
          if (icons.has(picture)) continue;
          icons.add(picture);
        }
        choices.push(candidate.answer);
        if (choices.length === 4) break;
      }
      if (choices.length<2) throw Error('题库缺少无歧义选项 '+item.id);
      const distractor = choices[1];
      noteKey(skill + ':pairs', pairKey(distractor));
      noteKey(skill + ':distractors', distractor);
      const options = Bank.shuffle(choices,rng)
        .filter(value => (fourChoices && mastered && choices.length===4) || value === answer || value === distractor)
        .map((value,i) => ({value,label:value,optionId:String(i)}));
      const single = answer.length === 1;
      const instruction = reverse ? (single ? '看字选图' : '看词选图') : (single ? '看图选字' : '看图选词');
      return {
        item, mastered, itemId:item.id,
        feedback:{text:answer,lang:'zh-CN',clip:single?'chineseExample':undefined},
        reverse, nextTurn:next,
        kind: 'chinese', key: Bank.chineseKey(itemTopic, answer),
        prompt: {icon: reverse ? answer : icon, instruction},
        // 看图题不先读答案，题面静音；提示按钮再播放已有字词录音。
        speech: null,
        instruction,
        options, answer,
        hint: {text: reverse ? `找一找「${answer}」的图` : `这个${single ? '字' : '词'}读作「${answer}」，看看图上有什么`, speech: answer, lang: 'zh-CN', picture: icon},
        solution: item.illustrated ? answer : icon + ' ' + answer,
        explain: (item.illustrated ? '图中' : icon) + ' 是「' + answer + '」'
      };
    }

    function recordFirst(profile, task, card, independent) {
      if (task.first) return;
      if (task.reason === 'review') {
        const rank = profile.skills[task.skill].wrong[card.key];
        if (rank) reviewCounts.set(rank,(reviewCounts.get(rank) || 0)+1);
      }
      const state=profile.skills[task.skill];
      const privateState=state.policyState?.[policy.id] || {};
      const updated=policy.update(privateState,{itemId:card.item.id,independent,level:state.level});
      if (updated!==privateState) (state.policyState ||= {})[policy.id]=updated;
      record(profile,card,independent);
      AdaptivePractice.record(profile, task.skill, task, {
        type:'first', first:independent ? 'independent' : 'difficult', key:card.key
      });
    }
    return {beginRun, plan, draw, recordFirst, view:fourChoices?4:2};
  }
  function markShown(profile, skill, item, turn) {
    if (!profile.chinese) return;
    profile.chinese.turn = turn;
    profile.chinese.rotations ??= {};
    const scope=skill.slice(3);
    const order=profile.chinese.rotations[scope] || [];
    profile.chinese.rotations[scope]=[...order.filter(a=>a!==item.answer),item.answer];
  }

  // UI 只发送选择/提示等事件。预订时不写盘，展示后才把目标放入去重序列。
  function open({gameId,profile,skill,engine,save,onFirst,onEnd,strict=false}) {
    return LiteracySession.open({gameId,view:engine.view,strict,reserve(){
      engine.beginRun(profile,skill);
      const task=engine.plan(profile,skill);
      const card=engine.draw(task,profile,true);
      return {
        card:{...card,task},
        shown(){markShown(profile,skill,card.item,card.nextTurn);save();},
        correct:id=>card.options.some(o=>o.optionId===id && o.value===card.answer),
        first(hit){
          if (onFirst) onFirst(hit);
          else {engine.recordFirst(profile,task,card,hit);save();}
        },
        end(end){
          if (onEnd) onEnd(end);
          else {AdaptivePractice.record(profile,skill,task,{type:'end',end});save();}
        },
        release(visible){
          AdaptivePractice.release(profile,skill,task);
          if (visible) save();
        }
      };
    }});
  }
  return {create, restore, open};
})();
