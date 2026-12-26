// 认识图形四课业务数据与纯规则函数，不含 DOM 操作。
const ShapeLessons = (() => {
  const SHAPE_LABELS = Object.freeze({
    rectangle: '长方形', square: '正方形', triangle: '三角形', circle: '圆'
  });
  const TRACE_SLOTS = ['rectangle', 'square', 'triangle', 'circle'];
  const LESSON_CANDIDATES = ['box', 'cube', 'cylinder', 'sphere'];
  const SORT_SHAPES = ['box', 'cube', 'cylinder', 'sphere'];

  // 第 1 课实物池：每种立体 8 件，靠常见教辅与生活物品覆盖不同大小和高矮。
  const REAL_OBJECTS = Object.freeze({
    box: Object.freeze([
      {id: 'toothpaste', icon: '🪥', name: '牙膏盒'},
      {id: 'chalkbox', icon: '📚', name: '粉笔盒'},
      {id: 'pencilcase', icon: '✏️', name: '文具盒'},
      {id: 'dictionary', icon: '📕', name: '字典'},
      {id: 'milkcarton', icon: '🥛', name: '牛奶盒'},
      {id: 'tissuebox', icon: '🧻', name: '纸巾盒'},
      {id: 'brick', icon: '🧱', name: '砖块'},
      {id: 'parcel', icon: '📦', name: '快递箱'}
    ]),
    cube: Object.freeze([
      {id: 'rubik', icon: '🧊', name: '魔方'},
      {id: 'dice', icon: '🎲', name: '骰子'},
      {id: 'sugar', icon: '🍬', name: '方糖'},
      {id: 'block', icon: '🧱', name: '积木块'},
      {id: 'giftbox', icon: '🎁', name: '礼盒'},
      {id: 'tofu', icon: '🧈', name: '豆腐块'},
      {id: 'icecube', icon: '❄️', name: '冰块'},
      {id: 'chessbox', icon: '♟️', name: '棋子盒'}
    ]),
    cylinder: Object.freeze([
      {id: 'can', icon: '🥫', name: '罐头'},
      {id: 'soda', icon: '🥤', name: '易拉罐'},
      {id: 'tube', icon: '🧻', name: '纸筒'},
      {id: 'candle', icon: '🕯️', name: '蜡烛'},
      {id: 'teacup', icon: '☕', name: '茶杯'},
      {id: 'tape', icon: '🌀', name: '胶带卷'},
      {id: 'bottle', icon: '💊', name: '药瓶'},
      {id: 'penholder', icon: '✏️', name: '笔筒'}
    ]),
    sphere: Object.freeze([
      {id: 'pingpong', icon: '🏓', name: '乒乓球'},
      {id: 'basketball', icon: '🏀', name: '篮球'},
      {id: 'football', icon: '⚽', name: '足球'},
      {id: 'marble', icon: '⚪', name: '玻璃珠'},
      {id: 'tennis', icon: '🎾', name: '网球'},
      {id: 'globe', icon: '🌍', name: '地球仪'},
      {id: 'tangyuan', icon: '🍡', name: '汤圆'},
      {id: 'watermelon', icon: '🍉', name: '西瓜'}
    ])
  });

  function shuffle(list, random = Math.random) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function randomInt([min, max], random) {
    return min + Math.floor(random() * (max - min + 1));
  }

  function uniqueCandidates(candidates, features) {
    return candidates.filter(spec =>
      Object.entries(features).every(([key, value]) => spec.properties[key] === value)
    );
  }

  const FEATURE_ICONS = Object.freeze({
    'rolls:none': '▣', 'rolls:one-way': '↔', 'rolls:any': '✥',
    'flatFaces:true': '▱', 'flatFaces:false': '◯',
    'curved:true': '◠', 'curved:false': '▤',
    'sameTopBottom:true': '⇕', 'sameTopBottom:false': '◇',
    'allFacesEqualSquare:true': '▦', 'allFacesEqualSquare:false': '▭',
    'slideWhenPushed:true': '⇒', 'slideWhenPushed:false': '⊘'
  });

  const CURATED_FEATURES = [
    {rolls: 'any', flatFaces: false},
    {rolls: 'one-way', sameTopBottom: true},
    {allFacesEqualSquare: true},
    {slideWhenPushed: true, allFacesEqualSquare: false},
    {rolls: 'none', allFacesEqualSquare: true},
    {curved: true, flatFaces: true},
    {curved: true, flatFaces: false},
    {rolls: 'one-way', curved: true},
    {flatFaces: true, curved: false, allFacesEqualSquare: true},
    {slideWhenPushed: true, rolls: 'none', allFacesEqualSquare: false},
    {rolls: 'any', curved: true},
    {sameTopBottom: true, allFacesEqualSquare: false, slideWhenPushed: true},
    // 教辅常见问法：不能滚 vs 推一推、上下一样粗、有没有平平的面。
    {rolls: 'none', curved: false, allFacesEqualSquare: false},
    {flatFaces: true, sameTopBottom: false},
    {curved: false, sameTopBottom: true, allFacesEqualSquare: true}
  ];

  function makeFeatureChallenges(candidates) {
    const result = [];
    const seen = new Set();
    const signature = features => Object.entries(features).sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => k + '=' + v).join('|');
    const add = features => {
      const key = signature(features);
      if (seen.has(key)) return;
      if (uniqueCandidates(candidates, features).length !== 1) return;
      seen.add(key);
      result.push(features);
    };
    for (const features of CURATED_FEATURES) add(features);
    const values = {
      rolls: ['none', 'one-way', 'any'],
      flatFaces: [true, false],
      curved: [true, false],
      sameTopBottom: [true, false],
      allFacesEqualSquare: [true, false],
      slideWhenPushed: [true, false]
    };
    const keys = Object.keys(values);
    for (const key of keys) {
      for (const value of values[key]) add({[key]: value});
    }
    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        for (const a of values[keys[i]]) {
          for (const b of values[keys[j]]) add({[keys[i]]: a, [keys[j]]: b});
        }
      }
    }
    return result;
  }

  // 每题唯一解；随机组牌，相邻两题答案不同，且首题优先 1–2 个特征，避免一上来过难。
  function makeFeatureDeck(candidates, random = Math.random) {
    const bank = makeFeatureChallenges(candidates);
    const answerOf = features => uniqueCandidates(candidates, features)[0]?.id ?? '';
    const groups = new Map();
    for (const features of bank) {
      const id = answerOf(features);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(features);
    }
    for (const [id, list] of groups) groups.set(id, shuffle(list, random));
    const easy = bank.filter(features => Object.keys(features).length <= 2);
    const first = easy[Math.floor(random() * easy.length)] ?? bank[0];
    const deck = [first];
    if (first) {
      const firstGroup = groups.get(answerOf(first));
      firstGroup.splice(firstGroup.indexOf(first), 1);
    }
    let previous = answerOf(deck[0]);
    while (deck.length < bank.length) {
      const options = [...groups.entries()].filter(([id, list]) => list.length > 0 && id !== previous);
      const pool = options.length ? options : [...groups.entries()].filter(([, list]) => list.length > 0);
      const most = Math.max(...pool.map(([, list]) => list.length));
      const top = pool.filter(([, list]) => list.length === most);
      const [id, list] = top[Math.floor(random() * top.length)];
      deck.push(list.pop());
      previous = id;
    }
    return deck;
  }

  function rotatePoint([x, y], angle) {
    const rad = angle * Math.PI / 180;
    return [x * Math.cos(rad) - y * Math.sin(rad), x * Math.sin(rad) + y * Math.cos(rad)];
  }

  function canonicalPoints(shape, size) {
    if (shape === 'square') {
      const s = size.side;
      return [[-s / 2, -s / 2], [s / 2, -s / 2], [s / 2, s / 2], [-s / 2, s / 2]];
    }
    if (shape === 'rectangle') {
      const {w, h} = size;
      return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    }
    if (shape === 'parallelogram') {
      const {w, h, skew = 0} = size;
      return [
        [-w / 2 - skew / 2, -h / 2],
        [w / 2 - skew / 2, -h / 2],
        [w / 2 + skew / 2, h / 2],
        [-w / 2 + skew / 2, h / 2]
      ];
    }
    if (shape === 'rightTriangle') {
      const {w, h} = size;
      return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2]];
    }
    return [];
  }

  function orientedPoints(shape, size, angle, cx, cy) {
    return canonicalPoints(shape, size).map(point => {
      const [x, y] = rotatePoint(point, angle);
      return [Math.round((x + cx) * 100) / 100, Math.round((y + cy) * 100) / 100];
    });
  }

  function polygonPath(points) {
    return points.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ') + ' Z';
  }

  // 第 1 课抽题：每种立体随机 2 件，优先避开上一轮用过的实物，8 张再打乱。
  function makeSortRound({random = Math.random, previousIds = []} = {}) {
    const previous = new Set(previousIds);
    const cards = [];
    for (const shape of SORT_SHAPES) {
      const pool = REAL_OBJECTS[shape];
      const fresh = pool.filter(item => !previous.has(item.id));
      const source = fresh.length >= 2 ? fresh : pool;
      for (const item of shuffle(source, random).slice(0, 2)) {
        cards.push({...item, shape});
      }
    }
    return shuffle(cards, random);
  }

  function findRealObject(id) {
    for (const shape of SORT_SHAPES) {
      const found = REAL_OBJECTS[shape].find(item => item.id === id);
      if (found) return {...found, shape};
    }
    return null;
  }

  // 第 3 课每次换一题只改尺寸和摆放顺序，不改变立体种类与四个槽位。
  const TRACE_SOLID_IDS = ['box', 'cube', 'prism', 'cylinder', 'sphere'];
  const TRACE_DIMENSION_RANGES = Object.freeze({
    box: {w: [66, 78], d: [36, 44], h: [50, 60]},
    cube: {side: [46, 58]},
    prism: {side: [48, 60], h: [50, 66]},
    cylinder: {r: [24, 30], h: [54, 68]},
    sphere: {r: [28, 34]}
  });

  function makeTraceRound(random = Math.random) {
    const params = {};
    for (const id of TRACE_SOLID_IDS) {
      params[id] = {};
      for (const [key, range] of Object.entries(TRACE_DIMENSION_RANGES[id])) {
        params[id][key] = randomInt(range, random);
      }
    }
    return {order: shuffle(TRACE_SOLID_IDS, random), params};
  }

  const TANGRAM_L = 62.23; // 44√2，七巧板大三角形直角边
  const TANGRAM_S = 31.11; // 22√2，七巧板小三角形直角边 / 正方形边长

  const PUZZLE_LEVELS = [
    {
      id: 'two-triangles-square',
      name: '两块三角形拼正方形',
      slots: [
        {id: 's0', shape: 'rightTriangle', size: {w: 88, h: 88}, angle: 0, cx: 100, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['88x88'], allowedAngles: [0]},
        {id: 's1', shape: 'rightTriangle', size: {w: 88, h: 88}, angle: 180, cx: 100, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['88x88'], allowedAngles: [180]}
      ],
      pieces: [
        {id: 'p0', shape: 'rightTriangle', size: {w: 88, h: 88}, angle: 0},
        {id: 'p1', shape: 'rightTriangle', size: {w: 88, h: 88}, angle: 90}
      ]
    },
    {
      id: 'two-triangles-rectangle',
      name: '两块三角形拼长方形',
      slots: [
        {id: 's0', shape: 'rightTriangle', size: {w: 88, h: 44}, angle: 0, cx: 100, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['88x44'], allowedAngles: [0]},
        {id: 's1', shape: 'rightTriangle', size: {w: 88, h: 44}, angle: 180, cx: 100, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['88x44'], allowedAngles: [180]}
      ],
      pieces: [
        {id: 'p0', shape: 'rightTriangle', size: {w: 88, h: 44}, angle: 0},
        {id: 'p1', shape: 'rightTriangle', size: {w: 88, h: 44}, angle: 90}
      ]
    },
    {
      id: 'two-triangles-big-triangle',
      name: '两块三角形拼大三角形',
      slots: [
        {id: 's0', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 0, cx: 78, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['44x44'], allowedAngles: [0]},
        {id: 's1', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 270, cx: 122, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['44x44'], allowedAngles: [270]}
      ],
      pieces: [
        {id: 'p0', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 90},
        {id: 'p1', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 180}
      ]
    },
    {
      id: 'two-rectangles-square',
      name: '两块长方形拼正方形',
      slots: [
        {id: 's0', shape: 'rectangle', size: {w: 88, h: 44}, angle: 0, cx: 100, cy: 58,
          acceptedShapes: ['rectangle'], acceptedSizes: ['88x44'], allowedAngles: [0, 180]},
        {id: 's1', shape: 'rectangle', size: {w: 88, h: 44}, angle: 0, cx: 100, cy: 102,
          acceptedShapes: ['rectangle'], acceptedSizes: ['88x44'], allowedAngles: [0, 180]}
      ],
      pieces: [
        {id: 'p0', shape: 'rectangle', size: {w: 88, h: 44}, angle: 0},
        {id: 'p1', shape: 'rectangle', size: {w: 88, h: 44}, angle: 180}
      ]
    },
    {
      id: 'two-rectangles-rectangle',
      name: '两块长方形拼长方形',
      slots: [
        {id: 's0', shape: 'rectangle', size: {w: 80, h: 44}, angle: 0, cx: 60, cy: 80,
          acceptedShapes: ['rectangle'], acceptedSizes: ['80x44'], allowedAngles: [0, 180]},
        {id: 's1', shape: 'rectangle', size: {w: 80, h: 44}, angle: 0, cx: 140, cy: 80,
          acceptedShapes: ['rectangle'], acceptedSizes: ['80x44'], allowedAngles: [0, 180]}
      ],
      pieces: [
        {id: 'p0', shape: 'rectangle', size: {w: 80, h: 44}, angle: 0},
        {id: 'p1', shape: 'rectangle', size: {w: 80, h: 44}, angle: 90}
      ]
    },
    {
      id: 'two-squares-rectangle',
      name: '两块正方形拼长方形',
      slots: [
        {id: 's0', shape: 'square', size: {side: 44}, angle: 0, cx: 78, cy: 80,
          acceptedShapes: ['square'], acceptedSizes: ['44'], allowedAngles: [0, 90, 180, 270]},
        {id: 's1', shape: 'square', size: {side: 44}, angle: 0, cx: 122, cy: 80,
          acceptedShapes: ['square'], acceptedSizes: ['44'], allowedAngles: [0, 90, 180, 270]}
      ],
      pieces: [
        {id: 'p0', shape: 'square', size: {side: 44}, angle: 0},
        {id: 'p1', shape: 'square', size: {side: 44}, angle: 90}
      ]
    },
    {
      id: 'four-squares-square',
      name: '四块正方形拼大正方形',
      slots: [
        {id: 's0', shape: 'square', size: {side: 44}, angle: 0, cx: 78, cy: 58,
          acceptedShapes: ['square'], acceptedSizes: ['44'], allowedAngles: [0, 90, 180, 270]},
        {id: 's1', shape: 'square', size: {side: 44}, angle: 0, cx: 122, cy: 58,
          acceptedShapes: ['square'], acceptedSizes: ['44'], allowedAngles: [0, 90, 180, 270]},
        {id: 's2', shape: 'square', size: {side: 44}, angle: 0, cx: 78, cy: 102,
          acceptedShapes: ['square'], acceptedSizes: ['44'], allowedAngles: [0, 90, 180, 270]},
        {id: 's3', shape: 'square', size: {side: 44}, angle: 0, cx: 122, cy: 102,
          acceptedShapes: ['square'], acceptedSizes: ['44'], allowedAngles: [0, 90, 180, 270]}
      ],
      pieces: [
        {id: 'p0', shape: 'square', size: {side: 44}, angle: 0},
        {id: 'p1', shape: 'square', size: {side: 44}, angle: 90},
        {id: 'p2', shape: 'square', size: {side: 44}, angle: 180},
        {id: 'p3', shape: 'square', size: {side: 44}, angle: 270}
      ]
    },
    {
      id: 'four-triangles-rectangle',
      name: '四块三角形拼长方形',
      slots: [
        {id: 's0', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 0, cx: 78, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['44x44'], allowedAngles: [0]},
        {id: 's1', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 180, cx: 78, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['44x44'], allowedAngles: [180]},
        {id: 's2', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 0, cx: 122, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['44x44'], allowedAngles: [0]},
        {id: 's3', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 180, cx: 122, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['44x44'], allowedAngles: [180]}
      ],
      pieces: [
        {id: 'p0', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 0},
        {id: 'p1', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 90},
        {id: 'p2', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 180},
        {id: 'p3', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 270}
      ]
    },
    {
      id: 'square-and-triangles',
      name: '正方形和三角形拼长方形',
      slots: [
        {id: 's0', shape: 'square', size: {side: 44}, angle: 0, cx: 78, cy: 80,
          acceptedShapes: ['square'], acceptedSizes: ['44'], allowedAngles: [0, 90, 180, 270]},
        {id: 's1', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 0, cx: 122, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['44x44'], allowedAngles: [0]},
        {id: 's2', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 180, cx: 122, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['44x44'], allowedAngles: [180]}
      ],
      pieces: [
        {id: 'p0', shape: 'square', size: {side: 44}, angle: 90},
        {id: 'p1', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 0},
        {id: 'p2', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 90}
      ]
    },
    {
      id: 'tangram-square',
      name: '七巧板拼正方形',
      slots: [
        {id: 's0', shape: 'rightTriangle', size: {w: TANGRAM_L, h: TANGRAM_L}, angle: 225, cx: 144, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['62.23x62.23'], allowedAngles: [225]},
        {id: 's1', shape: 'rightTriangle', size: {w: TANGRAM_L, h: TANGRAM_L}, angle: 315, cx: 100, cy: 124,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['62.23x62.23'], allowedAngles: [315]},
        {id: 's2', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 270, cx: 78, cy: 58,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['44x44'], allowedAngles: [270]},
        {id: 's3', shape: 'square', size: {side: TANGRAM_S}, angle: 45, cx: 100, cy: 58,
          acceptedShapes: ['square'], acceptedSizes: ['31.11'], allowedAngles: [45, 135, 225, 315]},
        {id: 's4', shape: 'parallelogram', size: {w: 44, h: 22, skew: 22}, angle: 90, cx: 67, cy: 91,
          acceptedShapes: ['parallelogram'], acceptedSizes: ['44x22x22'], allowedAngles: [90, 270]},
        {id: 's5', shape: 'rightTriangle', size: {w: TANGRAM_S, h: TANGRAM_S}, angle: 135, cx: 122, cy: 36,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['31.11x31.11'], allowedAngles: [135]},
        {id: 's6', shape: 'rightTriangle', size: {w: TANGRAM_S, h: TANGRAM_S}, angle: 45, cx: 78, cy: 80,
          acceptedShapes: ['rightTriangle'], acceptedSizes: ['31.11x31.11'], allowedAngles: [45]}
      ],
      pieces: [
        {id: 'p0', shape: 'rightTriangle', size: {w: TANGRAM_L, h: TANGRAM_L}, angle: 135},
        {id: 'p1', shape: 'rightTriangle', size: {w: TANGRAM_L, h: TANGRAM_L}, angle: 45},
        {id: 'p2', shape: 'rightTriangle', size: {w: 44, h: 44}, angle: 0},
        {id: 'p3', shape: 'square', size: {side: TANGRAM_S}, angle: 315},
        {id: 'p4', shape: 'parallelogram', size: {w: 44, h: 22, skew: 22}, angle: 0},
        {id: 'p5', shape: 'rightTriangle', size: {w: TANGRAM_S, h: TANGRAM_S}, angle: 45},
        {id: 'p6', shape: 'rightTriangle', size: {w: TANGRAM_S, h: TANGRAM_S}, angle: 225}
      ]
    }
  ];

  const PUZZLE_STARTERS = ['two-triangles-square', 'two-rectangles-square', 'two-squares-rectangle', 'four-squares-square'];

  function sizeKey(size) {
    if (size.side !== undefined) return String(size.side);
    if (size.skew !== undefined) return size.w + 'x' + size.h + 'x' + size.skew;
    return size.w + 'x' + size.h;
  }

  function canFitAtAngle(piece, slot, angle) {
    return slot.acceptedShapes.includes(piece.shape) &&
      slot.acceptedSizes.includes(sizeKey(piece.size)) &&
      slot.allowedAngles.includes(((angle % 360) + 360) % 360);
  }

  // 关卡可解性校验：每块从初始角度按 90° 步进能到达的角度集合，与空槽做完美匹配。
  function solvePuzzleLevel(level) {
    const reachable = piece => {
      const start = ((piece.angle % 360) + 360) % 360;
      return [start, (start + 90) % 360, (start + 180) % 360, (start + 270) % 360];
    };
    const slots = level.slots.map(slot => ({
      ...slot,
      points: orientedPoints(slot.shape, slot.size, slot.angle, slot.cx, slot.cy),
      path: polygonPath(orientedPoints(slot.shape, slot.size, slot.angle, slot.cx, slot.cy))
    }));
    const options = level.pieces.map(piece => {
      const angles = reachable(piece);
      return slots.map((slot, index) => (
        slot.acceptedShapes.includes(piece.shape) &&
        slot.acceptedSizes.includes(sizeKey(piece.size)) &&
        angles.some(angle => slot.allowedAngles.includes(angle))
      ) ? index : -1).filter(index => index >= 0);
    });
    const used = new Set();
    function augment(index) {
      for (const slotIndex of options[index]) {
        if (used.has(slotIndex)) continue;
        used.add(slotIndex);
        if (used.size === level.pieces.length || augment(index + 1)) return true;
        used.delete(slotIndex);
      }
      return false;
    }
    return options.every(list => list.length > 0) && augment(0) && used.size === level.pieces.length;
  }

  function piecePredicate(piece, slot) {
    return canFitAtAngle(piece, slot, piece.angle);
  }

  // 每轮打乱拼片顺序，并在不改变 90° 可解性的前提下随机初始朝向。
  function makePuzzleRound(level, random = Math.random) {
    const pieces = level.pieces.map(piece => {
      const turn = Math.floor(random() * 4);
      return {...piece, angle: (((piece.angle + turn * 90) % 360) + 360) % 360};
    });
    return {...level, pieces: shuffle(pieces, random)};
  }

  // 随机排列关卡，但首关从入门关卡中抽，避免一上来就遇到七巧板。
  function makePuzzleDeck(random = Math.random) {
    const starters = PUZZLE_LEVELS.filter(level => PUZZLE_STARTERS.includes(level.id));
    const rest = PUZZLE_LEVELS.filter(level => !PUZZLE_STARTERS.includes(level.id));
    const first = starters[Math.floor(random() * starters.length)];
    const remaining = starters.filter(level => level !== first).concat(rest);
    return [first, ...shuffle(remaining, random)];
  }

  // 演示用：按空槽顺序挑能拼进去的拼片，不依赖拼片数组顺序或固定角度。
  function puzzleDemoPairs(level, limit = 2) {
    const used = new Set();
    const pairs = [];
    for (const slot of level.slots) {
      if (pairs.length >= limit) break;
      const piece = level.pieces.find(item => !used.has(item.id) &&
        slot.acceptedShapes.includes(item.shape) &&
        slot.acceptedSizes.includes(sizeKey(item.size)) &&
        [0, 90, 180, 270].some(turn => canFitAtAngle(item, slot, item.angle + turn)));
      if (!piece) continue;
      const angle = [0, 90, 180, 270]
        .map(turn => (((piece.angle + turn) % 360) + 360) % 360)
        .find(value => canFitAtAngle(piece, slot, value));
      if (angle === undefined) continue;
      used.add(piece.id);
      pairs.push({pieceId: piece.id, slotId: slot.id, angle});
    }
    return pairs;
  }

  return {
    SHAPE_LABELS, TRACE_SLOTS, LESSON_CANDIDATES, SORT_SHAPES, REAL_OBJECTS, TRACE_SOLID_IDS,
    FEATURE_ICONS, PUZZLE_LEVELS, PUZZLE_STARTERS,
    shuffle, randomInt, uniqueCandidates, makeFeatureChallenges, makeFeatureDeck,
    makeSortRound, findRealObject, makeTraceRound,
    rotatePoint, canonicalPoints, orientedPoints, polygonPath, sizeKey,
    canFitAtAngle, solvePuzzleLevel, piecePredicate,
    makePuzzleRound, makePuzzleDeck, puzzleDemoPairs
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ShapeLessons;
