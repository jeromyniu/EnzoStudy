const nav = document.getElementById('nav');
const stageBody = document.getElementById('stageBody');
const app = document.getElementById('app');
const btnToggle = document.getElementById('btnToggle');
let currentId = null;
const mounted = {};
const bootstrapStylesheet = 'shared/vendor/bootstrap/bootstrap.min.css';

function esc(s){
  return String(s == null ? '' : s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function renderNav(){
  const scrollTop = nav.scrollTop;
  nav.innerHTML = '';
  SECTIONS.forEach(group => {
    const items = group.cellIds.map(getCellItem).filter(Boolean);
    if (!items.length) return;
    const g = document.createElement('div'); g.className = 'group list-group';
    const gt = document.createElement('div'); gt.className = 'group-title';
    gt.textContent = group.title; g.appendChild(gt);
    items.forEach(item => {
      const btn = document.createElement('button');
      btn.className = 'item list-group-item list-group-item-action' + (item.id === currentId ? ' active' : '');
      btn.type = 'button'; btn.dataset.id = item.id;
      if (item.id === currentId) btn.setAttribute('aria-current', 'page');
      btn.title = item.title + (item.desc ? ' · ' + item.desc : '');
      btn.innerHTML = '<span class="ico">' + (item.icon || '📄') + '</span>' +
        '<span class="txt"><b>' + esc(item.title) + '</b><small>' + esc(item.desc || '') + '</small></span>';
      btn.addEventListener('click', () => openItem(item));
      g.appendChild(btn);
    });
    nav.appendChild(g);
  });
  nav.scrollTop = scrollTop;
}

function getCellItem(id){
  return Object.prototype.hasOwnProperty.call(CELL_CONFIG, id) && cells[id] ? {...CELL_CONFIG[id], id} : null;
}

function findItem(id){
  return SECTIONS.some(section => section.cellIds.includes(id)) ? getCellItem(id) : null;
}

/* 首次切换到某页时：建立 Shadow DOM，并挂载该页卡 */
function mountPage(id){
  const cell = cells[id];
  if(!cell || mounted[id]) return;
  const host = document.createElement('div');
  host.className = 'page-host overflow-auto'; host.dataset.page = id;
  stageBody.appendChild(host);
  const sr = host.attachShadow({mode:'open'});
  const wrap = document.createElement('div');
  wrap.className = 'study-cell';
  wrap.style.visibility = 'hidden';
  const styles = [bootstrapStylesheet, ...cell.styles, 'shared/button-feedback.css'];
  let pendingStyles = styles.length;
  const revealPage = () => wrap.style.removeProperty('visibility');
  // Keep the page usable when the browser delays a stylesheet event.
  const revealDeadline = setTimeout(revealPage, 1200);
  const finishStyle = () => {
    pendingStyles -= 1;
    if (!pendingStyles) {
      clearTimeout(revealDeadline);
      revealPage();
    }
  };
  for (const href of styles) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = href;
    stylesheet.addEventListener('load', finishStyle, { once: true });
    stylesheet.addEventListener('error', () => {
      console.warn('Page stylesheet could not load:', href);
      finishStyle();
    }, { once: true });
    sr.appendChild(stylesheet);
  }
  wrap.innerHTML = cell.template;
  sr.appendChild(wrap);
  try{ cell.mount(sr, window); }
  catch(e){ console.error('page init failed', id, e); }
  mounted[id] = host;
}

function openItem(item){
  currentId = item.id;
  const section = SECTIONS.find(group => group.cellIds.includes(item.id));
  document.documentElement.dataset.section = section?.id ?? '';
  mountPage(item.id);
  Object.entries(mounted).forEach(([id, host]) => {
    const hidden = id !== item.id;
    if (host.hidden === hidden) return;
    host.hidden = hidden;
    if (hidden) host.dispatchEvent(new Event('study-cell-hide'));
  });
  mounted[item.id]?.dispatchEvent(new Event('study-cell-open'));
  try{ localStorage.setItem('study-center-current', item.id); }catch(e){}
  renderNav();
}

function setCollapsed(collapsed){
  app.classList.toggle('collapsed', collapsed);
  const ico = btnToggle.querySelector('.tg-ico');
  const txt = btnToggle.querySelector('.tg-txt');
  if(ico) ico.textContent = collapsed ? '▶' : '◀';
  if(txt) txt.textContent = collapsed ? '展开目录' : '收起目录';
  btnToggle.setAttribute('aria-expanded', String(!collapsed));
  btnToggle.title = collapsed ? '展开目录' : '收起目录';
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
const first = findItem(saved) || findItem('addsub') || SECTIONS.flatMap(section => section.cellIds).map(getCellItem).find(Boolean);
if(first) openItem(first);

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
