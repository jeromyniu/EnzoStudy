// 无 DOM 的等轴测投影与面数据纯函数，仿 ClockCore 范式，可在 Node 下直接单测。
// sx = originX + scale * (x - y) * (√3 / 2)
// sy = originY + scale * ((x + y) * 0.5 - z)
const SolidGeometry = (() => {
  const SQRT3 = Math.sqrt(3);
  const ISO_X = SQRT3 / 2;
  const DEFAULT_VIEW = Object.freeze({originX: 100, originY: 112, scale: 1});
  const DISPLAY_SCALE = 1.45;

  function viewOf(view = {}) {
    return {
      originX: view.originX ?? DEFAULT_VIEW.originX,
      originY: view.originY ?? DEFAULT_VIEW.originY,
      scale: view.scale ?? DEFAULT_VIEW.scale
    };
  }

  function project(point, view) {
    const {originX, originY, scale} = viewOf(view);
    const [x, y, z] = point;
    return [originX + scale * (x - y) * ISO_X, originY + scale * ((x + y) * 0.5 - z)];
  }

  function round(n) {
    return Math.round(n * 100) / 100;
  }

  function pathOf(points, close = true) {
    return points.map(([x, y], i) => `${i ? 'L' : 'M'} ${round(x)} ${round(y)}`).join(' ') + (close ? ' Z' : '');
  }

  function centerOf(points) {
    const sum = points.reduce((acc, [x, y]) => [acc[0] + x, acc[1] + y], [0, 0]);
    return [round(sum[0] / points.length), round(sum[1] / points.length)];
  }

  function ellipsePath(cx, cy, rx, ry) {
    return `M ${round(cx - rx)} ${round(cy)} A ${round(rx)} ${round(ry)} 0 1 0 ${round(cx + rx)} ${round(cy)} A ${round(rx)} ${round(ry)} 0 1 0 ${round(cx - rx)} ${round(cy)} Z`;
  }

  function face(solidId, id, kind, planeShape, realSize, points, label, path) {
    return {
      solidId,
      id,
      faceKey: solidId + ':' + id,
      kind,
      planeShape,
      realSize,
      path: path ?? pathOf(points),
      points: points.map(([x, y]) => [round(x), round(y)]),
      center: centerOf(points),
      label
    };
  }

  function boxFaces({w, d, h}, view = {}) {
    const A = project([-w / 2, -d / 2, h], view);
    const B = project([w / 2, -d / 2, h], view);
    const C = project([w / 2, d / 2, h], view);
    const D = project([-w / 2, d / 2, h], view);
    const Bb = project([w / 2, -d / 2, 0], view);
    const Cb = project([w / 2, d / 2, 0], view);
    const Db = project([-w / 2, d / 2, 0], view);
    return [
      face('box', 'top', 'flat', w === d ? 'square' : 'rectangle', {w, h: d}, [A, B, C, D], '长方体的上面'),
      face('box', 'front', 'flat', w === h ? 'square' : 'rectangle', {w, h}, [D, C, Cb, Db], '长方体的前面'),
      face('box', 'right', 'flat', d === h ? 'square' : 'rectangle', {w: d, h}, [B, C, Cb, Bb], '长方体的右面')
    ];
  }

  function cubeFaces({side}, view = {}) {
    return boxFaces({w: side, d: side, h: side}, view).map(item => ({
      ...item,
      solidId: 'cube',
      faceKey: 'cube:' + item.id,
      realSize: {side},
      label: '正方体的' + item.id.replace('top', '上').replace('front', '前').replace('right', '右') + '面'
    }));
  }

  function cylinderEllipse({r, h}, view = {}) {
    const {scale} = viewOf(view);
    const rx = r * ISO_X * Math.SQRT2 * scale;
    const ry = rx / SQRT3; // 标准等轴测的精确短半轴
    const [cx, cy] = project([0, 0, h], view);
    return {cx, cy, rx, ry, bottomCy: cy + h * scale};
  }

  function cylinderFaces({r, h}, view = {}) {
    const {cx, cy, rx, ry, bottomCy} = cylinderEllipse({r, h}, view);
    const topPath = ellipsePath(cx, cy, rx, ry);
    const sidePath = `M ${round(cx - rx)} ${round(cy)} L ${round(cx - rx)} ${round(bottomCy)} ` +
      `A ${round(rx)} ${round(ry)} 0 0 0 ${round(cx + rx)} ${round(bottomCy)} ` +
      `L ${round(cx + rx)} ${round(cy)} A ${round(rx)} ${round(ry)} 0 0 1 ${round(cx - rx)} ${round(cy)} Z`;
    return [
      {
        solidId: 'cylinder', id: 'top', faceKey: 'cylinder:top', kind: 'flat',
        planeShape: 'circle', realSize: {r}, path: topPath,
        ellipse: {cx, cy, rx, ry}, center: [round(cx), round(cy)], label: '圆柱的上面'
      },
      {
        solidId: 'cylinder', id: 'side', faceKey: 'cylinder:side', kind: 'curved',
        planeShape: null, realSize: {r, h}, path: sidePath,
        center: [round(cx), round((cy + bottomCy) / 2)], label: '圆柱的曲面'
      }
    ];
  }

  function prismFaces({side, h}, view = {}) {
    const R = side / SQRT3;
    const verts = [
      [0, -R],
      [side / 2, R / 2],
      [-side / 2, R / 2]
    ];
    const top = verts.map(([x, y]) => project([x, y, h], view));
    const bottom = verts.map(([x, y]) => project([x, y, 0], view));
    return [
      face('prism', 'top', 'flat', 'triangle', {side}, top, '三棱柱的上面'),
      face('prism', 'front', 'flat', 'rectangle', {w: side, h}, [top[1], top[2], bottom[2], bottom[1]], '三棱柱的长方形侧面'),
      face('prism', 'right', 'flat', 'rectangle', {w: side, h}, [top[0], top[1], bottom[1], bottom[0]], '三棱柱的另一个长方形侧面')
    ];
  }

  function sphere({r}, view = {}) {
    const {scale} = viewOf(view);
    const [cx, cy] = project([0, 0, r], view);
    const radius = r * scale;
    const arc = `M ${round(cx - radius)} ${round(cy)} A ${round(radius)} ${round(radius * 0.4)} 0 0 0 ${round(cx + radius)} ${round(cy)}`;
    return {
      circle: {cx, cy, r: radius},
      arc,
      faces: [] // 球没有平平的面，不可能拓印出平面图形
    };
  }

  // 转正后的正视图 path；以 (cx, cy) 为中心，realSize 决定真实比例。
  function planeOutline(planeShape, realSize, {cx = 0, cy = 0, scale = DISPLAY_SCALE} = {}) {
    if (planeShape === 'circle') {
      const r = (realSize?.r ?? 0) * scale;
      return ellipsePath(cx, cy, r, r);
    }
    if (planeShape === 'triangle') {
      const side = (realSize?.side ?? 0) * scale;
      const R = side / SQRT3;
      return pathOf([[cx, cy - R], [cx + side / 2, cy + R / 2], [cx - side / 2, cy + R / 2]]);
    }
    if (planeShape === 'square' || planeShape === 'rectangle') {
      const w = (realSize?.w ?? realSize?.side ?? 0) * scale;
      const h = (realSize?.h ?? realSize?.side ?? 0) * scale;
      return pathOf([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]]);
    }
    return '';
  }

  const SOLID_DEFAULTS = Object.freeze({
    box: {name: '长方体', params: {w: 68, d: 44, h: 46}, properties: {
      flatFaces: true, curved: false, rolls: 'none', slideWhenPushed: true,
      sameTopBottom: true, allFacesEqualSquare: false
    }},
    cube: {name: '正方体', params: {side: 52}, properties: {
      flatFaces: true, curved: false, rolls: 'none', slideWhenPushed: true,
      sameTopBottom: true, allFacesEqualSquare: true
    }},
    cylinder: {name: '圆柱', params: {r: 27, h: 62}, properties: {
      flatFaces: true, curved: true, rolls: 'one-way', slideWhenPushed: false,
      sameTopBottom: true, allFacesEqualSquare: false
    }},
    sphere: {name: '球', params: {r: 32}, properties: {
      flatFaces: false, curved: true, rolls: 'any', slideWhenPushed: false,
      sameTopBottom: false, allFacesEqualSquare: false
    }},
    prism: {name: '三棱柱', params: {side: 52, h: 56}, properties: {
      flatFaces: true, curved: false, rolls: 'none', slideWhenPushed: true,
      sameTopBottom: true, allFacesEqualSquare: false
    }}
  });

  function makeSolid(id, view = {}, paramsOverride = null) {
    const entry = SOLID_DEFAULTS[id];
    if (!entry) return null;
    const params = paramsOverride ? {...entry.params, ...paramsOverride} : entry.params;
    let faces;
    let sphereData = null;
    if (id === 'box') faces = boxFaces(params, view);
    else if (id === 'cube') faces = cubeFaces(params, view);
    else if (id === 'cylinder') faces = cylinderFaces(params, view);
    else if (id === 'prism') faces = prismFaces(params, view);
    else sphereData = sphere(params, view);
    return {
      id,
      name: entry.name,
      kind: id,
      params,
      properties: {...entry.properties},
      faces: faces ?? [],
      sphere: sphereData
    };
  }

  function makeSolids(ids = ['box', 'cube', 'cylinder', 'sphere', 'prism'], view = {}) {
    return ids.map(id => makeSolid(id, view));
  }

  function printableFaces(spec) {
    return (spec?.faces ?? []).filter(f => f.kind === 'flat' && f.planeShape !== null);
  }

  return {
    SQRT3, ISO_X, DISPLAY_SCALE, DEFAULT_VIEW,
    project, boxFaces, cubeFaces, cylinderFaces, cylinderEllipse, prismFaces, sphere,
    planeOutline, makeSolid, makeSolids, printableFaces
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = SolidGeometry;
