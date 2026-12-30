// 每个题源每局创建一次。只提供题面、输入选项、反馈与判定，不读取游戏状态。
// symbols 为空使用数字键；judge 返回 pending / hit / retry。
const guardDecks = (() => {
  const words = [
    ['cat','🐱','猫'], ['dog','🐶','狗'], ['rabbit','🐰','兔子'], ['fish','🐟','鱼'],
    ['frog','🐸','青蛙'], ['duck','🦆','鸭子'], ['pig','🐷','小猪'], ['lion','🦁','狮子'],
    ['tiger','🐯','老虎'], ['bear','🐻','熊'], ['panda','🐼','熊猫'], ['fox','🦊','狐狸'],
    ['mouse','🐭','老鼠'], ['monkey','🐵','猴子'], ['cow','🐮','奶牛'], ['horse','🐴','马'],
    ['sheep','🐑','绵羊'], ['goat','🐐','山羊'], ['elephant','🐘','大象'], ['giraffe','🦒','长颈鹿'],
    ['zebra','🦓','斑马'], ['deer','🦌','鹿'], ['camel','🐪','骆驼'], ['koala','🐨','考拉'],
    ['wolf','🐺','狼'], ['hippo','🦛','河马'], ['rhino','🦏','犀牛'], ['gorilla','🦍','大猩猩'],
    ['kangaroo','🦘','袋鼠'], ['bat','🦇','蝙蝠'], ['squirrel','🐿️','松鼠'], ['hedgehog','🦔','刺猬'],
    ['chicken','🐔','鸡'], ['penguin','🐧','企鹅'], ['owl','🦉','猫头鹰'], ['eagle','🦅','鹰'],
    ['parrot','🦜','鹦鹉'], ['swan','🦢','天鹅'], ['flamingo','🦩','火烈鸟'], ['peacock','🦚','孔雀'],
    ['bee','🐝','蜜蜂'], ['butterfly','🦋','蝴蝶'], ['ladybug','🐞','瓢虫'], ['ant','🐜','蚂蚁'],
    ['snail','🐌','蜗牛'], ['spider','🕷️','蜘蛛'], ['worm','🪱','虫子'], ['mosquito','🦟','蚊子'],
    ['snake','🐍','蛇'], ['turtle','🐢','乌龟'], ['lizard','🦎','蜥蜴'], ['dinosaur','🦕','恐龙'],
    ['dragon','🐉','龙'], ['unicorn','🦄','独角兽'], ['crocodile','🐊','鳄鱼'], ['shark','🦈','鲨鱼'],
    ['whale','🐳','鲸鱼'], ['dolphin','🐬','海豚'], ['crab','🦀','螃蟹'], ['shrimp','🦐','虾'],
    ['octopus','🐙','章鱼'], ['shell','🐚','贝壳'], ['lobster','🦞','龙虾'], ['seal','🦭','海豹'],
    ['apple','🍎','苹果'], ['banana','🍌','香蕉'], ['pear','🍐','梨'], ['orange','🍊','橙子'],
    ['lemon','🍋','柠檬'], ['grapes','🍇','葡萄'], ['peach','🍑','桃子'], ['cherry','🍒','樱桃'],
    ['melon','🍈','甜瓜'], ['watermelon','🍉','西瓜'], ['strawberry','🍓','草莓'], ['kiwi','🥝','猕猴桃'],
    ['pineapple','🍍','菠萝'], ['mango','🥭','芒果'], ['coconut','🥥','椰子'], ['avocado','🥑','牛油果'],
    ['carrot','🥕','胡萝卜'], ['potato','🥔','土豆'], ['tomato','🍅','番茄'], ['corn','🌽','玉米'],
    ['cucumber','🥒','黄瓜'], ['broccoli','🥦','西兰花'], ['onion','🧅','洋葱'], ['garlic','🧄','大蒜'],
    ['bread','🍞','面包'], ['cake','🍰','蛋糕'], ['milk','🥛','牛奶'], ['egg','🥚','鸡蛋'],
    ['cheese','🧀','奶酪'], ['rice','🍚','米饭'], ['noodles','🍜','面条'], ['pizza','🍕','比萨'],
    ['burger','🍔','汉堡'], ['fries','🍟','薯条'], ['popcorn','🍿','爆米花'], ['sandwich','🥪','三明治'],
    ['meat','🍖','肉'], ['bacon','🥓','培根'], ['dumpling','🥟','饺子'], ['sushi','🍣','寿司'],
    ['cookie','🍪','饼干'], ['candy','🍬','糖果'], ['chocolate','🍫','巧克力'], ['donut','🍩','甜甜圈'],
    ['honey','🍯','蜂蜜'], ['pancakes','🥞','薄饼'], ['juice','🧃','果汁'], ['tea','🍵','茶'],
    ['car','🚗','汽车'], ['bus','🚌','公交车'], ['truck','🚚','货车'], ['taxi','🚕','出租车'],
    ['train','🚆','火车'], ['plane','✈️','飞机'], ['boat','⛵','帆船'], ['bike','🚲','自行车'],
    ['rocket','🚀','火箭'], ['tractor','🚜','拖拉机'], ['ambulance','🚑','救护车'], ['helicopter','🚁','直升机'],
    ['scooter','🛴','滑板车'], ['subway','🚇','地铁'], ['ship','🚢','轮船'], ['canoe','🛶','独木舟'],
    ['moon','🌙','月亮'], ['sun','☀️','太阳'], ['star','⭐','星星'], ['cloud','☁️','云'],
    ['rainbow','🌈','彩虹'], ['rain','🌧️','下雨'], ['snow','❄️','雪'], ['fire','🔥','火'],
    ['tree','🌳','树'], ['flower','🌸','花'], ['cactus','🌵','仙人掌'], ['mushroom','🍄','蘑菇'],
    ['leaf','🍁','叶子'], ['mountain','⛰️','山'], ['volcano','🌋','火山'], ['island','🏝️','小岛'],
    ['house','🏠','房子'], ['school','🏫','学校'], ['hospital','🏥','医院'], ['castle','🏰','城堡'],
    ['tent','⛺','帐篷'], ['bridge','🌉','桥'], ['fountain','⛲','喷泉'], ['beach','🏖️','沙滩'],
    ['eye','👁️','眼睛'], ['nose','👃','鼻子'], ['ear','👂','耳朵'], ['mouth','👄','嘴巴'],
    ['tooth','🦷','牙齿'], ['tongue','👅','舌头'], ['hand','✋','手'], ['foot','🦶','脚'],
    ['hat','🎩','帽子'], ['shirt','👕','上衣'], ['dress','👗','连衣裙'], ['socks','🧦','袜子'],
    ['shoes','👟','鞋子'], ['gloves','🧤','手套'], ['scarf','🧣','围巾'], ['glasses','👓','眼镜'],
    ['book','📖','书'], ['pencil','✏️','铅笔'], ['pen','🖊️','钢笔'], ['ruler','📏','尺子'],
    ['scissors','✂️','剪刀'], ['bag','🎒','书包'], ['clock','🕒','时钟'], ['bell','🔔','铃铛'],
    ['ball','⚽','球'], ['kite','🪁','风筝'], ['drum','🥁','鼓'], ['guitar','🎸','吉他'],
    ['piano','🎹','钢琴'], ['violin','🎻','小提琴'], ['trumpet','🎺','小号'], ['balloon','🎈','气球'],
    ['gift','🎁','礼物'], ['robot','🤖','机器人'], ['puzzle','🧩','拼图'], ['crown','👑','王冠'],
    ['diamond','💎','钻石'], ['heart','❤️','爱心'], ['doll','🪆','套娃'], ['dice','🎲','骰子'],
    ['door','🚪','门'], ['bed','🛏️','床'], ['chair','🪑','椅子'], ['lamp','🪔','油灯'],
    ['key','🔑','钥匙'], ['mirror','🪞','镜子'], ['umbrella','☂️','雨伞'], ['basket','🧺','篮子'],
    ['spoon','🥄','勺子'], ['bowl','🥣','碗'], ['bottle','🍼','奶瓶'], ['toothbrush','🪥','牙刷'],
    ['soap','🧼','肥皂'], ['broom','🧹','扫帚'], ['bucket','🪣','桶'], ['candle','🕯️','蜡烛'],
    ['phone','📱','手机'], ['camera','📷','相机'], ['computer','💻','电脑'], ['radio','📻','收音机'],
    ['watch','⌚','手表'], ['hammer','🔨','锤子'], ['magnet','🧲','磁铁'], ['battery','🔋','电池'],
    ['hen','🐔','母鸡'], ['chick','🐥','小鸡'], ['bird','🐦','小鸟'], ['goose','🪿','鹅'],
    ['crow','🐦‍⬛','乌鸦'], ['dove','🕊️','鸽子'], ['otter','🦦','水獭'], ['squid','🦑','鱿鱼'],
    ['bull','🐂','公牛'], ['ram','🐏','公羊'], ['lamb','🐑','羊羔'], ['rat','🐀','老鼠'],
    ['zoo','🦁','动物园'], ['bug','🐛','小虫'], ['web','🕸️','蜘蛛网'], ['nest','🪺','鸟巢'],
    ['paw','🐾','爪印'], ['bone','🦴','骨头'], ['pup','🐶','小狗'], ['bunny','🐰','小兔'],
    ['pony','🐴','小马'], ['taco','🌮','墨西哥卷饼'], ['soup','🍲','汤'], ['salad','🥗','沙拉'],
    ['steak','🥩','牛排'], ['pie','🥧','派'], ['toast','🍞','烤面包'], ['pasta','🍝','意大利面'],
    ['chili','🌶️','辣椒'], ['nut','🥜','坚果'], ['bean','🫘','豆子'], ['pea','🫛','豌豆'],
    ['lime','🍋‍🟩','青柠'], ['grape','🍇','葡萄'], ['berry','🫐','浆果'], ['olive','🫒','橄榄'],
    ['salt','🧂','盐'], ['ice','🧊','冰块'], ['water','💧','水'], ['soda','🥤','汽水'],
    ['cup','☕','杯子'], ['mug','☕','马克杯'], ['fork','🍴','餐叉'], ['knife','🔪','餐刀'],
    ['plate','🍽️','盘子'], ['pan','🍳','平底锅'], ['pot','🍲','锅'], ['jar','🫙','罐子'],
    ['box','📦','箱子'], ['can','🥫','罐头'], ['red','🔴','红色'], ['blue','🔵','蓝色'],
    ['green','🟢','绿色'], ['brown','🟤','棕色'], ['black','⚫','黑色'], ['white','⚪','白色'],
    ['pink','🩷','粉色'], ['one','1️⃣','一'], ['two','2️⃣','二'], ['three','3️⃣','三'],
    ['four','4️⃣','四'], ['five','5️⃣','五'], ['six','6️⃣','六'], ['seven','7️⃣','七'],
    ['eight','8️⃣','八'], ['nine','9️⃣','九'], ['ten','🔟','十'], ['zero','0️⃣','零'],
    ['plus','➕','加号'], ['minus','➖','减号'], ['left','⬅️','左边'], ['right','➡️','右边'],
    ['down','⬇️','向下'], ['stop','🛑','停止'], ['run','🏃','跑步'], ['walk','🚶','走路'],
    ['swim','🏊','游泳'], ['dance','💃','跳舞'], ['sing','🎤','唱歌'], ['clap','👏','拍手'],
    ['wave','👋','挥手'], ['hug','🤗','拥抱'], ['kiss','😘','亲吻'], ['laugh','😂','大笑'],
    ['cry','😭','哭'], ['smile','😊','微笑'], ['sleep','😴','睡觉'], ['read','📖','阅读'],
    ['write','✍️','写字'], ['draw','🖍️','画画'], ['cook','🧑‍🍳','做饭'], ['eat','😋','吃'],
    ['drink','🥤','喝'], ['ride','🚴','骑车'], ['ski','⛷️','滑雪'], ['surf','🏄','冲浪'],
    ['row','🚣','划船'], ['fly','✈️','飞行'], ['climb','🧗','攀爬'], ['kick','🦵','踢'],
    ['wash','🧼','清洗'], ['think','🤔','思考'], ['look','👀','看'], ['hear','👂','听见'],
    ['happy','😄','开心'], ['sad','😢','难过'], ['angry','😠','生气'], ['tired','😫','疲倦'],
    ['cold','🥶','寒冷'], ['hot','🥵','炎热'], ['cool','😎','酷'], ['boy','👦','男孩'],
    ['girl','👧','女孩'], ['baby','👶','宝宝'], ['man','👨','男人'], ['woman','👩','女人'],
    ['mom','👩','妈妈'], ['dad','👨','爸爸'], ['king','🤴','国王'], ['queen','👸','女王'],
    ['pilot','🧑‍✈️','飞行员'], ['face','🙂','脸'], ['hair','💇','头发'], ['arm','💪','手臂'],
    ['leg','🦵','腿'], ['feet','👣','双脚'], ['lips','👄','双唇'], ['brain','🧠','大脑'],
    ['cap','🧢','鸭舌帽'], ['coat','🧥','外套'], ['boot','👢','靴子'], ['sock','🧦','一只袜子'],
    ['shoe','👟','一只鞋'], ['tie','👔','领带'], ['jeans','👖','牛仔裤'], ['pants','👖','长裤'],
    ['ring','💍','戒指'], ['gem','💎','宝石'], ['mask','😷','口罩'], ['purse','👛','零钱包'],
    ['home','🏠','家'], ['sofa','🛋️','沙发'], ['bath','🛁','泡澡'], ['tub','🛁','浴缸'],
    ['brush','🖌️','画笔'], ['bin','🗑️','垃圾桶'], ['lock','🔒','锁'], ['pin','📌','图钉'],
    ['clip','📎','回形针'], ['note','📝','便条'], ['paper','📄','纸'], ['page','📄','书页'],
    ['map','🗺️','地图'], ['mail','✉️','邮件'], ['card','💳','卡片'], ['paint','🎨','颜料'],
    ['art','🎨','美术'], ['music','🎵','音乐'], ['song','🎶','歌曲'], ['horn','📯','号角'],
    ['flute','🪈','长笛'], ['game','🎮','游戏'], ['chess','♟️','国际象棋'], ['toy','🧸','玩具'],
    ['goal','🥅','球门'], ['golf','⛳','高尔夫'], ['flag','🚩','旗子'], ['bow','🏹','弓'],
    ['sunny','☀️','晴朗'], ['rainy','🌧️','下雨的'], ['wind','💨','风'], ['fog','🌫️','雾'],
    ['sky','🌌','天空'], ['night','🌃','夜晚'], ['day','🌞','白天'], ['sea','🌊','大海'],
    ['ocean','🌊','海洋'], ['rock','🪨','石头'], ['hill','⛰️','小山'], ['earth','🌍','地球'],
    ['world','🌏','世界'], ['rose','🌹','玫瑰'], ['tulip','🌷','郁金香'], ['plant','🪴','植物'],
    ['palm','🌴','棕榈树'], ['pine','🌲','松树'], ['wood','🪵','木头'], ['log','🪵','原木'],
    ['grass','🌿','草'], ['farm','🚜','农场'], ['hut','🛖','小屋'], ['camp','⛺','露营'],
    ['park','🏞️','公园'], ['city','🏙️','城市'], ['bank','🏦','银行'], ['shop','🏪','商店'],
    ['hotel','🏨','酒店'], ['road','🛣️','公路'], ['van','🚐','面包车'], ['jeep','🚙','吉普车'],
    ['tram','🚊','有轨电车'], ['wheel','🛞','车轮'], ['cart','🛒','购物车'], ['tool','🛠️','工具'],
    ['brick','🧱','砖块'], ['coin','🪙','硬币'], ['money','💰','钱'], ['light','💡','灯光'],
    ['bulb','💡','灯泡'], ['plug','🔌','插头'], ['video','📹','视频'], ['timer','⏲️','计时器'],
    ['alarm','⏰','闹钟'], ['time','⌚','时间'], ['magic','🪄','魔法'], ['alien','👽','外星人'],
    ['ghost','👻','幽灵'], ['fairy','🧚','仙子'], ['wand','🪄','魔法棒'],
    ['dawn','🌅','黎明'], ['yawn','🥱','打哈欠'], ['wink','😉','眨眼'], ['snowy','🌨️','下雪的'],
    ['foggy','🌫️','有雾的'], ['windy','💨','刮风的'], ['storm','⛈️','暴风雨']
  ];
  function question(prompt, answer, options = [], speech = '') {
    function describe(input) {
      const choice = options.find(item => item[1] === input);
      return choice ? choice[1] + ' ' + choice[2] : input;
    }
    return {
      solution: describe(answer), describe,
      prompt, speech, symbols: options.map(o => o[1]), labels: options.map(o => o[2]),
      hint: prompt + ' = ' + answer,
      conflicts(candidate) {
        return answer.startsWith(candidate) || candidate.startsWith(answer);
      },
      judge(value) {
        if (value === answer) return 'hit';
        return !options.length && answer.startsWith(value) ? 'pending' : 'retry';
      }
    };
  }
  // 难度只由本局独立答对的数学题数推进。每档保留一部分上一档题目。
  function math({double = false, review = []} = {}) {
    const priority = review.filter(prompt => /^\d{1,2} [−+] \d{1,2}$/.test(prompt)).map(prompt => {
      const [a, op, b] = prompt.split(' ');
      return [Number(a), op === '+' ? Number(b) : -Number(b)];
    }).filter(([a,b]) => a > 0 && b && a+b >= 0 && a+b <= 99);
    let count = 0;
    function arithmetic(a, b) {
      const item = question(a + (b > 0 ? ' + ' : ' − ') + Math.abs(b), String(a + b));
      item.onFirstTry = () => { mastered++; };
      return item;
    }
    let mastered = 0, issued = 0;
    const pools = new Map();
    function build(level, plus) {
      if (level >= 3) return twoDigitPool(plus, level === 3).slice();
      const limit = [5, 10, 20][level];
      const items = [];
      for (let a = 1; a <= limit; a++) {
        for (let b = 1; b <= (plus ? limit - a : a); b++) {
          const crossing = plus ? a % 10 + b % 10 >= 10 : a % 10 < b % 10;
          if (level === 2 ? crossing : level === 0 || !crossing) {
            items.push([a, plus ? b : -b]);
          }
        }
      }
      return items;
    }
    function take(level, plus, live, reserved) {
      const key = level * 2 + Number(plus);
      if (!pools.has(key)) pools.set(key, shuffleExerciseItems(build(level, plus)));
      const pool = pools.get(key);
      // 同屏答案不得相同或互为前缀。遇到整档冲突（例如 1 与十几），换基础题。
      const valid = ([a,b]) => !live?.conflicts(String(a+b)) && !reserved?.conflicts(String(a+b));
      let index = pool.findIndex(pair => valid(pair) &&
        !priority.some(([a,b]) => pair[0] === a && pair[1] === b));
      if (index < 0) index = pool.findIndex(valid);
      if (index < 0) return take(0, plus, live, reserved);
      const [a,b] = pool.splice(index,1)[0];
      pool.push([a,b]);
      const queued = priority.findIndex(([x,y]) => x === a && y === b);
      if (queued >= 0) priority.splice(queued,1);
      return arithmetic(a,b);
    }
    function next(plus, live, reserved) {
      // 每三题预留一个复习位置。难题等同档解锁，答案冲突则延后。
      if (++count % 3 === 2) {
        const index = priority.findIndex(([a,b]) => {
          const max = Math.max(a,Math.abs(b),a+b);
          const level = max <= 5 ? 0 : max <= 10 && a%10 + b >= 0 && a%10+b < 10 ? 1 :
            max <= 20 ? 2 : Math.abs(b) < 10 ? 3 : 4;
          return mastered >= 5*level && !live?.conflicts(String(a+b)) && !reserved?.conflicts(String(a+b));
        });
        if (index >= 0) return arithmetic(...priority.splice(index,1)[0]);
      }
      const tier = Math.min(4, Math.floor(mastered / 5));
      const review = tier && ++issued % 3 === 0;
      return take(review ? tier - 1 : tier, plus, live, reserved);
    }
    return live => {
      const plus = exerciseRandomInt(0,1) === 1;
      const first = next(plus, live);
      return double ? [first, next(!plus, live, first)] : [first];
    };
  }

  const spellingWords = words.filter(([name]) => name.length >= 3 && name.length <= 5);
  // 跨科混合只使用这两种英语题，英语综合随机抽取全部三种。
  const wordLessons = [
    {id:'meaning', name:'单词含义', create:guardMeaningDeck(words)},
    {id:'spelling', name:'单词拼写', create:({win,review = []}) => guardSpellingPractice(spellingWords,win,review)}
  ];
  const englishLessons = [...wordLessons,
    {id:'qa',name:'问答',create:({review}) => guardQaDeck(words,review)}
  ];
  function english(settings = {}) {
    const lesson = englishLessons.find(item => item.id === settings.focus);
    if (lesson) return lesson.create(settings);
    const sources = englishLessons.map(item => item.create(settings));
    // 每种题型各放两份再洗牌，允许连续两题同类，跨组避免三连。
    let order = [], previous;
    return () => {
      if (!order.length) {
        order = shuffleExerciseItems([...sources, ...sources]);
        if (order[0] === previous) {
          const next = order.findIndex(source => source !== previous);
          [order[0],order[next]] = [order[next],order[0]];
        }
      }
      previous = order.shift();
      return previous();
    };
  }
  function mixed(settings = {}) {
    // 每轮各题型各一波。专项中的主题和英语筛选不限制混合练习。
    const sources = [math(settings), ...wordLessons.map(item => item.create(settings)),
      guardChinesePractice({...settings, topic:''})];
    let order = [], previous;
    return live => {
      if (!order.length) {
        order = shuffleExerciseItems(sources.slice());
        if (order[order.length-1] === previous) order.unshift(order.pop());
      }
      previous = order.pop();
      return previous(live);
    };
  }
  const englishOptions = [{id:'all',name:'综合'}, ...englishLessons];
  return [
    {name: '数学', description: '从 5 以内开始，逐步挑战进退位和两位数', math: true, create: math},
    {name: '英语练习', description: '选择英语题型，答对击毁飞碟', englishOptions, create:english},
    {name:'语文', description:'看图识字词 · 从简单单字到双字词，先二选一再四选一', topics:Object.keys(guardChineseTopics), create:guardChinesePractice},
    {name:'混合', description:'数学、单词含义、单词拼写、看图识字词随机轮换', math:true, create:mixed}
  ];
})();
