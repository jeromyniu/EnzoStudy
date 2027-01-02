// 只在 test_pages.py 新建的空白浏览器目录注入本测试。生产页面不会加载。
window.addEventListener('load',async()=>{
  try {
    const check=(ok,message)=>{if(!ok) throw Error(message);};
    const legacy={
      'star-guard-chinese-v1':{羊:2,鸭:1,pictureTurn:{skip:0,recent:['鸭']},unlockedByTopic:{身边动物:2,all:1},rotations:{身边动物:['马']}},
      'egg-guard-progress-v1':{version:1,settings:{mode:'chinese',topic:'身边动物',englishFocus:'all'},
        skills:{'zh.all':{level:1},'zh.身边动物':{level:1},'math.add':{wrong:{'math.add/4+1':{weight:1,seq:1}},seq:1}},
        chinese:{levels:{羊:1},turn:{skip:0,recent:['牛']},rotations:{身边动物:['牛']}}},
      'guard-shared-review-v1':[['zh/身边动物/羊',{weight:2}],['en.meaning/cat',{weight:1}]]
    };
    check(!localStorage.getItem('guard-progress-active') && Object.keys(legacy).every(k=>!localStorage.getItem(k)),
      '必须使用空白测试目录');
    for(const [key,value] of Object.entries(legacy)) localStorage.setItem(key,JSON.stringify(value));
    async function game(id) {
      await openItem(findItem(id));
      return mounted.get(id).host.shadowRoot;
    }
    const star=await game('starGuard');
    star.querySelector('#decks > :nth-child(3)').click();
    star.getElementById('start').click();
    const keys=[...star.querySelectorAll('.op-key')];
    check(keys.length===4 && keys.some(k=>k.getAttribute('aria-label')==='羊'),'星球旧档熟练度');
    keys.find(k=>k.getAttribute('aria-label')!=='羊').click();
    const snapshot=()=>JSON.parse(localStorage.getItem(GuardProgress.snapshot)).records;
    const mid=snapshot();
    check(mid.star.pictureTurn.byId.zh000062===0 && !('recent' in mid.star.pictureTurn),'星球旧档首题看图，按 ID 记方向');
    check(mid.review.find(([key])=>key==='zh/zh000062')[1].weight===3,'首次答错只记一次');
    check(mid.egg.chinese.levels.zh000062===1 && mid.star.zh000062===0,'进度分开');
    const egg=await game('eggGuard');
    egg.querySelector('[data-mode=chinese]').click();
    egg.getElementById('startBtn').click();
    const options=[...egg.querySelectorAll('.egg-option')];
    check(options.length===2 && egg.querySelector('.egg-bigicon').textContent==='🐑','接收错题，独立选项数');
    options.find(k=>k.getAttribute('aria-label')==='羊').click();
    const after=snapshot();
    check(JSON.stringify(mid.star)===JSON.stringify(after.star) && after.egg.chinese.levels.zh000062===2,'仅当前游戏进度更新');
    check(after.egg.chinese.turn.byId.zh000062===0 && !('recent' in after.egg.chinese.turn),'恐龙蛋旧档首题看图，按 ID 记方向');
    check(after.egg.chinese.rotations.all.includes('zh000062') && after.star.rotations.all.includes('zh000062'),'旧主题偏好不限制全库轮换');
    check(after.egg.skills['zh.t005'].level===1 && after.star.skills['zh.t005'].level===2,'保留两个旧档位');
    check(JSON.stringify(after.review)==='[["en.meaning/cat",{"weight":1}]]','仅消除目标错题');
    check(after.egg.skills['math.add'].wrong['math.add/4+1'].weight===1,'保留数学记录');
    for(const [k,v] of Object.entries(legacy)) check(localStorage.getItem(k)===JSON.stringify(v),'原档不得覆盖');
    document.body.dataset.tests='passed';
  } catch (error) { document.body.textContent=error.stack; }
});
