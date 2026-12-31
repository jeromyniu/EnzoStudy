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
  // 共享脚本统一使用 shared/ 规范路径，多个页卡引用同一文件只加载一次。
  for (const file of config.sharedDependencies ?? []) {
    await loadCellScript(file.startsWith('shared/') ? file : 'shared/' + file);
  }
  for (const file of config.dependencies ?? []) {
    await loadCellScript(directory + file);
  }
  if (!config.page && config.template !== false) {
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
