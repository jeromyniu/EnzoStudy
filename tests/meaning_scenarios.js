// 真实入口与共享存档。仅在临时发布包的独立浏览器配置运行。
window.addEventListener('load',async()=>{
  const check=(ok,msg)=>{if(!ok) throw Error(msg);};
  const random=Math.random;
  try {
    const skill='en.meaning', key=skill+'/cat';
    const old={
      'star-guard-spelling-v2':[{name:'cat',level:1,clean:0,error:2}],
      'egg-guard-progress-v1':{version:1,skills:{[skill]:{
        level:1,regular:[true,false],stars:[true],gap:2,reviewCount:2,reviewSlot:1,
        wrong:{[key]:{weight:2,seq:1}},seq:1}},
        spelling:{words:{cat:{level:1,clean:0,error:2}},repairs:[{name:'cat',due:1}],turn:1}},
      'guard-shared-review-v1':[[key,{weight:2}],['en.spelling/cat',{weight:1,index:2}],['en.meaning/unknown-old',{weight:3}]]
    };
    check(!localStorage.getItem('guard-progress-active'),'需要临时测试目录');
    for (const [k,v] of Object.entries(old)) {
      check(!localStorage.getItem(k),'不能覆盖原档');
      localStorage.setItem(k,JSON.stringify(v));
    }
    const records=()=>JSON.parse(localStorage.getItem(GuardProgress.snapshot)).records;
    const game=async id=>{
      await openItem(findItem(id));
      return mounted.get(id).host.shadowRoot;
    };
    const star=await game('starGuard');
    star.getElementById('sound').click();
    const observed=[],create=GuardMeaning.create;
    GuardMeaning.create=(scenario,...args)=>{
      const engine=create(scenario,...args), draw=engine.draw;
      engine.draw=(t,p)=>{
        const card=draw(t,p);
        observed.push({scenario,task:t,card});
        return card;
      };
      return engine;
    };
    async function play(id) {
      const isStar=id==='starGuard',root=isStar?star:await game(id),get=k=>root.getElementById(k);
      const seen=new Set();
      for (const scenario of ['meaning','english','mixed']) {
        const mixed=scenario==='mixed',single=scenario==='meaning';
        if (isStar) {
          get('decks').children[mixed?3:1].click();
          if (!mixed) get('englishOptions').children[single?1:0].click();
        } else {
          root.querySelector('[data-mode='+(mixed?'mixed':'english')+']').click();
          if (!mixed) root.querySelector('[data-focus='+(single?'meaning':'all')+']').click();
        }
        // 固定题型袋顺序，让当前入口首题为词义。
        Math.random=()=>mixed ? (isStar ? .3 : 0) : .99;
        const count=observed.length;
        get(isStar?'start':'startBtn').click();
        Math.random=random;
        const info=observed.at(-1), context=id+' '+scenario;
        check(observed.length===count+1 && info.scenario===scenario,context+' 入口');
        const {card,task}=info;
        check(task.rules.reviewEvery===(single?2:3),context+' 复习频率');
        check(!seen.has(card.answer),context+' 跨入口重复');
        seen.add(card.answer);
        const state=()=>isStar ? records().starMeaning : records().egg.skills[skill];
        check(state().recentWords.at(-1)===card.answer,context+' 展示即保存');
        const buttons=[...root.querySelectorAll(isStar?'.op-key':'.egg-option')];
        check(buttons.length===4,context+' 四选一');
        const correct=card.options.findIndex(o=>o.value===card.answer);
        if (single && isStar) {
          check(card.answer==='cat' && task.reason==='review','接收旧错题');
          buttons[(correct+1)%4].click();
          buttons[(correct+2)%4].click();
          check(records().review.find(([k])=>k===key)[1].weight===3,'首次答错只加一次');
        }
        if (single && !isStar) {
          const s=state();
          check(s.level===1 && s.regular.join()==='true,false' && s.stars[0] && s.gap===2,'旧窗口');
          check(s.wrong[key].weight===3,'共享权重只增加一次');
          check(s.reviewByPolicy.default.count===2 && s.reviewByPolicy.default.slot===1,'保留默认复习位');
          check(s.reviewByPolicy.reviewFocus.slot===0 && !('reviewSlot' in s),'换策略不叠加');
        }
        buttons[correct].click();
        if (!isStar && scenario==='english') {
          check(card.answer==='cat' && task.reason==='review','综合使用原有默认位');
          check(!records().review.some(([k])=>k===key),'跨游戏独立答对消错');
        }
        get('pause').click();
        get(isStar?'restart':'abortBtn').click();
      }
    }
    await play('starGuard');
    const saved=JSON.stringify(records().starMeaning);
    await play('eggGuard');
    const after=records();
    check(saved===JSON.stringify(after.starMeaning),'两端进度独立');
    check(after.egg.spelling.words.cat.error===2 && after.review.some(([k,v])=>k==='en.spelling/cat' && v.index===2),'拼写错位保留');
    check(after.review.some(([k,v])=>k==='en.meaning/unknown-old' && v.weight===3),'未知键保留');
    for (const [k,v] of Object.entries(old)) check(localStorage.getItem(k)===JSON.stringify(v),'保留原档 '+k);
    document.body.dataset.tests='passed';
  } catch (error) { document.body.textContent=error.stack; }
  finally {Math.random=random;}
});
