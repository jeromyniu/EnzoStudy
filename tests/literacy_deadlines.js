// 临时浏览器目录内验证两种计时边界和运行中存储降级。
window.addEventListener('load',async()=>{
  const check=(ok,message)=>{if(!ok) throw Error(message);};
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const game=async id=>{
    await openItem(findItem(id));
    return mounted.get(id).host.shadowRoot;
  };
  try {
    const observer=window.ResizeObserver;
    let star;
    try {
      window.ResizeObserver=undefined;
      star=await game('starGuard');
      window.dispatchEvent(new Event('resize'));
      check(star.getElementById('space').clientWidth>0,'无布局观察器仍能打开星球选关');
    } finally {window.ResizeObserver=observer;}
    const records=()=>JSON.parse(localStorage.getItem(GuardProgress.snapshot)).records;
    check(star.getElementById('saveNote').hidden,'可存档时不提示');
    const open=LiteracySession.open, timeouts=[];
    LiteracySession.open=config=>{
      const session=open(config), submit=session.submit;
      session.submit=(id,event)=>{
        if (event.type==='timeout') timeouts.push(event.at);
        return submit(id,event);
      };
      return session;
    };
    star.querySelector('#decks > :nth-child(3)').click();
    let now=performance.now();
    performance.now=()=>now;
    star.getElementById('start').click();
    now+=60000;
    await delay(1100);
    check(timeouts.length===1 && timeouts[0]>0,'星球单题超时带时长');
    check(records().review.length===1 && records().review[0][1].weight===1,'单题超时只记一次');
    delete performance.now;
    const egg=await game('eggGuard');
    egg.querySelector('[data-mode=chinese]').click();
    const initial=EggGuardBattle.initial;
    EggGuardBattle.initial=options=>initial({...options,durationMs:1000});
    now=performance.now();
    performance.now=()=>now;
    egg.getElementById('startBtn').click();
    const before=records();
    now+=1001;
    const click=new MouseEvent('click',{bubbles:true});
    Object.defineProperty(click,'timeStamp',{value:now});
    egg.querySelector('.egg-option').dispatchEvent(click);
    await delay(350);
    check(!egg.getElementById('result').hidden,'恐龙蛋已到战斗终点');
    const after=records();
    check(timeouts.length===1 && JSON.stringify(before.review)===JSON.stringify(after.review),'战斗结束未答不计错');
    check(JSON.stringify(before.egg.chinese)===JSON.stringify(after.egg.chinese),'迟到点击不改变熟练度或展示历史');
    const storage=GuardProgress.open(window);
    const external=localStorage.getItem(GuardProgress.snapshot)+' ';
    localStorage.setItem(GuardProgress.snapshot,external);
    egg.getElementById('changeBtn').click();
    egg.getElementById('startBtn').click();
    check(!storage.persistent && localStorage.getItem(GuardProgress.snapshot)===external,'不覆盖其他页面的进度');
    for (const root of [star,egg]) {
      const note=root.getElementById('saveNote');
      check(!note.hidden && note.textContent.includes('其他页面') && note.textContent.includes('仅在本页'),'双端显示降级原因');
    }
    await game('starGuard');
    check(star.getElementById('saveNote').getBoundingClientRect().height>0,'星球存档提示可见');
    document.body.dataset.tests='passed';
  } catch (error) {document.body.textContent=error.stack;}
  finally {delete performance.now;}
});
