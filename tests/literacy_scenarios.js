// 只注入临时发布包。真实点击两个游戏入口，旁观实际题次和持久化结果。
window.addEventListener('load',async()=>{
  const check=(ok,message)=>{if(!ok) throw Error(message);};
  const random=Math.random;
  try {
    // 留下两道旧常规题，混合入口再完成一道时应正好开放默认复习位。
    check(['guard-progress-active','guard-progress-v2','star-guard-chinese-v1','egg-guard-progress-v1',
      'guard-shared-review-v1'].every(k=>localStorage.getItem(k)===null),'场景测试需要空白游戏存档');
    const skills={'zh.all':{level:-1,regular:[],stars:[],reviewCount:2,reviewSlot:0}};
    localStorage.setItem('star-guard-chinese-v1',JSON.stringify({skills}));
    localStorage.setItem('egg-guard-progress-v1',JSON.stringify({version:1,skills}));
    await openItem(findItem('starGuard'));
    const broken=GuardPolicyConfig.configVersion!==1;
    const resolve=GuardScenario.resolve, open=GuardLiteracy.open, scenarios=[], cards=[];
    GuardScenario.resolve=input=>{if(input.subject==='zh') scenarios.push(input.scenario);return resolve(input);};
    GuardLiteracy.open=options=>{
      const session=open(options),next=session.next;
      session.next=()=>{const card=next();cards.push(card);return card;};
      return session;
    };
    for (const game of ['starGuard','eggGuard']) {
      const star=game==='starGuard';
      if (!star) await openItem(findItem(game));
      const root=mounted.get(game).host.shadowRoot;
      const get=id=>root.getElementById(id);
      const snapshot=()=>JSON.parse(localStorage.getItem(GuardProgress.snapshot)).records[star?'star':'egg'];
      const seen=new Set();
      for (const [mode,topic] of [['chinese',''],['mixed',''],['chinese',''],['chinese','身边动物']]) {
        const mixed=mode==='mixed';
        const expected=mixed || broken ? 'default':'reviewFocus';
        const context=game+' '+mode+' '+topic;
        const prev=scenarios.length, count=cards.length;
        if (star) get('decks').children[mixed?3:2].click();
        else root.querySelector('[data-mode='+mode+']').click();
        if (!mixed) {
          get('topic').value=topic;
          get('topic').dispatchEvent(new Event('change'));
        }
        // 固定混合袋洗牌，使首题恰好是汉字。不替换选题或入口。
        Math.random=star ? ()=>.9999 : ()=>.25;
        get(star?'start':'startBtn').click();
        Math.random=random;
        check(scenarios.length===prev+1 && scenarios.at(-1)===(mixed?'mixed':'topic'),context+' 入口');
        check(cards.length===count+1,context+' 首题应为汉字');
        const card=cards.at(-1);
        check(card.task.policyId===expected && card.task.rules.reviewEvery===(expected==='default'?3:2),context+' 策略');
        check(card.task.skill==='zh.'+(topic||'all'),context+' 能力');
        if (!topic) {
          check(!seen.has(card.itemId),context+' 切换场景重复');
          seen.add(card.itemId);
        }
        get('pause').click();
        get(star?'start':'resumeBtn').click();
        check(scenarios.length===prev+1 && cards.length===count+1,context+' 暂停重选');
        const skill=topic?'zh.t005':'zh.all';
        const reviews=()=>snapshot().skills[skill].reviewByPolicy;
        const before=reviews();
        const keys=[...root.querySelectorAll(star?'.op-key':'.egg-option')];
        const correct=keys.find(k=>(k.getAttribute('aria-label')||k.textContent).trim()===card.answer);
        check(correct,context+' 正确按钮');
        correct.click();
        const after=reviews();
        check(after[expected].count===before[expected].count+1,context+' 计数');
        const other=expected==='default'?'reviewFocus':'default';
        check(after[other].count===before[other].count,context+' 串计数');
        check(after.default.slot+after.reviewFocus.slot<=1,context+' 复习位叠加');
        if (mixed && !broken)
          check(after.default.count===3 && after.default.slot===1 && after.reviewFocus.count===1,context+' 混合到期');
        if (!mixed && !topic && seen.size===3 && !broken)
          check(after.reviewFocus.slot===1 && after.default.count===3,context+' 专项到期');
        get('pause').click();
        get(star?'restart':'abortBtn').click();
      }
    }
    document.body.dataset.tests='passed';
  } catch (e) {document.body.textContent=e.stack;}
  finally {Math.random=random;}
});
