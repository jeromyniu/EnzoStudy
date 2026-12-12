const cells = Object.create(null);
const cellTemplates = Object.create(null);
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
  for (const file of CELL_CONFIG[id].dependencies ?? []) {
    await loadCellScript(directory + file);
  }
  if (CELL_CONFIG[id].template !== false) {
    await loadCellScript(directory + 'template.js');
    if (!cellTemplates[id]) {
      cellScripts.delete(directory + 'template.js');
      throw new Error('缺少页卡模板 ' + id);
    }
  }
  await loadCellScript(directory + 'index.js');
  if (!cells[id]) {
    cellScripts.delete(directory + 'index.js');
    throw new Error('页卡未注册 ' + id);
  }
  return cells[id];
}
