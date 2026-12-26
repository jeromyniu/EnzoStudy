cells.shapeIntro = {
  styles: ['shared/lecture.css', 'shared/drag-move.css', 'shared/solid-view.css', 'cells/shapeIntro/style.css'],
  template: cellTemplates.shapeIntro,
  mount(root) {
    const doc = root.ownerDocument;
    const stage = root.getElementById('shape-stage');
    const work = root.getElementById('shape-work');
    const result = root.getElementById('shape-result');
    const arrow = root.getElementById('shape-arrow');
    const extra = root.getElementById('shape-extra');
    const feedback = root.getElementById('shape-feedback');
    const stepButtons = [...root.querySelectorAll('.shape-step')];
    const actionButtons = [...root.querySelectorAll('[data-shape-action]')];

    const el = (tag, className, attrs) => shapeNode(doc, tag, className, attrs);
    const svgEl = (viewBox, className) => shapeSvg(doc, viewBox, className);
    const pathEl = (d, className) => shapePath(doc, d, className);
    const svgNode = (tag, className, attrs) => shapeSvgNode(doc, tag, className, attrs);
    const clear = node => { while (node.firstChild) node.removeChild(node.firstChild); };
    const solidsView = {};
    function resetSolidsView() {
      for (const key of Object.keys(solidsView)) delete solidsView[key];
    }

    let lesson = 1;
    let phase = 'interact';
    let demoController = null;
    let actionController = null;
    let traceController = null;
    const rotations = new Map();
    let demoProgress = new Set();
    let childProgress = new Set();
    let selection = null;
    let selectedSource = null;
    let slots = new Map();
    let task = null;
    const timers = new Set();
    let lastSortIds = [];
    let featureIndex = 0;
    let puzzleIndex = 0;
    let puzzleDeck = null;

    function defer(fn, ms) {
      const id = setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
      return id;
    }

    function clearTimers() {
      for (const id of timers) clearTimeout(id);
      timers.clear();
    }

    function shake(node) {
      if (!node) return;
      node.removeAttribute('data-answer-shake');
      void node.offsetWidth;
      node.setAttribute('data-answer-shake', '');
      defer(() => node.removeAttribute('data-answer-shake'), 220);
    }

    function setFeedback(text, wrongNode) {
      feedback.textContent = text ?? '';
      if (wrongNode) shake(wrongNode);
    }

    function setLocked(locked) {
      stage.classList.toggle('is-demo-locked', locked);
      stage.setAttribute('aria-busy', locked ? 'true' : 'false');
    }

    function abortAnimations() {
      demoController?.abort();
      cancelFeelAction();
      cancelTrace();
      for (const turn of rotations.values()) turn.controller.abort();
      rotations.clear();
      demoController = null;
      actionController = null;
      clearTimers();
      drag?.cancel();
    }

    function clearSelection() {
      selection = null;
      selectedSource = null;
      root.querySelectorAll('.is-selected').forEach(node => node.classList.remove('is-selected'));
    }

    function cancelFeelAction() {
      actionController?.abort();
      if (lesson === 2) {
        for (const view of Object.values(solidsView)) view.highlightFace(null);
      }
    }

    function newController() {
      cancelFeelAction();
      const controller = new AbortController();
      actionController = controller;
      return controller;
    }

    function syncSteps() {
      for (const button of stepButtons) {
        const active = Number(button.dataset.lesson) === lesson;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      arrow.textContent = lesson === 3 ? '→' : '';
      arrow.hidden = lesson !== 3;
    }

    // ---------------- 第 1 课 · 分一分 ----------------
    const BASKET_NAMES = {box: '长方体', cube: '正方体', cylinder: '圆柱', sphere: '球'};

    function renderLesson1() {
      resetSolidsView();
      const cards = ShapeLessons.makeSortRound({previousIds: lastSortIds});
      lastSortIds = cards.map(card => card.id);
      const baskets = ShapeLessons.shuffle(ShapeLessons.SORT_SHAPES);
      const cardMap = new Map(cards.map(card => [card.id, {...card}]));
      const basketMap = new Map(baskets.map(shape => [shape, {id: shape, shape}]));
      task = {
        id: 'sort',
        sources: cards,
        targets: baskets,
        canInteract(source, target) {
          const card = cardMap.get(source.dataset.card);
          const basket = target.dataset.basket;
          return phase === 'interact' && Boolean(card) && basketMap.has(basket) &&
            !childProgress.has(card.id) && !demoProgress.has(card.id);
        },
        predicate(sourceId, targetId) {
          return cardMap.get(sourceId)?.shape === targetId;
        }
      };
      demoProgress = new Set();
      childProgress = new Set();
      selection = null;
      selectedSource = null;

      clear(work);
      clear(result);
      clear(extra);
      const cardGrid = el('div', 'sort-cards');
      for (const card of cards) {
        const button = el('button', 'sort-card', {
          type: 'button', 'data-drag': '', 'data-card': card.id,
          'aria-label': card.name + '（' + BASKET_NAMES[card.shape] + '）'
        });
        button.append(el('span', 'sort-card-icon', {text: card.icon, 'aria-hidden': 'true'}));
        const mini = mountSolidView(button, SolidGeometry.makeSolid(card.shape, {originX: 100, originY: 112, scale: 0.82}), {
          interactive: false, labelPrefix: ''
        });
        mini.element.setAttribute('aria-hidden', 'true');
        mini.element.classList.add('solid-mini');
        cardGrid.append(button);
      }
      work.append(cardGrid);

      const basketRow = el('div', 'sort-baskets');
      for (const shape of baskets) {
        const basket = el('button', 'sort-basket', {
          type: 'button', 'data-drop': 'basket:' + shape, 'data-basket': shape,
          'aria-label': BASKET_NAMES[shape] + '分类筐'
        });
        const preview = mountSolidView(basket, SolidGeometry.makeSolid(shape, {originX: 100, originY: 112, scale: 0.72}), {
          interactive: false
        });
        preview.element.classList.add('solid-mini');
        preview.element.setAttribute('aria-hidden', 'true');
        basket.append(el('span', 'shape-name', {text: BASKET_NAMES[shape]}));
        basket.append(el('span', 'basket-count', {'aria-hidden': 'true'}));
        basketRow.append(basket);
      }
      result.append(basketRow);
      setFeedback('把相同的图形放进同一个筐');
    }

    function basketCount(basket) {
      return basket.querySelectorAll('.sort-card-placed').length;
    }

    function updateBasketCounts() {
      for (const basket of root.querySelectorAll('.sort-basket')) {
        const count = basketCount(basket);
        const dots = basket.querySelector('.basket-count');
        clear(dots);
        for (let i = 0; i < count; i++) dots.append(el('span', 'count-dot', {'aria-hidden': 'true'}));
      }
    }

    function placeCardInBasket(cardId, basketShape, isDemo) {
      const card = root.querySelector('[data-card="' + cardId + '"]');
      const basket = root.querySelector('[data-basket="' + basketShape + '"]');
      if (!card || !basket) return;
      const placed = el('span', 'sort-card-placed' + (isDemo ? ' is-demo' : ' is-placed'), {
        'data-card': cardId, 'aria-label': card.getAttribute('aria-label')
      });
      placed.append(el('span', 'sort-card-icon', {text: card.querySelector('.sort-card-icon').textContent, 'aria-hidden': 'true'}));
      basket.insertBefore(placed, basket.querySelector('.basket-count'));
      card.hidden = true;
      card.disabled = true;
      updateBasketCounts();
    }

    function clearDemoPlacements() {
      root.querySelectorAll('.sort-card-placed.is-demo').forEach(node => node.remove());
      for (const card of root.querySelectorAll('.sort-card')) {
        if (!childProgress.has(card.dataset.card)) {
          card.hidden = false;
          card.disabled = false;
        }
      }
      demoProgress = new Set();
      updateBasketCounts();
    }

    function checkSortComplete() {
      if (demoProgress.size + childProgress.size < task.sources.length) return;
      root.querySelectorAll('.sort-basket').forEach(basket => basket.classList.add('is-complete'));
      setFeedback('都分好啦');
    }

    async function demoLesson1(signal) {
      clearDemoPlacements();
      const cards = [...root.querySelectorAll('.sort-card:not([hidden])')];
      const demos = [
        cards.find(card => task.sources.find(c => c.id === card.dataset.card)?.shape === 'box'),
        cards.find(card => task.sources.find(c => c.id === card.dataset.card)?.shape === 'cylinder')
      ].filter(Boolean);
      for (const card of demos) {
        if (signal.aborted) return;
        const shape = task.sources.find(c => c.id === card.dataset.card).shape;
        const basket = root.querySelector('[data-basket="' + shape + '"]');
        await flyTeachingNumber(card, basket, signal);
        if (signal.aborted) return;
        demoProgress.add(card.dataset.card);
        placeCardInBasket(card.dataset.card, shape, true);
        basket.classList.add('is-highlighted');
        await pauseShape(220, signal);
        basket.classList.remove('is-highlighted');
      }
    }

    // ---------------- 第 2 课 · 摸一摸 ----------------
    const FEEL_BUTTONS = [
      {key: 'roll', icon: '↔', label: '滚一滚'},
      {key: 'push', icon: '⇒', label: '推一推'},
      {key: 'upright', icon: '▣', label: '立放'},
      {key: 'lying', icon: '▭', label: '横放'},
      {key: 'faces', icon: '▦', label: '比一比面'}
    ];

    function renderLesson2() {
      resetSolidsView();
      const candidates = ShapeLessons.shuffle(
        ShapeLessons.LESSON_CANDIDATES.map(id => SolidGeometry.makeSolid(id))
      );
      const challenges = ShapeLessons.makeFeatureDeck(candidates);
      task = {
        id: 'feel',
        candidates,
        challenges,
        canInteract() { return phase === 'interact'; },
        predicate(features, solidId) {
          const matches = ShapeLessons.uniqueCandidates(candidates, features);
          return matches.length === 1 && matches[0].id === solidId;
        }
      };
      featureIndex = 0;

      clear(work);
      clear(result);
      clear(extra);
      const row = el('div', 'feel-solids');
      for (const spec of candidates) {
        const item = el('button', 'feel-item', {
          type: 'button', 'data-solid': spec.id, 'aria-label': spec.name
        });
        const view = mountSolidView(item, spec, {interactive: false});
        solidsView[spec.id] = view;
        row.append(item);
      }
      work.append(row);

      const tools = el('div', 'feel-tools');
      for (const tool of FEEL_BUTTONS) {
        tools.append(el('button', 'btn ui-button shape-icon-btn', {
          type: 'button', 'data-feel': tool.key, 'aria-label': tool.label, text: tool.icon
        }));
      }
      extra.append(tools);
      renderFeatureChallenge();
    }

    function featureSignature(features) {
      return Object.entries(features).sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => k + '=' + v).join('|');
    }

    function renderFeatureChallenge() {
      root.querySelectorAll('.feel-item.is-matched, .feel-item .is-matched')
        .forEach(node => node.classList.remove('is-matched'));
      setFeedback('看图标，摸出对应的图形');
      const features = task.challenges[featureIndex];
      const key = featureSignature(features);
      clear(result);
      const chips = el('div', 'feature-chips', {
        'data-features': key, 'aria-label': '特征提示'
      });
      for (const [name, value] of Object.entries(features)) {
        const icon = ShapeLessons.FEATURE_ICONS[name + ':' + value] ?? '◆';
        chips.append(el('span', 'feature-chip', {
          text: icon, 'aria-hidden': 'true', title: name + ' ' + value
        }));
      }
      result.append(chips);
      result.append(el('span', 'visually-hidden', {text: JSON.stringify(features)}));
      return features;
    }

    async function feelAction(key, signal) {
      const box = solidsView.box;
      const cube = solidsView.cube;
      const cylinder = solidsView.cylinder;
      const sphere = solidsView.sphere;
      if (key === 'push') {
        cylinder.setPose('upright');
        box.highlightFace('box:front');
        await Promise.all([box, cube].map(view => slideSolid(view, {dx: 36, signal})));
        if (!signal.aborted) box.highlightFace(null);
      } else if (key === 'roll') {
        cylinder.setPose('upright');
        await rollSolid(cylinder, {pose: 'lying', signal});
        if (signal.aborted) return;
        cylinder.setPose('lying');
        await rollSolid(cylinder, {direction: 'straight', signal});
        if (signal.aborted) return;
        await rollSolid(sphere, {direction: 'turn', signal});
      } else if (key === 'upright') {
        cylinder.setPose('upright');
        cylinder.highlightFace('cylinder:top');
        await pauseShape(300, signal);
        if (!signal.aborted) cylinder.highlightFace(null);
      } else if (key === 'lying') {
        await rollSolid(cylinder, {pose: 'lying', signal});
      } else if (key === 'faces') {
        await Promise.all([cube, box].map(view => compareFaces(view, signal)));
      }
    }

    async function compareFaces(view, signal) {
      const outlines = [];
      try {
        for (const face of view.spec.faces) {
          if (signal.aborted) return;
          view.highlightFace(face.faceKey);
          const outline = pathEl(face.path, 'face-comparison');
          view.body.append(outline);
          outlines.push(outline);
          const front = SolidGeometry.planeOutline(face.planeShape, face.realSize, {cx: 100, cy: 80});
          await rectifyOutline(outline, face.path, front, signal);
        }
        await pauseShape(1100, signal);
      } finally {
        outlines.forEach(node => node.remove());
        if (!signal.aborted) view.highlightFace(null);
      }
    }

    async function demoLesson2(signal) {
      for (const key of ['push', 'faces', 'roll', 'upright']) {
        if (signal.aborted) return;
        await feelAction(key, signal);
      }
    }

    // ---------------- 第 3 课 · 描一描 ----------------
    const TRACE_DEMO_SOLIDS = ['box', 'cube', 'prism', 'cylinder', 'sphere'];
    const TRACE_SLOT_SCALE = 0.85;
    const TRACE_DEFAULT_SIZES = {
      rectangle: {w: 68, h: 44}, square: {side: 52}, triangle: {side: 52}, circle: {r: 27}
    };

    function renderLesson3() {
      resetSolidsView();
      const round = ShapeLessons.makeTraceRound();
      task = {
        id: 'trace',
        canInteract(source, target) { return phase === 'interact' && Boolean(target.closest?.('[data-solid]')); },
        predicate(shape, solidId) {
          const spec = solidsView[solidId]?.spec;
          return Boolean(spec?.faces.some(f => f.kind === 'flat' && f.planeShape === shape));
        }
      };
      demoProgress = new Set();
      childProgress = new Set();
      selection = null;
      slots = new Map(ShapeLessons.TRACE_SLOTS.map(shape => [shape, {shape, preview: null, matched: false}]));

      clear(work);
      clear(result);
      clear(extra);
      const solidsRow = el('div', 'trace-solids');
      for (const id of round.order) {
        const item = el('div', 'trace-item', {'data-solid': id});
        const view = mountSolidView(item, SolidGeometry.makeSolid(id, {}, round.params[id]), {
          interactive: true,
          onFaceActivate: faceKey => onSolidActivate(id, faceKey)
        });
        solidsView[id] = view;
        solidsRow.append(item);
      }
      work.append(solidsRow);

      const slotRow = el('div', 'trace-slots');
      for (const shape of ShapeLessons.TRACE_SLOTS) {
        const button = el('button', 'trace-slot', {
          type: 'button', 'data-slot': shape, 'aria-label': ShapeLessons.SHAPE_LABELS[shape] + '槽'
        });
        const svg = svgEl('0 0 120 100', 'trace-slot-svg');
        const placeholder = SolidGeometry.planeOutline(shape, TRACE_DEFAULT_SIZES[shape], {cx: 60, cy: 50, scale: TRACE_SLOT_SCALE});
        svg.append(pathEl(placeholder, 'slot-placeholder'));
        svg.append(pathEl('', 'slot-preview'));
        button.append(svg);
        button.append(el('span', 'shape-name', {text: ShapeLessons.SHAPE_LABELS[shape]}));
        slotRow.append(button);
      }
      result.append(slotRow);
      setFeedback('点一个平平的面，描出它的形状');
    }

    function clearSlotPreviews() {
      for (const slot of slots.values()) {
        slot.preview = null;
        slot.matched = false;
      }
      root.querySelectorAll('.trace-slot').forEach(slotNode => {
        slotNode.classList.remove('is-matched', 'is-selected', 'is-demo');
        slotNode.removeAttribute('data-drag');
        slotNode.querySelector('.slot-preview').setAttribute('d', '');
      });
      clearSelection();
    }

    function setSlotPreview(shape, realSize, isDemo) {
      const slot = slots.get(shape);
      if (!slot) return;
      if (slot.matched && !isDemo) {
        root.querySelectorAll('.trace-slot[data-slot="' + shape + '"]').forEach(node => shake(node));
        setFeedback('这个形状已经配好啦');
        return;
      }
      slot.preview = realSize;
      const node = root.querySelector('.trace-slot[data-slot="' + shape + '"]');
      if (!node) return;
      const d = SolidGeometry.planeOutline(shape, realSize, {cx: 60, cy: 50, scale: TRACE_SLOT_SCALE});
      node.querySelector('.slot-preview').setAttribute('d', d);
      if (isDemo) node.classList.add('is-demo');
      else node.setAttribute('data-drag', '');
    }

    function centerPoints(start, end, samples = 16) {
      const x1 = start.left + start.width / 2;
      const y1 = start.top + start.height / 2;
      const x2 = end.left + end.width / 2;
      const y2 = end.top + end.height / 2;
      const lift = Math.min(Math.abs(x2 - x1), 60) * 0.35 + 28;
      return Array.from({length: samples}, (_, i) => {
        const t = i / (samples - 1);
        return {
          x: x1 + (x2 - x1) * t,
          y: y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * lift
        };
      });
    }

    function cancelTrace() {
      if (!traceController) return;
      traceController.abort();
      traceController = null;
      root.querySelectorAll('.solid-trace, .solid-rectify, .solid-outline-ghost').forEach(node => node.remove());
      for (const view of Object.values(solidsView)) view.highlightFace(null);
    }

    async function traceFace(solidId, faceKey, signal, isDemo = false) {
      const round = task;
      const view = solidsView[solidId];
      const face = view?.spec.faces.find(item => item.faceKey === faceKey);
      if (!face || face.kind !== 'flat' || !face.planeShape) {
        shake(view?.element);
        setFeedback('曲面不能拓印');
        return false;
      }
      view.highlightFace(faceKey);
      const trace = pathEl(face.path, 'solid-trace');
      view.body.append(trace);
      await drawTeachingWire(trace, signal, 650);
      if (signal.aborted) return false;
      trace.remove();
      view.body.append(pathEl(face.path, 'solid-outline-ghost'));
      const rectify = pathEl(face.path, 'solid-rectify');
      view.body.append(rectify);
      const toPath = SolidGeometry.planeOutline(face.planeShape, face.realSize, {
        cx: face.center[0], cy: face.center[1], scale: 1
      });
      await rectifyOutline(rectify, face.path, toPath, signal, 900);
      if (signal.aborted) return false;
      const slotNode = root.querySelector('.trace-slot[data-slot="' + face.planeShape + '"]');
      const target = slotNode?.querySelector('.trace-slot-svg');
      if (target) {
        await flyShapeAlong(centerPoints(rectify.getBoundingClientRect(), target.getBoundingClientRect()),
          rectify, target, stage, signal, 1400, TRACE_SLOT_SCALE);
      }
      if (signal.aborted) return false;
      if (task !== round) return false;
      rectify.remove();
      view.highlightFace(null);
      setSlotPreview(face.planeShape, face.realSize, isDemo);
      if (!isDemo) setFeedback('描出了' + ShapeLessons.SHAPE_LABELS[face.planeShape]);
      return true;
    }

    async function demoLesson3(signal) {
      clearSlotPreviews();
      root.querySelectorAll('.solid-outline-ghost').forEach(node => node.remove());
      for (const solidId of TRACE_DEMO_SOLIDS) {
        if (signal.aborted) return;
        if (solidId === 'sphere') {
          solidsView.sphere.element.setAttribute('data-answer-shake', '');
          setFeedback('球没有平平的面，描不出图形');
          await pauseShape(650, signal);
          solidsView.sphere.element.removeAttribute('data-answer-shake');
          continue;
        }
        const face = SolidGeometry.printableFaces(solidsView[solidId].spec)[0];
        if (face) await traceFace(solidId, face.faceKey, signal, true);
      }
    }

    function onSolidActivate(solidId, faceKey) {
      if (phase !== 'interact') return;
      if (selection !== null) {
        // 已选中结果图 → 整个立体都是配对目标，即使点在曲面也不进入拓印分支。
        commitPlacement(selection, solidId);
        return;
      }
      cancelTrace();
      traceController = new AbortController();
      traceFace(solidId, faceKey, traceController.signal);
    }

    function checkTraceComplete() {
      if ([...slots.values()].every(slot => slot.matched)) {
        setFeedback('四种平面图形都配好啦');
      }
    }

    // ---------------- 第 4 课 · 拼一拼 ----------------
    function currentPuzzle() {
      if (!puzzleDeck) puzzleDeck = ShapeLessons.makePuzzleDeck();
      return puzzleDeck[puzzleIndex % puzzleDeck.length];
    }

    function renderLesson4() {
      resetSolidsView();
      const level = ShapeLessons.makePuzzleRound(currentPuzzle());
      const slotMap = new Map(level.slots.map(slot => [slot.id, {
        ...slot,
        points: ShapeLessons.orientedPoints(slot.shape, slot.size, slot.angle, slot.cx, slot.cy),
        path: ShapeLessons.polygonPath(ShapeLessons.orientedPoints(slot.shape, slot.size, slot.angle, slot.cx, slot.cy)),
        occupied: null
      }]));
      const pieceMap = new Map(level.pieces.map(piece => [piece.id, {...piece, placed: null}]));
      task = {
        id: 'puzzle-' + level.id,
        level,
        slotMap,
        pieceMap,
        canInteract(pieceId, slotId) {
          const piece = pieceMap.get(pieceId);
          const slot = slotMap.get(slotId);
          return phase === 'interact' && Boolean(piece && slot) && !piece.placed && !rotations.has(pieceId) && !slot.occupied;
        },
        predicate(pieceId, slotId) {
          return ShapeLessons.piecePredicate(pieceMap.get(pieceId), slotMap.get(slotId));
        }
      };
      selection = null;
      selectedSource = null;

      clear(work);
      clear(result);
      clear(extra);
      const tray = el('div', 'puzzle-tray' + (level.pieces.length > 4 ? ' is-dense' : ''));
      for (const piece of level.pieces) {
        const unit = el('div', 'puzzle-unit', {'data-unit': piece.id});
        const button = el('button', 'puzzle-piece', {
          type: 'button', 'data-drag': '', 'data-piece': piece.id,
          'aria-label': '拼片 ' + (Number(piece.id.slice(1)) + 1)
        });
        const svg = svgEl('-60 -60 120 120', 'piece-svg');
        const rotor = svgNode('g', 'piece-rotor', {'data-angle': piece.angle});
        rotor.style.transform = 'rotate(' + piece.angle + 'deg)';
        rotor.append(pathEl(ShapeLessons.polygonPath(ShapeLessons.canonicalPoints(piece.shape, piece.size)), 'piece-shape'));
        svg.append(rotor);
        button.append(svg);
        const rotateBtn = el('button', 'btn ui-button shape-icon-btn piece-rotate', {
          type: 'button', 'data-rotate': piece.id, 'aria-label': '旋转 90 度', text: '↻'
        });
        unit.append(button, rotateBtn);
        tray.append(unit);
      }
      work.append(tray);

      const board = svgEl('0 0 200 160', 'puzzle-board' + (level.pieces.length > 4 ? ' is-dense' : ''));
      board.setAttribute('role', 'group');
      board.setAttribute('aria-label', level.name);
      board.setAttribute('data-puzzle', level.id);
      const placedLayer = svgNode('g', 'puzzle-placed');
      for (const [index, slot] of [...slotMap.values()].entries()) {
        const group = svgNode('g', 'puzzle-slot', {
          'data-drop': 'slot:' + slot.id, 'data-slot': slot.id,
          role: 'button', tabindex: '0', 'aria-label': '轮廓槽 ' + (index + 1)
        });
        group.append(pathEl(slot.path, 'slot-shape'));
        board.append(group);
      }
      board.append(placedLayer);
      result.append(board);
      setFeedback('把拼片拖进轮廓，按 ↻ 转向');
    }

    function drawPlacedPiece(piece, slot) {
      const layer = root.querySelector('.puzzle-placed');
      if (!layer) return null;
      const d = ShapeLessons.polygonPath(ShapeLessons.orientedPoints(piece.shape, piece.size, piece.angle, slot.cx, slot.cy));
      const node = pathEl(d, 'placed-shape');
      node.setAttribute('data-placed', piece.id);
      layer.append(node);
      return node;
    }

    function clearDemoPieces() {
      result.querySelector('.puzzle-board')?.classList.remove('is-replaying');
      root.querySelectorAll('.placed-shape[data-demo]').forEach(node => node.remove());
      root.querySelectorAll('.puzzle-piece.is-demo').forEach(button => button.classList.remove('is-demo'));
    }

    async function demoLesson4(signal) {
      clearDemoPieces();
      const board = result.querySelector('.puzzle-board');
      const available = {
        pieces: [...task.pieceMap.values()].filter(piece => !piece.placed),
        slots: [...task.slotMap.values()].filter(slot => !slot.occupied)
      };
      // 已拼完时仍可重看。暂时隐藏答案，不更改实际占用状态。
      const replayAll = !available.slots.length;
      board.classList.toggle('is-replaying', replayAll);
      const pairs = ShapeLessons.puzzleDemoPairs(replayAll ? task.level : available, 2);
      const moves = [];
      for (const pair of pairs) {
        if (signal.aborted) return;
        const piece = task.pieceMap.get(pair.pieceId);
        const slot = task.slotMap.get(pair.slotId);
        const button = work.querySelector('[data-piece="' + piece.id + '"]');
        const source = button.querySelector('.piece-svg');
        const target = new DOMPoint(slot.cx, slot.cy).matrixTransform(board.getScreenCTM());
        const points = centerPoints(source.getBoundingClientRect(),
          {left: target.x, top: target.y, width: 0, height: 0});
        const placed = drawPlacedPiece({...piece, angle: pair.angle}, slot);
        placed.setAttribute('data-demo', '');
        placed.setAttribute('data-flight', '');
        button.classList.add('is-demo');
        const fly = reverse => flyPuzzlePiece(source, board, stage, points, pair.angle, signal, reverse);
        moves.push({button, placed, fly});
        await fly(false);
        if (signal.aborted) return;
        placed.removeAttribute('data-flight');
      }
      await pauseShape(450, signal);
      for (const {button, placed, fly} of moves.reverse()) {
        if (signal.aborted) return;
        placed.remove();
        await fly(true);
        if (signal.aborted) return;
        button.classList.remove('is-demo');
      }
    }

    function pointInPolygon(point, polygon) {
      let inside = false;
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, yi] = polygon[i];
        const [xj, yj] = polygon[j];
        const intersect = (yi > point.y) !== (yj > point.y) &&
          point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi;
        if (intersect) inside = !inside;
      }
      return inside;
    }

    function distanceToSegment(point, a, b) {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = dx * dx + dy * dy;
      const t = len ? Math.max(0, Math.min(1, ((point.x - a[0]) * dx + (point.y - a[1]) * dy) / len)) : 0;
      return Math.hypot(point.x - (a[0] + dx * t), point.y - (a[1] + dy * t));
    }

    function nearPolygon(point, polygon, tolerance) {
      return polygon.some((vertex, i) => distanceToSegment(point, vertex, polygon[(i + 1) % polygon.length]) <= tolerance);
    }

    function slotHitTest(target, x, y) {
      if (lesson !== 4 || !task?.slotMap) {
        const rect = target.getBoundingClientRect();
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      }
      const slot = task.slotMap.get(target.getAttribute('data-slot'));
      const board = root.querySelector('.puzzle-board');
      if (!slot || !board) return false;
      const ctm = board.getScreenCTM();
      if (!ctm) return false;
      const point = board.createSVGPoint();
      point.x = x;
      point.y = y;
      const local = point.matrixTransform(ctm.inverse());
      if (pointInPolygon(local, slot.points)) return true;
      // 只有本次拖动中已高亮的槽可以在公共边附近继续命中。
      if (!target.hasAttribute('data-drag-over')) return false;
      const tolerance = task.level.pieces.length > 4 ? 3 : 6;
      return nearPolygon(local, slot.points, tolerance) &&
        [...task.slotMap.values()].some(other => other !== slot && pointInPolygon(local, other.points));
    }

    // ---------------- 统一放置判定与反馈 ----------------
    function commitPlacement(sourceId, targetId) {
      if (phase !== 'interact') return false;
      let correct = false;
      let targetNode = null;
      let message = '';
      if (lesson === 1) {
        const card = task.sources.find(item => item.id === sourceId);
        const basket = root.querySelector('[data-basket="' + targetId + '"]');
        targetNode = basket;
        correct = task.predicate(sourceId, targetId);
        if (correct) {
          childProgress.add(sourceId);
          placeCardInBasket(sourceId, targetId, false);
          message = '放对啦';
          checkSortComplete();
        } else {
          message = '再看看它是什么形状';
        }
      } else if (lesson === 2) {
        const solidNode = root.querySelector('[data-solid="' + targetId + '"]');
        targetNode = solidNode;
        correct = task.predicate(sourceId, targetId);
        if (correct) {
          solidsView[targetId]?.highlightFace(null);
          targetNode?.classList.add('is-matched');
          for (const face of solidsView[targetId]?.spec.faces ?? []) {
            solidsView[targetId].getFaceElement(face.faceKey)?.classList.add('is-matched');
          }
          message = '摸对啦';
        } else {
          solidsView[targetId]?.highlightFace(targetId + ':body');
          message = '再摸摸看';
        }
      } else if (lesson === 3) {
        const solid = solidsView[targetId];
        targetNode = solid?.element;
        correct = task.predicate(sourceId, targetId);
        if (correct) {
          const slot = slots.get(sourceId);
          if (slot) slot.matched = true;
          const node = root.querySelector('.trace-slot[data-slot="' + sourceId + '"]');
          node?.classList.add('is-matched');
          node?.removeAttribute('data-drag');
          solid.highlightMatchingFaces(sourceId);
          selection = null;
          clearSelection();
          message = '配对啦';
          checkTraceComplete();
        } else {
          message = '这个立体描不出这个图形';
        }
      } else if (lesson === 4) {
        if (!task.canInteract(sourceId, targetId)) return false;
        const piece = task.pieceMap.get(sourceId);
        const slot = task.slotMap.get(targetId);
        targetNode = root.querySelector('[data-slot="' + targetId + '"]');
        correct = task.predicate(sourceId, targetId);
        if (correct) {
          piece.placed = targetId;
          slot.occupied = sourceId;
          drawPlacedPiece(piece, slot);
          const unit = root.querySelector('[data-unit="' + sourceId + '"]');
          unit?.classList.add('is-placed');
          unit?.querySelector('.puzzle-piece')?.setAttribute('disabled', '');
          unit?.querySelector('.piece-rotate')?.setAttribute('disabled', '');
          targetNode?.classList.add('is-locked');
          clearSelection();
          message = [...task.slotMap.values()].every(item => item.occupied) ? '拼好啦' : '拼上一块啦';
        } else {
          message = '再转一转，换一个位置试试';
        }
      }
      setFeedback(message, correct ? null : targetNode);
      return correct;
    }

    // ---------------- 共享拖放挂载 ----------------
    const drag = mountDragMove(root, {
      touchLift: 0,
      cancelOnResize: true,
      canDrag(source) {
        if (phase !== 'interact') return false;
        if (![1, 3, 4].includes(lesson)) return false;
        if (source.disabled || source.closest('[data-locked]')) return false;
        if (lesson === 1) return !childProgress.has(source.dataset.card) && !demoProgress.has(source.dataset.card);
        if (lesson === 3) {
          const slot = slots.get(source.dataset.slot);
          return Boolean(slot?.preview && !slot.matched);
        }
        if (lesson === 4) return !rotations.has(source.dataset.piece) && !task.pieceMap.get(source.dataset.piece)?.placed;
        return false;
      },
      canDrop(source, target) {
        if (phase !== 'interact') return false;
        if (lesson === 1) return task.canInteract(source, target);
        if (lesson === 3) return task.canInteract(source, target) && Boolean(slots.get(source.dataset.slot)?.preview);
        if (lesson === 4) return task.canInteract(source.dataset.piece, target.dataset.slot);
        return false;
      },
      hitTest: slotHitTest,
      onTargetChange() {
        if (lesson === 3 && selection !== null) clearSelection();
      },
      onDrop(source, target) {
        if (lesson === 1) return commitPlacement(source.dataset.card, target.dataset.basket);
        if (lesson === 3) {
          const solidId = target.closest('[data-solid]')?.dataset.solid;
          return solidId ? commitPlacement(source.dataset.slot, solidId) : false;
        }
        if (lesson === 4) return commitPlacement(source.dataset.piece, target.dataset.slot);
        return true;
      }
    });

    // ---------------- 演示调度 ----------------
    async function runDemo() {
      abortAnimations();
      const controller = new AbortController();
      demoController = controller;
      const signal = controller.signal;
      phase = 'demo';
      setLocked(true);
      clearSelection();
      try {
        if (lesson === 1) await demoLesson1(signal);
        else if (lesson === 2) await demoLesson2(signal);
        else if (lesson === 3) await demoLesson3(signal);
        else if (lesson === 4) await demoLesson4(signal);
      } finally {
        if (!signal.aborted) finishDemo();
      }
    }

    function finishDemo() {
      demoController = null;
      phase = 'interact';
      setLocked(false);
      if (lesson === 2) {
        solidsView.cylinder.setPose('upright');
        for (const view of Object.values(solidsView)) view.highlightFace(null);
      }
      if (lesson === 3) {
        clearSlotPreviews();
        root.querySelectorAll('.solid-outline-ghost, .solid-trace, .solid-rectify').forEach(node => node.remove());
        for (const view of Object.values(solidsView)) view.highlightFace(null);
      }
      if (lesson === 4) clearDemoPieces();
      setFeedback('轮到你啦');
    }

    function switchLesson(next) {
      if (next === lesson && phase === 'interact') return;
      abortAnimations();
      phase = 'interact';
      setLocked(false);
      lesson = next;
      syncSteps();
      if (lesson === 1) renderLesson1();
      else if (lesson === 2) renderLesson2();
      else if (lesson === 3) renderLesson3();
      else renderLesson4();
    }

    function nextTask() {
      abortAnimations();
      phase = 'interact';
      setLocked(false);
      if (lesson === 1) renderLesson1();
      else if (lesson === 2) {
        featureIndex = (featureIndex + 1) % task.challenges.length;
        renderFeatureChallenge();
      } else if (lesson === 3) {
        renderLesson3();
      } else if (lesson === 4) { puzzleIndex++; renderLesson4(); }
    }

    function placeSelectedPiece(slot) {
      if (!selectedSource || !task.canInteract(selectedSource, slot.dataset.slot)) return;
      const id = selectedSource;
      clearSelection();
      commitPlacement(id, slot.dataset.slot);
    }

    // ---------------- 事件绑定（仅在 ShadowRoot 内） ----------------
    stepButtons.forEach(button => button.addEventListener('click', () => {
      switchLesson(Number(button.dataset.lesson));
    }));

    for (const button of actionButtons) {
      button.addEventListener('click', () => {
        const action = button.dataset.shapeAction;
        if (action === 'demo') runDemo();
        else if (action === 'replay') runDemo();
        else if (action === 'next') nextTask();
      });
    }

    root.addEventListener('click', event => {
      if (phase !== 'interact') return;
      if (event.target.closest('[data-shape-action], .shape-step, .piece-rotate')) return;
      if (lesson === 1) {
        const card = event.target.closest('[data-card]');
        const basket = event.target.closest('[data-basket]');
        if (card && !card.disabled && !card.hidden) {
          selectedSource = card.dataset.card;
          root.querySelectorAll('.sort-card').forEach(node => node.classList.toggle('is-selected', node === card));
          setFeedback('选一个筐');
        } else if (basket && selectedSource) {
          const id = selectedSource;
          selectedSource = null;
          root.querySelectorAll('.sort-card').forEach(node => node.classList.remove('is-selected'));
          commitPlacement(id, basket.dataset.basket);
        }
      } else if (lesson === 2) {
        const solid = event.target.closest('[data-solid]');
        if (solid && !root.querySelector('.feel-item.is-matched')) {
          commitPlacement(task.challenges[featureIndex], solid.dataset.solid);
        }
        const tool = event.target.closest('[data-feel]');
        if (tool) {
          const controller = newController();
          feelAction(tool.dataset.feel, controller.signal);
        }
      } else if (lesson === 3) {
        const slotNode = event.target.closest('[data-slot]');
        if (slotNode) {
          const shape = slotNode.dataset.slot;
          const slot = slots.get(shape);
          if (slot.matched) {
            for (const view of Object.values(solidsView)) view.highlightMatchingFaces(shape);
            defer(() => Object.values(solidsView).forEach(view => view.highlightFace(null)), 650);
            return;
          }
          if (!slot.preview) {
            setFeedback('先描出一个' + ShapeLessons.SHAPE_LABELS[shape]);
            return;
          }
          if (selection === shape) {
            clearSelection();
            setFeedback('点一个平平的面，描出它的形状');
          } else {
            clearSelection();
            selection = shape;
            slotNode.classList.add('is-selected');
            setFeedback('点选有这个面的立体');
          }
          return;
        }
        if (!event.target.closest('.trace-item')) clearSelection();
      } else if (lesson === 4) {
        const piece = event.target.closest('[data-piece]');
        const slot = event.target.closest('[data-slot]');
        if (piece && !piece.disabled) {
          clearSelection();
          selectedSource = piece.dataset.piece;
          piece.classList.add('is-selected');
          setFeedback('拖到轮廓里，或按 ↻ 转向');
        } else if (slot) {
          placeSelectedPiece(slot);
        }
      }
    });

    // 第 4 课独立旋转：拖动期间与主指针过滤单独验证。
    root.addEventListener('pointerdown', event => {
      if (lesson !== 4) return;
      const rotate = event.target.closest('[data-rotate]');
      if (rotate && (!event.isPrimary || root.querySelector('[data-drag-origin]'))) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);

    root.addEventListener('click', event => {
      if (lesson !== 4 || phase !== 'interact') return;
      const rotate = event.target.closest('[data-rotate]');
      if (!rotate) return;
      if (root.querySelector('[data-drag-origin]')) return;
      const pieceId = rotate.dataset.rotate;
      const piece = task.pieceMap.get(pieceId);
      if (!piece || piece.placed) return;
      const rotor = root.querySelector('[data-unit="' + pieceId + '"] .piece-rotor');
      if (!rotor) return;
      queueTurn(piece, rotor);
    });

    async function queueTurn(piece, rotor) {
      const pending = rotations.get(piece.id);
      if (pending) {
        pending.count++;
        return;
      }
      const turn = {controller: new AbortController(), count: 1};
      rotations.set(piece.id, turn);
      const {signal} = turn.controller;
      try {
        while (turn.count > 0) {
          await rotatePieceTo(rotor, 90, signal);
          if (signal.aborted) return;
          piece.angle = Number(rotor.dataset.angle);
          turn.count--;
        }
        setFeedback('转向完成');
      } finally {
        if (rotations.get(piece.id) === turn) rotations.delete(piece.id);
      }
    }

    root.addEventListener('keydown', event => {
      if (phase !== 'interact') return;
      if (lesson === 1) {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        const card = event.target.closest('[data-card]');
        const basket = event.target.closest('[data-basket]');
        if (card && !card.disabled && !card.hidden) {
          event.preventDefault();
          card.click();
        } else if (basket && selectedSource) {
          event.preventDefault();
          commitPlacement(selectedSource, basket.dataset.basket);
          selectedSource = null;
        }
      } else if (lesson === 4) {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const slot = event.target.closest('.puzzle-slot');
        if (slot && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          if (!event.repeat) placeSelectedPiece(slot);
          return;
        }
        const piece = event.target.closest('[data-piece]');
        if (!piece) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          piece.click();
        } else if (event.key === 'r' || event.key === 'R') {
          event.preventDefault();
          const rotate = root.querySelector('[data-rotate="' + piece.dataset.piece + '"]');
          rotate?.click();
        }
      }
    });

    root.host.addEventListener('study-cell-hide', () => {
      abortAnimations();
      if (phase === 'demo') finishDemo();
    });
    root.host.addEventListener('study-cell-open', () => {
      if (phase === 'interact') setLocked(false);
    });

    syncSteps();
    renderLesson1();

    return {
      onKeyDown(event) {
        if (phase !== 'interact') return;
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        const scope = event.target.closest(
          '.sort-cards, .sort-baskets, .feel-solids, .trace-solids, .trace-slots, .puzzle-tray'
        );
        if (!scope) return;
        const items = [...scope.querySelectorAll('button:not([disabled]):not([hidden])')];
        const index = items.indexOf(event.target);
        if (index < 0) return;
        event.preventDefault();
        const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
        items[(index + delta + items.length) % items.length].focus();
      }
    };
  }
};
