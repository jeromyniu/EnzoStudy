// 临时 Chrome 配置。损坏的词义区不能覆盖快照，也不应阻止任一游戏开局。
window.addEventListener('load',async()=>{
  const check=(ok,msg)=>{if(!ok) throw Error(msg);};
  try {
    const key='guard-progress-v2',raw=JSON.stringify({version:2,records:{starMeaning:{level:0,recentWords:42}}});
    check(!localStorage.getItem(key) && !localStorage.getItem('guard-progress-active'),'需要空白测试档');
    localStorage.setItem(key,raw);
    localStorage.setItem('guard-progress-active','2');
    for (const id of ['starGuard','eggGuard']) {
      await openItem(findItem(id));
      const root=mounted.get(id).host.shadowRoot,get=k=>root.getElementById(k);
      const star=id==='starGuard';
      if (star) {
        get('decks').children[1].click();
        get('englishOptions').children[1].click();
      } else {
        root.querySelector('[data-mode=english]').click();
        root.querySelector('[data-focus=meaning]').click();
      }
      const note=get('saveNote');
      check(!note.hidden && note.textContent.includes('词义进度格式异常') && note.textContent.includes('本页保留'),id+' 提示');
      get(star?'start':'startBtn').click();
      const options=root.querySelectorAll(star?'.op-key':'.egg-option');
      check(options.length===4,id+' 开局');
      options[0].click();
      get('pause').click();
      get(star?'restart':'abortBtn').click();
      check(localStorage.getItem(key)===raw,id+' 保护旧档');
    }
    document.body.dataset.tests='passed';
  } catch (error) { document.body.textContent=error.stack; }
});
