const PATTERN_SHAPE_NAMES = {
  circle: '圆形',
  triangle: '三角形',
  square: '正方形',
  star: '星形',
  diamond: '菱形'
};

const PATTERN_FILL_NAMES = {outline: '空心', solid: '实心', accent: '蓝色'};
const PATTERN_LETTERS = 'ABCDE';

const PATTERN_LEVELS = [
  {
    type: 'group',
    title: '找出一组',
    accessibleHint: '从左往右，拖一拖圈出一组。也可以点一组的第一颗和最后一颗。',
    wrong: '找一找，从哪一颗开始和开头排得一样？',
    variants: ['AB', 'AAB', 'AABB']
  },
  {
    type: 'fill',
    title: '拖进空位',
    accessibleHint: '哪一个图形应该放在空位？可以拖过去，也可以先点图形，再点空位。',
    wrong: '对照前面完整的一组，找找空位对应的图形。',
    variants: ['AB', 'ABC', 'ABAC']
  },
  {
    type: 'paint',
    title: '给珠子涂色',
    accessibleHint: '照前面的样子给四颗虚线珠子涂色。可以反复用同一种颜色。',
    wrong: '从左边数一数，每一种珠子连着出现几颗？',
    reusable: true,
    variants: ['AB', 'AAB', 'AABB', 'ABBB']
  },
  {
    type: 'hidden',
    title: '盒子里藏着什么',
    hint: '数一数每组有几颗实心珠。',
    wrong: '从左往右数一数，看实心珠是一组比一组多，还是一组比一组少。',
    variants: [[1, 2, 3, 4], [4, 3, 2, 1]]
  },
  {
    type: 'error',
    title: '哪一个是错的',
    accessibleHint: '有一个图形排错了。点一点，找出它。',
    wrong: '对照其他完整的小组，找找哪里不一样。',
    variants: ['AB', 'AAB', 'ABBA']
  },
  {
    type: 'nth',
    wrong: '一组一组地数，再看看进入下一组后还要数几颗。',
    variants: ['AB', 'ABC', 'AABB']
  },
  {
    type: 'symbol',
    title: '用字母写出一组',
    wrong: '按第一组图形的顺序，再对照题目里的字母。',
    reusable: true,
    variants: ['ABC', 'AABC', 'ABAC']
  },
  {
    type: 'wall',
    title: '数墙的秘密',
    hint: '下面相邻两块相加，填在上面。',
    tray: ['n:7', 'n:9', 'n:16', 'n:8', 'n:6', 'n:17'],
    answers: ['n:7', 'n:9', 'n:16'],
    wrong: '从最下面一层开始，加一加相邻的两块砖。',
    say: '3 + 4 = 7，4 + 5 = 9，7 + 9 = 16。'
  },
  {
    type: 'whichDiffers',
    title: '哪一排的规律不一样？',
    accessibleHint: '三排珠子，有两排的规律是同一类。点一点不一样的那一排。',
    questions: [
      {
        wrong: '从哪颗开始可以不同。看看每排列了几颗又开始重复。',
        variants: [
          {common: 'AB', odd: 'AAB', length: 6},
          {common: 'AAB', odd: 'AB', length: 6},
          {common: 'AB', odd: 'AABB', length: 8},
          {common: 'AABB', odd: 'AB', length: 8}
        ]
      },
      {
        wrong: '比较每一组的实心珠：哪些排在重复，哪一排的数量在变化？',
        variants: [
          {common: 'AB', counts: [1, 3]},
          {common: 'AAB', counts: [1, 2, 3]},
          {common: 'ABBA', counts: [4, 2]}
        ]
      }
    ]
  },
  {
    type: 'removeOne',
    title: '去掉一颗就对了',
    accessibleHint: '这串珠子多了一颗。点一点那颗多余的，剩下的就会按规律排列。',
    wrong: '去掉它之后，剩下的还不是有规律的。',
    questions: [
      {
        variants: [
          {code: 'AB', copies: 4, extra: 'B'},
          {code: 'AAB', copies: 3, extra: 'B'},
          {code: 'AAAB', copies: 3, extra: 'B'}
        ]
      },
      {
        variants: [
          {code: 'ABC', copies: 4, extra: 'C'},
          {code: 'AABC', copies: 3, extra: 'C'},
          {code: 'ABAC', copies: 3, extra: 'C'}
        ]
      }
    ]
  }
];

function createPatternQuestion(template, previous) {
  if (!template.variants) return template;

  // A new shape can change the appearance of an old pattern. Choose the pattern separately.
  const variant = pickPatternItem(template.variants.filter(item => item !== previous?.variant));
  const shapes = Object.keys(PATTERN_SHAPE_NAMES);
  const beadShape = pickPatternItem(shapes.filter(shape => shape !== previous?.beadShape));
  const otherShapes = shufflePatternItems(shapes.filter(shape => shape !== beadShape));
  const figureShapes = [beadShape, ...otherShapes];
  const figures = figureShapes.map(shape => `${shape}|`);
  const figureNames = figureShapes.map(shape => PATTERN_SHAPE_NAMES[shape]);
  const beadFills = ['', 'solid', 'accent'];
  const beads = beadFills.map(fill => `${beadShape}|${fill}`);
  const beadNames = ['空心', '实心', '蓝色'];
  const question = {...template, beadShape, variant};

  switch (template.type) {
    case 'group': {
      const motif = patternMotif(variant, beads);
      question.period = motif.length;
      question.sequence = repeatPattern(motif, motif.length * 3);
      question.demoShapes = otherShapes.slice(0, motif.length === 2 ? 3 : 2);
      question.say = `${patternMotif(variant, beadNames).join('、')}，${motif.length} 颗一组。`;
      break;
    }
    case 'fill': {
      const motif = patternMotif(variant, figures);
      const sequence = repeatPattern(motif, motif.length * 3);
      // Keep an intact group on both sides of the missing figure.
      const gap = motif.length + Math.floor(Math.random() * motif.length);
      const answer = sequence[gap];
      sequence[gap] = null;
      const distractors = shufflePatternItems(figures.filter(figure => figure !== answer)).slice(0, 2);
      question.sequence = sequence;
      question.answers = [answer];
      question.tray = shufflePatternItems([answer, ...distractors]);
      question.say = `${patternMotif(variant, figureNames).join('、')}，${motif.length} 个一组。`;
      break;
    }
    case 'paint': {
      const paints = ['fill:outline', 'fill:solid', 'fill:accent'];
      const motif = patternMotif(variant, beads);
      question.sequence = [...motif, ...motif, ...Array(4).fill(null)];
      question.answers = repeatPattern(patternMotif(variant, paints), 4);
      question.tray = shufflePatternItems(paints);
      question.say = `${patternMotif(variant, beadNames).join('、')}，${motif.length} 颗一组。`;
      break;
    }
    case 'hidden': {
      const [first, second, hidden, last] = patternBeadGroups(variant, beads);
      question.before = [...first, ...second];
      question.after = last;
      question.answers = hidden;
      question.tray = shufflePatternItems([...hidden, beads[0], beads[2]]);
      question.say = `实心珠依次有 ${variant.join('、')} 颗，一组比一组${variant[0] < variant[1] ? '多' : '少'} 1 颗。`;
      break;
    }
    case 'error': {
      const motif = patternMotif(variant, figures);
      const sequence = repeatPattern(motif, motif.length * 3);
      const middle = Array.from({length: motif.length}, (_, index) => motif.length + index);
      const index = pickPatternItem(middle.filter(position => position !== previous?.answerIndex));
      const correct = figureNames[figures.indexOf(sequence[index])];
      sequence[index] = figures.find(figure => !motif.includes(figure));
      question.sequence = sequence;
      question.answerIndex = index;
      question.say = `${patternMotif(variant, figureNames).join('、')}，${motif.length} 个一组。第 ${index + 1} 个应该是${correct}。`;
      break;
    }
    case 'nth': {
      const motif = patternMotif(variant, shufflePatternItems(beads));
      const number = pickPatternItem([11, 12, 13, 14, 15, 16].filter(value => value !== previous?.number));
      const groupsBefore = Math.floor((number - 1) / motif.length);
      const position = number - groupsBefore * motif.length;
      const answer = motif[position - 1];
      question.number = number;
      question.title = `第 ${number} 颗是什么`;
      question.accessibleHint = `照这样排下去，第 ${number} 颗是什么？`;
      question.sequence = repeatPattern(motif, motif.length * (motif.length > 3 ? 2 : 3));
      question.choices = shufflePatternItems(beads);
      question.answerIndex = question.choices.indexOf(answer);
      question.say = `前 ${groupsBefore * motif.length} 颗有 ${groupsBefore} 组。再数 ${position} 颗，就是这一组的第 ${position} 颗${beadNames[beads.indexOf(answer)]}珠。`;
      break;
    }
    case 'symbol': {
      const motif = patternMotif(variant, figures);
      const labels = figureNames.slice(0, 3).map((name, index) => `${name}用 ${PATTERN_LETTERS[index]}`);
      question.hint = labels.join('，');
      question.sequence = [...motif, ...motif];
      question.answers = Array.from(variant, letter => `sym:${letter}`);
      question.tray = shufflePatternItems(['sym:A', 'sym:B', 'sym:C', 'sym:D']);
      question.say = `一组图形可以用 ${Array.from(variant).join('、')} 表示。`;
      break;
    }
    case 'whichDiffers':
      Object.assign(question, createPatternRows(variant, beads));
      break;
    case 'removeOne': {
      const motif = patternMotif(variant.code, beads);
      const groups = Array.from({length: variant.copies}, (_, index) => index);
      const group = pickPatternItem(groups.filter(index => index !== previous?.extraGroup));
      const withinGroup = variant.code.indexOf(variant.extra);
      question.sequence = repeatPattern(motif, motif.length * variant.copies);
      question.sequence.splice(group * motif.length + withinGroup, 0, motif[withinGroup]);
      question.extraGroup = group;
      question.say = `去掉多出来的一颗，剩下的是${patternMotif(variant.code, beadNames).join('、')}，${motif.length} 颗一组。`;
      break;
    }
  }

  return question;
}

function createPatternRows(variant, beads) {
  const common = patternMotif(variant.common, beads);
  const shiftedStart = common.findIndex(tile => tile !== common[0]);
  const shifted = [...common.slice(shiftedStart), ...common.slice(0, shiftedStart)];
  const odd = variant.odd
    ? repeatPattern(patternMotif(variant.odd, beads), variant.length)
    : patternBeadGroups(variant.counts, beads).flat();
  const rows = shufflePatternItems([repeatPattern(common, odd.length), repeatPattern(shifted, odd.length), odd]);
  const answerIndex = rows.indexOf(odd);
  const rowName = ['上面', '中间', '下面'][answerIndex];
  const difference = variant.odd
    ? `是 ${variant.odd.length} 颗一组`
    : `的实心珠一次比一次${variant.counts[0] < variant.counts[1] ? '多' : '少'}`;
  return {rows, answerIndex, say: `两排都是 ${common.length} 颗一组，只有${rowName}那排${difference}。`};
}

function patternMotif(code, palette) {
  return Array.from(code, letter => palette[PATTERN_LETTERS.indexOf(letter)]);
}

function repeatPattern(motif, length) {
  return Array.from({length}, (_, index) => motif[index % motif.length]);
}

function patternBeadGroups(counts, beads) {
  return counts.map(count => [beads[0], ...Array(count).fill(beads[1])]);
}

function pickPatternItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function shufflePatternItems(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
  }
  return shuffled;
}
