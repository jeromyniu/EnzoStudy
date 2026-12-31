const nav = document.getElementById('nav');
const stageBody = document.getElementById('stageBody');
const app = document.getElementById('app');
const btnToggle = document.getElementById('btnToggle');
let currentId = null;
const mounted = new Map();
const pageError = document.getElementById('pageError');
let navigation = 0;
const bootstrapStylesheet = 'shared/vendor/bootstrap/bootstrap.min.css';

function esc(s){
  return String(s == null ? '' : s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

document.querySelector('.sidebar .brand').prepend(navIcons.logo());

const foldedGroups = new Set();
try {
  const savedGroups = JSON.parse(localStorage.getItem('study-center-folded-groups'));
  if (Array.isArray(savedGroups)) savedGroups.forEach(key => foldedGroups.add(key));
} catch {}

function renderNav(){
  const scrollTop = nav.scrollTop;
  nav.innerHTML = '';
  SECTIONS.forEach((group, index) => {
    const items = group.cellIds.map(getCellItem).filter(item => item && !item.hidden);
    if (!items.length) return;
    const key = group.id ?? group.title;
    const g = document.createElement('div');
    g.className = 'group';
    g.dataset.section = group.id || '';
    const title = document.createElement('button');
    title.type = 'button';
    title.className = 'group-title';
    const count = document.createElement('span');
    count.className = 'group-count';
    count.textContent = items.length;
    count.setAttribute('aria-hidden', 'true');
    title.append(navIcons.group(group.id), group.title, count);
    const list = document.createElement('div');
    list.className = 'list-group';
    list.id = 'nav-group-' + index;
    title.setAttribute('aria-controls', list.id);
    title.setAttribute('aria-expanded', String(!foldedGroups.has(key)));
    title.addEventListener('click', () => {
      const expand = foldedGroups.has(key);
      if (expand) foldedGroups.delete(key);
      else foldedGroups.add(key);
      title.setAttribute('aria-expanded', String(expand));
      try { localStorage.setItem('study-center-folded-groups', JSON.stringify([...foldedGroups])); } catch {}
    });
    g.append(title, list);
    items.forEach(item => {
      const btn = document.createElement('button');
      btn.className = 'item list-group-item list-group-item-action' + (item.id === currentId ? ' active' : '');
      btn.type = 'button'; btn.dataset.id = item.id;
      if (item.id === currentId) btn.setAttribute('aria-current', 'page');
      btn.title = item.title + (item.desc ? ' · ' + item.desc : '');
      btn.setAttribute('aria-label', item.title);
      btn.innerHTML = '<span class="ico" aria-hidden="true"></span>' +
        '<span class="txt"><b>' + esc(item.title) + '</b><small>' + esc(item.desc || '') + '</small></span>';
      btn.firstElementChild.append(navIcons.item(item.id, item.icon));
      btn.addEventListener('click', () => openItem(item));
      list.appendChild(btn);
    });
    nav.appendChild(g);
  });
  nav.scrollTop = scrollTop;
}

function getCellItem(id){
  return Object.prototype.hasOwnProperty.call(CELL_CONFIG, id) ? {...CELL_CONFIG[id], id} : null;
}

function findItem(id){
  const item = getCellItem(id);
  return item && !item.hidden && SECTIONS.some(section => section.cellIds.includes(id)) ? item : null;
}

function loadPageStyle(root, href) {
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = resolve;
    link.onerror = () => reject(new Error('无法加载 ' + href));
    root.append(link);
  });
}

// 在隐藏的宿主里准备样式。只让最后一次导航挂载和激活页卡。
async function mountPage(id, request) {
  const cell = await loadCell(id);
  if (request !== navigation) return;
  const host = document.createElement('div');
  host.hidden = true;
  host.className = 'page-host overflow-auto';
  const root = host.attachShadow({mode: 'open'});
  stageBody.append(host);
  try {
    const styles = [bootstrapStylesheet, ...cell.styles, 'shared/button-feedback.css'];
    await Promise.all(styles.map(href => loadPageStyle(root, href)));
    if (request !== navigation) return;
    const wrap = document.createElement('div');
    wrap.className = 'study-cell';
    wrap.innerHTML = cell.template;
    root.append(wrap);
    host.dataset.page = id;
    const actions = cell.mount(root, window);
    mounted.set(id, {host, onKeyDown: actions?.onKeyDown});
  } finally {
    if (mounted.get(id)?.host !== host) {
      host.dispatchEvent(new Event('study-cell-hide'));
      host.remove();
    }
  }
}

async function openItem(item) {
  const request = ++navigation;
  pageError.hidden = true;
  stageBody.setAttribute('aria-busy', 'true');
  try {
    if (!mounted.has(item.id)) await mountPage(item.id, request);
  } catch (error) {
    if (request !== navigation) return;
    console.error('页卡打开失败', item.id, error);
    pageError.querySelector('span').textContent = '未能打开「' + item.title + '」';
    pageError.querySelector('button').onclick = () => openItem(item);
    pageError.hidden = false;
    return;
  } finally {
    if (request === navigation) stageBody.removeAttribute('aria-busy');
  }
  if (request !== navigation || currentId === item.id) return;

  const previous = mounted.get(currentId);
  if (previous) {
    previous.host.hidden = true;
    previous.host.dispatchEvent(new Event('study-cell-hide'));
  }
  currentId = item.id;
  const section = SECTIONS.find(group => group.cellIds.includes(currentId));
  document.documentElement.dataset.section = section?.id ?? '';
  const {host} = mounted.get(currentId);
  host.hidden = false;
  host.dispatchEvent(new Event('study-cell-open'));
  try { localStorage.setItem('study-center-current', currentId); } catch {}
  renderNav();
}

window.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.composedPath()[0];
  if (target.matches?.('.group-title') && (event.key === 'Enter' || event.key === ' ')) return;
  if (target.isContentEditable || target.matches?.('input:not([readonly]), textarea, select')) return;
  mounted.get(currentId)?.onKeyDown?.(event);
});

function setCollapsed(collapsed){
  app.classList.toggle('collapsed', collapsed);
  btnToggle.setAttribute('aria-expanded', String(!collapsed));
  btnToggle.title = collapsed ? '展开目录' : '收起目录';
  btnToggle.setAttribute('aria-label', btnToggle.title);
  try{ localStorage.setItem('study-center-collapsed', collapsed ? '1' : '0'); }catch(e){}
}
btnToggle.addEventListener('click', () => setCollapsed(!app.classList.contains('collapsed')));

window.addGroup = function(title){
  SECTIONS.push({title, cellIds: []});
  renderNav();
};
window.addItem = function(groupTitle, item){
  const {id, ...metadata} = item;
  const section = SECTIONS.find(group => group.title === groupTitle);
  CELL_CONFIG[id] = metadata;
  if (section) section.cellIds.push(id);
  else SECTIONS.push({title: groupTitle, cellIds: [id]});
  renderNav();
};

renderNav();
let saved = null, savedCollapsed = false;
try{
  saved = localStorage.getItem('study-center-current');
  savedCollapsed = localStorage.getItem('study-center-collapsed') === '1';
}catch(e){}
setCollapsed(savedCollapsed);
const first = findItem(saved) || findItem('addsub') || SECTIONS.flatMap(section => section.cellIds).map(getCellItem).find(item => item && !item.hidden);
if(first) openItem(first).then(pageIdle.start);

// 长按文字或图片、桌面右键都不弹出系统菜单（复制、打开图片等）；Shadow DOM 内的菜单事件也会冒泡到这里。
document.addEventListener('contextmenu', event => event.preventDefault());

// Pointer events cross Shadow DOM boundaries, so one handler covers every page.
const pressedButtons = new Map();

document.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch') return;
  const button = event.composedPath().find(node => node.matches?.('button:enabled'));
  if (!button) return;
  pressedButtons.set(event.pointerId, button);
  button.classList.add('is-touch-pressed');
}, {capture: true, passive: true});

function releaseTouchButton(event) {
  const button = pressedButtons.get(event.pointerId);
  pressedButtons.delete(event.pointerId);
  if (button && !Array.from(pressedButtons.values()).includes(button)) {
    button.classList.remove('is-touch-pressed');
  }
}

document.addEventListener('pointerup', releaseTouchButton, true);
document.addEventListener('pointercancel', releaseTouchButton, true);
window.addEventListener('blur', () => {
  for (const button of pressedButtons.values()) button.classList.remove('is-touch-pressed');
  pressedButtons.clear();
});
