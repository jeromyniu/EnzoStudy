// 参考一年级语文课题，按小图能表达的含义选词。每行依次为基础单字、进阶单字、常用词和较复杂的词。
const guardChineseTopics = {
  自然:'山⛰️ 月🌙 | 水💧 火🔥 | 火山🌋 高山⛰️ 月亮🌙 太阳☀️ | 水滴💧 火苗🔥 星星⭐ 地球🌏',
  天气:'风🌬️ 伞☂️ | 雨🌧️ 雪❄️ | 白云☁️ 下雨🌧️ 雪人⛄ 雨伞☂️ | 雪花❄️ 闪电⚡ 彩虹🌈 晴天🌞',
  身体:'口👄 手✋ | 耳👂 足🦶 | 小脚🦶 耳朵👂 舌头👅 牙齿🦷 | 手掌✋ 嘴巴👄 眼睛👀 鼻子👃',
  植物:'叶🍁 花🌷 | 草🌱 树🌳 | 竹子🎋 小草🌿 大树🌳 枫叶🍁 | 玫瑰🌹 稻谷🌾 蘑菇🍄 红薯🍠',
  身边动物:'马🐴 牛🐮 | 狗🐶 猫🐱 | 小马🐴 小猫🐱 小狗🐶 公鸡🐓 | 奶牛🐄 绵羊🐑 小鸭🦆 兔子🐰',
  野生动物:'虎🐯 鹿🦌 | 象🐘 猴🐵 | 大象🐘 老虎🐯 小鹿🦌 猴子🐵 | 熊猫🐼 松鼠🐿️ 狮子🦁 斑马🦓',
  小动物:'鸟🐦 虫🐛 | 鱼🐟 虾🦐 | 小鱼🐟 青蛙🐸 蚂蚁🐜 蜗牛🐌 | 螃蟹🦀 瓢虫🐞 蝴蝶🦋 蜜蜂🐝',
  果蔬:'瓜🍉 桃🍑 | 梨🍐 橙🍊 | 西瓜🍉 玉米🌽 桃子🍑 苹果🍎 | 梨子🍐 香蕉🍌 葡萄🍇 草莓🍓',
  食物:'饭🍚 面🍜 | 蛋🥚 糖🍬 | 米饭🍚 面条🍜 牛奶🥛 面包🍞 | 鸡蛋🥚 糖果🍬 汉堡🍔 饺子🥟',
  校园:'书📖 尺📏 | 包🎒 笔✏️ | 书本📖 尺子📏 书包🎒 剪刀✂️ | 铅笔✏️ 画笔🖌️ 闹钟⏰ 地图🗺️',
  运动:'弓🏹 球⚽ | 泳🏊 跑🏃 | 足球⚽ 跑步🏃 棒球⚾ 骑车🚴 | 篮球🏀 游泳🏊 滑雪⛷️ 举重🏋️',
  出行:'车🚗 船🚢 | 路🛣️ 锚⚓ | 汽车🚗 火车🚂 飞机✈️ 卡车🚚 | 轮船🚢 帆船⛵ 火箭🚀 地铁🚇'
};

// 同一画面可能兼有两种含义，不能只检查字面是否重复。
const guardChineseConflicts = [
  ['高山','火山'], ['火苗','火山'], ['白云','下雨'], ['太阳','晴天'],
  ['水滴','下雨'], ['汽车','卡车'], ['火车','地铁'], ['小草','枫叶']
];

function guardChinesePractice({win, review = [], topic = ''} = {}) {
  const key = 'star-guard-chinese-v1';
  const pool = [];
  const focused = Object.keys(guardChineseTopics).includes(topic);
  for (const [name, line] of Object.entries(guardChineseTopics)) {
    if (focused && topic !== name) continue;
    for (const [index, group] of line.split(' | ').entries()) {
      for (const token of group.split(' ')) {
        const answer = token.match(/^[一-龥]+/)[0];
        const icon = token.slice(answer.length);
        // 全主题额外从笔画少、轮廓清楚的常用字起步。
        const stage = !focused && index === 0 && '山月口手马牛鸟虫书尺弓车风'.includes(answer) ? -1 : index;
        pool.push({name, answer, icon, stage, prompt:(answer.length === 1 ? '字 ' : '词 ') + icon});
      }
    }
  }
  const levels = {};
  try { Object.assign(levels, JSON.parse(win.localStorage.getItem(key))); } catch {}
  const level = word => [1,2].includes(levels[word.answer]) ? levels[word.answer] : 0;
  const priority = review.map(prompt => pool.find(w => w.prompt === prompt)).filter(Boolean);
  const unseen = shuffleExerciseItems(pool.filter(w => !(w.answer in levels)));
  const seen = shuffleExerciseItems(pool.filter(w => w.answer in levels));
  // 每档至少四分之三的字词独立答对过再进阶。按本机记录恢复，错题仍穿插复习。
  const stages = [...new Set(pool.map(w => w.stage))].sort((a,b) => a-b);
  let unlocked = stages[0], batch = [], last;
  function refill() {
    while (unlocked < stages[stages.length-1]) {
      const current = pool.filter(w => w.stage === unlocked);
      if (current.filter(w => level(w) > 0).length < current.length * .75) break;
      unlocked++;
    }
    const next = [];
    function take(list, count) {
      for (const word of list.slice()) {
        if (!count) break;
        if (word.stage > unlocked) continue;
        if (next.some(w => w.icon === word.icon) || (!next.length && word.icon === last)) continue;
        next.push(word);
        for (const bag of [priority, seen, unseen]) {
          const i = bag.indexOf(word);
          if (i >= 0) bag.splice(i,1);
        }
        count--;
      }
    }
    // 每组六题，优先错题，逐渐引入新词。字与词共用图时隔组出现。
    take(priority, 4);
    take(unseen, 2);
    take(seen, 6 - next.length);
    take(unseen, 6 - next.length);
    // 单主题首档只有两个字，首个候选若与上题相同，放到本组末尾。
    take(seen, 6 - next.length);
    batch = next;
  }
  return () => {
    if (!batch.length) refill();
    const word = batch.shift();
    seen.push(word);
    const {name,answer,icon,prompt} = word;
    last = icon;
    const excluded = guardChineseConflicts.filter(pair => pair.includes(answer)).flat();
    const others = pool.filter(w => w.answer.length === answer.length && w !== word && !excluded.includes(w.answer));
    const hard = level(word) === 2;
    // 同档优先，单主题不足四个选项时才补入下一档。
    const rank = w => (w.stage > unlocked ? 2 : 0) + Number(hard ? w.name !== name : w.name === name);
    const candidates = shuffleExerciseItems(others).sort((a,b) => rank(a) - rank(b));
    const symbols = shuffleExerciseItems([answer,...candidates.slice(0,hard ? 3 : 1).map(w => w.answer)]);
    return [{
      kind:'看图识字词', chinese:true, icon, prompt, solution:answer, symbols, labels:symbols,
      instruction:answer.length === 1 ? '看图选字' : '看图选词',
      hint:icon + ' ' + answer, describe:value => value,
      judge:value => value === answer ? 'hit' : 'retry',
      settle(clean) {
        levels[answer] = clean ? Math.min(2,level(word)+1) : 0;
        if (!clean) priority.push(word);
        try { win.localStorage.setItem(key,JSON.stringify(levels)); } catch {}
      }
    }];
  };
}
