// 键名对应页卡目录和注册键。dependencies 按顺序先于 template.js 和 index.js 加载。
const CELL_CONFIG = {
  "commutativeAddition": {"icon": "🔁", "title": "加法交换律", "desc": "换个顺序，总数一样"},
  "makeTen": {"icon": "🔟", "title": "凑十法", "desc": "十格框动画"},
  "placeValue": {"icon": "🟩", "title": "认识十位和个位", "desc": "把十个一圈成一组"},
  "subtractTen": {"icon": "➖", "title": "跨十减法", "desc": "先减到 10"},
  "inverseOperations": {"icon": "🔄", "title": "加减互逆", "desc": "一张分成图 · 四个算式"},
  "addsub": {"icon": "➕", "title": "加减法练习", "desc": "进位加法 · 10以内减法"},
  "timedAddsub": {"icon": "⏱️", "title": "加减法 · 计时", "desc": "每组 10 题 · 自动换题"},
  "commutativePractice": {"icon": "🔁", "title": "加法交换律练习", "desc": "交换加数 · 算式填空"},
  "comprehensive": {"icon": "🎯", "title": "综合练习", "desc": "分与合 · 找规律 · 看图列式"},
  "findPattern": {"icon": "🧵", "title": "找规律", "desc": "拖一拖 · 找出「一组」", "dependencies": ["levels.js"]},
  "soundMemory": {"icon": "🎵", "title": "听声排队", "desc": "听声音 · 记顺序", "dependencies": ["digit-audio.js"]},
  "sudoku": {"icon": "🧩", "title": "快乐数独", "desc": "小朋友版数字推理", "dependencies": ["puzzles.js", "rules.js"]},
  "arithmeticCrossword": {"icon": "➕", "title": "加减法数独", "desc": "20 以内 · 横竖算式填空", "dependencies": ["puzzles.js"]}
};
