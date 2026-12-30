// 键名对应页卡目录和注册键。page 选择共享页面类型，dependencies 先于业务脚本加载。
const CELL_CONFIG = {
  "commutativeAddition": {"icon": "🔁", "title": "加法交换律", "desc": "换个顺序，总数一样"},
  "makeTen": {"page": "ten-frame", "icon": "🔟", "title": "凑十法", "desc": "十格框动画"},
  "placeValue": {"icon": "🟩", "title": "认识十位和个位", "desc": "把十个一圈成一组"},
  "subtractTen": {"page": "ten-frame", "icon": "➖", "title": "跨十减法", "desc": "先算个位 · 先拆十"},
  "inverseOperations": {"icon": "🔄", "title": "加减互逆", "desc": "一张分成图 · 四个算式"},
  "missingNumber": {"icon": "❓", "title": "补上缺的数", "desc": "问号藏在哪里 · 看图找缺的数"},
  "twoDigitAddSub": {"icon": "✂️", "title": "两位数加减", "desc": "先标十位和个位 · 不进退位", "dependencies": ["problems.js"]},
  "hundredMath": {"icon": "🧮", "title": "100 以内加减法", "desc": "加减几和几十 · 进退位 · 竖式", "dependencies": ["problems.js"]},
  "sequenceLesson": {"page": "sequence", "icon": "🔢", "title": "找规律填数字", "desc": "看台阶 · 找差值 · 列算式"},
  "clockIntro": {"icon": "🕐", "title": "认识钟表", "desc": "自由拨针 · 时针分针秒针都能拖"},
  "shapeIntro": {"icon": "🔷", "title": "认识图形", "desc": "分一分 · 摸一摸 · 描一描 · 拼一拼", "dependencies": ["lessons.js"]},
  "addsub": {"page": "exercise", "icon": "➕", "title": "加减法练习", "desc": "进位加法 · 10以内减法"},
  "makeTenPractice": {"page": "exercise", "icon": "🔟", "title": "凑十填空", "desc": "填一填 · 两个数凑成 10"},
  "subtractTenPractice": {"page": "exercise", "icon": "➖", "title": "跨十减法", "desc": "直接算 · 每组 15 题"},
  "timedAddsub": {"icon": "⏱️", "title": "加减法 · 计时", "desc": "每组 10 题 · 自动换题"},
  "commutativePractice": {"page": "exercise", "icon": "🔁", "title": "加法交换律练习", "desc": "交换加数 · 算式填空"},
  "comprehensive": {"page": "exercise", "icon": "🎯", "title": "综合练习", "desc": "分与合 · 比大小 · 找规律 · 看图列式"},
  "findPattern": {"icon": "🧵", "title": "找规律", "desc": "拖一拖 · 找出「一组」", "dependencies": ["levels.js"]},
  "starGuard": {"icon": "🚀", "title": "星球保卫战", "desc": "答题开炮 · 守护基地", "dependencies": ["english.js", "chinese.js", "qaAudio.js", "prepositions.js", "qa.js", "questions.js", "voice.js", "music.js", "impact.js", "review.js"]},
  "soundMemory": {"icon": "🎵", "title": "听声排队", "desc": "听声音 · 记顺序", "dependencies": ["digit-audio.js"]},
  "sudoku": {"icon": "🧩", "title": "快乐数独", "desc": "小朋友版数字推理", "dependencies": ["puzzles.js", "rules.js"]}
};
