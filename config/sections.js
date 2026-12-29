// 数组顺序决定栏目和页卡顺序。移动页卡时，把它的 ID 移到目标栏目的 cellIds。
const SECTIONS = [
  {"id": "lectures", "title": "讲台", "cellIds": ["commutativeAddition", "placeValue", "makeTen", "inverseOperations", "subtractTen", "missingNumber", "twoDigitAddSub", "hundredMath", "sequenceLesson", "clockIntro", "shapeIntro"]},
  {"id": "practice", "title": "练习", "cellIds": ["addsub", "makeTenPractice", "subtractTenPractice", "timedAddsub", "commutativePractice", "comprehensive", "findPattern"]},
  {"id": "games", "title": "益智游戏", "cellIds": ["sudoku", "arithmeticCrossword", "soundMemory", "starGuard"]}
];
