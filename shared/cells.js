const cells = Object.create(null);
const cellTemplates = Object.create(null);
// 标准页的业务数据与可挂载的页面分开注册，组装成功后才缓存页面。
const cellContent = Object.create(null);
const pageTypes = Object.create(null);
const cellScripts = new Map();

// 普通脚本兼容 file://。成功的依赖只执行一次，失败的请求可以重试。
function loadCellScript(src) {
  if (cellScripts.has(src)) return cellScripts.get(src);
  const pending = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => {
      cellScripts.delete(src);
      script.remove();
      reject(new Error('无法加载 ' + src));
    };
    document.head.append(script);
  });
  cellScripts.set(src, pending);
  return pending;
}

// 空闲预取与点击共用请求。仅下载，不执行脚本或挂载页卡。
const cellHints = new Map();
function preloadCellAsset(href, as, idle) {
  if (cellHints.has(href)) {
    if (!idle) cellHints.get(href).fetchPriority = 'auto';
    return;
  }
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = as;
  link.href = href;
  if (idle) link.fetchPriority = 'low';
  cellHints.set(href, link);
  link.onload = () => link.remove();
  link.onerror = () => {
    cellHints.delete(href);
    link.remove();
  };
  document.head.append(link);
}

function cellDependencies(config, directory) {
  // 共享脚本统一使用 shared/ 规范路径，多个页卡引用同一文件只加载一次。
  return [
    ...(config.sharedDependencies ?? []).map(file => file.startsWith('shared/') ? file : 'shared/' + file),
    ...(config.dependencies ?? []).map(file => directory + file)
  ];
}

function preloadCell(id, idle = false) {
  const config = CELL_CONFIG[id];
  const directory = 'cells/' + id + '/';
  if (config.preload && /^https?:$/.test(location.protocol)) {
    const scripts = cellDependencies(config, directory);
    if (!config.page && config.template !== false) scripts.push(directory + 'template.js');
    scripts.push(directory + 'index.js');
    for (const src of scripts) {
      if (!cellScripts.has(src)) preloadCellAsset(src, 'script', idle);
    }
    for (const [as, files] of Object.entries(config.preload)) {
      for (const file of files) preloadCellAsset(file.startsWith('shared/') ? file : directory + file, as, idle);
    }
  }
}

// 只加载模块的轻量注册入口，不提前运行游戏或题库。
for (const [id, config] of Object.entries(CELL_CONFIG)) {
  if (config.idleEntry) {
    window.onPageIdle(() => loadCellScript('cells/' + id + '/' + config.idleEntry));
  }
}

function canPreloadCell(id) {
  const network = navigator.connection;
  return /^https?:$/.test(location.protocol) && !cells[id] && !network?.saveData &&
    !['slow-2g', '2g'].includes(network?.effectiveType);
}

async function loadCell(id) {
  if (cells[id]) return cells[id];
  const directory = 'cells/' + id + '/';
  const config = CELL_CONFIG[id];
  if (config.page) {
    const src = 'shared/pages/' + config.page + '.js';
    await loadCellScript(src);
    if (!pageTypes[config.page]) {
      cellScripts.delete(src);
      throw new Error('未注册页面类型 ' + config.page);
    }
  }
  const dependencies = cellDependencies(config, directory);
  const hasTemplate = !config.page && config.template !== false;
  preloadCell(id);
  for (const src of dependencies) await loadCellScript(src);
  if (hasTemplate) {
    await loadCellScript(directory + 'template.js');
    if (!cellTemplates[id]) {
      cellScripts.delete(directory + 'template.js');
      throw new Error('缺少页卡模板 ' + id);
    }
  }
  await loadCellScript(directory + 'index.js');
  if (config.page && !cells[id] && cellContent[id]) {
    const render = pageTypes[config.page];
    for (const src of render.dependencies?.(cellContent[id]) ?? []) {
      await loadCellScript(src);
    }
    cells[id] ??= render(config, cellContent[id]);
  }
  if (!cells[id]) {
    cellScripts.delete(directory + 'index.js');
    throw new Error('页卡未注册 ' + id);
  }
  return cells[id];
}
