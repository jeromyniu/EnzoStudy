// 参考一年级语文课题，按小图能表达的含义选词。每行依次为基础单字、进阶单字、常用词和较复杂的词。
const guardChineseTopics = {
  自然:'山⛰️ 月🌙 | 水💧 火🔥 星⭐ 日☀️ 石🪨 | 火山🌋 高山⛰️ 月亮🌙 太阳☀️ | 水滴💧 火苗🔥 星星⭐ 地球🌏',
  天气:'风🌬️ 伞☂️ | 雨🌧️ 雪❄️ 云☁️ | 白云☁️ 下雨🌧️ 雪人⛄ 雨伞☂️ | 雪花❄️ 闪电⚡ 彩虹🌈 晴天🌞',
  身体:'口👄 手✋ | 耳👂 足🦶 脚🦶 牙🦷 | 小脚🦶 耳朵👂 舌头👅 牙齿🦷 | 手掌✋ 嘴巴👄 眼睛👀 鼻子👃',
  植物:'叶🍁 花🌷 | 草🌱 树🌳 竹🎋 田🌾 木🪵 | 竹子🎋 小草🌿 大树🌳 枫叶🍁 | 玫瑰🌹 稻谷🌾 蘑菇🍄 红薯🍠',
  身边动物:'马🐴 牛🐮 | 狗🐶 猫🐱 羊🐑 鸭🦆 | 小马🐴 小猫🐱 小狗🐶 公鸡🐓 | 奶牛🐄 绵羊🐑 小鸭🦆 兔子🐰',
  野生动物:'虎🐯 鹿🦌 | 象🐘 猴🐵 | 大象🐘 老虎🐯 小鹿🦌 猴子🐵 | 熊猫🐼 松鼠🐿️ 狮子🦁 斑马🦓',
  小动物:'鸟🐦 虫🐛 | 鱼🐟 虾🦐 | 小鱼🐟 青蛙🐸 蚂蚁🐜 蜗牛🐌 | 螃蟹🦀 瓢虫🐞 蝴蝶🦋 蜜蜂🐝',
  果蔬:'瓜🍉 桃🍑 | 梨🍐 橙🍊 | 西瓜🍉 玉米🌽 桃子🍑 苹果🍎 | 梨子🍐 香蕉🍌 葡萄🍇 草莓🍓',
  食物:'饭🍚 面🍜 | 蛋🥚 糖🍬 | 米饭🍚 面条🍜 牛奶🥛 面包🍞 | 鸡蛋🥚 糖果🍬 汉堡🍔 饺子🥟',
  校园:'书📖 尺📏 | 包🎒 笔✏️ 门🚪 | 书本📖 尺子📏 书包🎒 剪刀✂️ | 铅笔✏️ 画笔🖌️ 闹钟⏰ 地图🗺️',
  运动:'弓🏹 球⚽ | 泳🏊 跑🏃 | 足球⚽ 跑步🏃 棒球⚾ 骑车🚴 | 篮球🏀 游泳🏊 滑雪⛷️ 举重🏋️',
  出行:'车🚗 船🚢 | 路🛣️ 锚⚓ | 汽车🚗 火车🚂 飞机✈️ 卡车🚚 | 轮船🚢 帆船⛵ 火箭🚀 地铁🚇'
};

// 同一画面可能兼有两种含义，不能只检查字面是否重复。
const guardChineseConflicts = [
  ['脚','足'], ['木','树'], ['高山','火山'], ['火苗','火山'], ['白云','下雨'], ['太阳','晴天'],
  ['水滴','下雨'], ['汽车','卡车'], ['火车','地铁'], ['小草','枫叶']
];

// 前七字也出现在旧词里。单独记录单字，不能用词语成绩代替。
const guardExtraChars = '云星羊鸭脚牙竹日门石田木';
const guardStarterChars = '山月口手马牛鸟虫书尺弓车风';

const guardChinesePool = [];
for (const [topic, line] of Object.entries(guardChineseTopics)) {
  for (const [index, group] of line.split(' | ').entries()) {
    for (const token of group.split(' ')) {
      const answer = token.match(/^[一-龥]+/)[0];
      const icon = token.slice(answer.length);
      const stage = index === 0 && guardStarterChars.includes(answer) ? -1 : index;
      const extra = answer.length === 1 && guardExtraChars.includes(answer);
      guardChinesePool.push({topic, answer, icon, stage, length:answer.length, extra});
    }
  }
}
