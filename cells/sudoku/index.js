cells.sudoku = {
  styles: ['cells/sudoku/style.css'],
  template: cellTemplates.sudoku,
  mount(shadowRoot, window) {
    const document = shadowRoot;

    const PUZZLES = sudokuPuzzles;

    const tip = document.getElementById('tip');
    const hintBtn = document.getElementById('hintBtn');
    let clue = null;
    const LS_KEY   = 'kidSudoku.v1';

    const state = {
      size:4, level:'easy', index:0,
      grid:[], given:[], sel:null,
      sound:true,
      conflicts:new Set(), hinted:new Set(),
      won:false, completed:{}
    };

    /* ---------------- DOM ---------------- */
    const game = document.querySelector('.app');
    const board   = document.getElementById('board');
    const pad     = document.getElementById('pad');
    const dots    = document.getElementById('dots');
    const winLayer= document.getElementById('winLayer');
    const toastEl = document.getElementById('toast');
    const soundBtn= document.getElementById('soundBtn');

    let cells = [];
    let padBtns = [];

    /* ---------------- 音效 ---------------- */
    let ac = null;
    const effects = new Set();
    function scheduleEffect(action, delay) {
      const timer = window.setTimeout(() => {
        effects.delete(timer);
        action();
      }, delay);
      effects.add(timer);
    }
    function cancelEffects() {
      clearFeedback();
      for (const timer of effects) window.clearTimeout(timer);
      effects.clear();
      for (const el of document.querySelectorAll('.confetti')) el.remove();
    }
    shadowRoot.host.addEventListener('study-cell-hide', () => {
      cancelEffects();
      if (ac) ac.close().catch(() => {});
      ac = null;
    });
    function pgS_beep(freq, dur=0.09, type='sine', vol=0.07){
      if(!state.sound) return;
      try{
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        if(ac.state === 'suspended') ac.resume();
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
        o.connect(g); g.connect(ac.destination);
        o.start(); o.stop(ac.currentTime + dur);
      }catch(e){}
    }
    function pgS_happySound(){
      const notes = [523, 659, 784, 1047];
      notes.forEach((f,i)=> scheduleEffect(()=> pgS_beep(f, 0.16, 'triangle', 0.09), i*115));
    }

    /* ---------------- 提示条 ---------------- */
    let toastTimer = null;
    function pgS_toast(msg){
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(()=> toastEl.classList.remove('show'), 1600);
    }

    /* ---------------- 渲染 ---------------- */
    function pgS_buildBoard(){
      const n = state.size, {bh,bw} = sudokuBoxSizes[n];
      board.innerHTML = '';
      board.dataset.size = n;
      board.style.setProperty('--n', n);
      cells = [];
      for(let r=0;r<n;r++){
        for(let c=0;c<n;c++){
          const d = window.document.createElement('button');
          d.className = 'cell';
          const lastC = (c === n-1), lastR = (r === n-1);
          d.style.borderRight  = lastC ? '0' : (((c+1)%bw === 0) ? '3px solid var(--info)' : '1px solid var(--diagram-secondary)');
          d.style.borderBottom = lastR ? '0' : (((r+1)%bh === 0) ? '3px solid var(--info)' : '1px solid var(--diagram-secondary)');
          const sp = window.document.createElement('span');
          sp.className = 'v';
          d.appendChild(sp);
          d.addEventListener('click', ()=> pgS_onCell(r,c));
          board.appendChild(d);
          cells.push(d);
        }
      }
    }

    function pgS_buildPad(){
      const n = state.size;
      pad.innerHTML = '';
      pad.style.setProperty('--cnt', n);
      pad.dataset.cnt = n;
      padBtns = [];
      for(let v=1; v<=n; v++){
        const b = window.document.createElement('button');
        b.textContent = String(v);
        b.addEventListener('click', ()=> pgS_pick(v));
        pad.appendChild(b);
        padBtns.push(b);
      }
    }

    function pgS_symbolOf(v){
      if(!v) return '';
      return String(v);
    }

    function clearFeedback() {
      window.clearTimeout(toastTimer);
      toastEl.classList.remove('show');
      clue = null;
      hintBtn.textContent = '💡 提示';
      tip.textContent = '点个空格，找找缺了谁？';
      for (const el of cells) el.classList.remove('lit', 'star', 'clue');
      for (const key of padBtns) {
        key.classList.remove('seen');
        key.removeAttribute('aria-label');
      }
    }

    function lightUnits(r, c) {
      const index = r * state.size + c;
      if (state.conflicts.size) return;
      const units = sudokuFinishedUnits(state.grid, index);
      if (!units.length) return;
      for (const i of units.flat()) cells[i].classList.add('lit');
      cells[index].classList.add('star');
      const lines = units.filter(unit => unit.every(i => i % state.size === c) ||
        unit.every(i => Math.floor(i / state.size) === r));
      tip.textContent = lines.length === 2 ? '一笔点亮两条线！' :
        units.length > 1 ? '一笔点亮两处！' : '又填满一组啦！';
    }

    function pgS_update(){
      clearFeedback();
      const n = state.size;
      state.conflicts = sudokuConflicts(state.grid);
      const sel = state.sel;
      const selVal = sel ? state.grid[sel.r][sel.c] : 0;
      const {bh,bw} = sudokuBoxSizes[n];
      const selBr = sel ? Math.floor(sel.r/bh) : -1;
      const selBc = sel ? Math.floor(sel.c/bw) : -1;

      cells.forEach((d, i)=>{
        const r = Math.floor(i/n), c = i%n;
        const v = state.grid[r][c];
        const sp = d.firstChild;

        if(sp.dataset.v !== String(v)){
          sp.dataset.v = String(v);
          sp.textContent = pgS_symbolOf(v);
          if(v){ sp.classList.remove('pop'); void sp.offsetWidth; sp.classList.add('pop'); }
        }
        d.setAttribute('aria-label', `第${r+1}行第${c+1}列，${v || '空格'}${state.given[r][c] ? '，题目' : ''}`);
        d.setAttribute('aria-invalid', state.conflicts.has(i));
        d.setAttribute('aria-pressed', !!sel && sel.r === r && sel.c === c);

        d.classList.toggle('given', !!state.given[r][c]);
        d.classList.toggle('conflict', state.conflicts.has(r * state.size + c));
        d.classList.toggle('hint', state.hinted.has(r+','+c) && !state.given[r][c]);

        const isSel = !!sel && sel.r === r && sel.c === c;
        d.classList.toggle('sel', isSel);
        const related = !!sel && !isSel && (sel.r === r || sel.c === c ||
          (Math.floor(r/bh) === selBr && Math.floor(c/bw) === selBc));
        d.classList.toggle('rel', related);
        d.classList.toggle('same', !!selVal && v === selVal && !isSel);
      });

      if (state.conflicts.size) tip.textContent = '找找带叹号的重复数字！';
      else if (sel) tip.textContent = state.given[sel.r][sel.c] ? '找一个空格试试！' : '这里能填几呢？';
    }

    function pgS_levelTotal(){
      const arr = PUZZLES[`${state.size}_${state.level}`];
      return arr ? arr.length : 5;
    }

    // 跨难度累计不同题目，重玩不重复计数，沿用旧存档。
    function updateNest() {
      const count = Object.values(state.completed).filter(Boolean).length;
      const phase = count ? (count - 1) % 3 + 1 : 0;
      const nest = document.getElementById('nest');
      nest.querySelectorAll('.sprite').forEach((item, i) => {
        item.classList.toggle('earned', i < phase);
      });
      document.getElementById('count').textContent = `× ${Math.floor(count / 3)}`;
      nest.setAttribute('aria-label', `已孵出${Math.floor(count / 3)}只恐龙，再过${3 - count % 3}道新题孵出下一只`);
      document.getElementById('winEmoji').className = 'sprite ' + ['egg','egg','crack','hatch'][phase];
      return phase;
    }

    function pgS_updateDots(){
      const total = pgS_levelTotal();
      dots.innerHTML = '';
      for(let i=0;i<total;i++){
        const b = window.document.createElement('button');
        b.className = 'dot';
        b.setAttribute('aria-label', `第 ${i + 1} 题`);
        if(i === state.index) {
          b.classList.add('on');
          b.setAttribute('aria-current', 'step');
          b.disabled = true;
        }
        if(state.completed[`${state.size}_${state.level}_${i}`]) b.classList.add('done');
        b.addEventListener('click', ()=> pgS_gotoPuzzle(i));
        dots.appendChild(b);
      }
    }

    /* ---------------- 题目 ---------------- */
    function setWon(won) {
      state.won = won;
      game.inert = won;
      winLayer.inert = !won;
      winLayer.classList.toggle('show', won);
    }

    function focusWinAction() {
      if (state.won && !shadowRoot.host.hidden) {
        document.getElementById('goNextBtn').focus({preventScroll: true});
      }
    }
    shadowRoot.host.addEventListener('study-cell-open', focusWinAction);

    function pgS_loadPuzzle(savedGrid){
      const key = `${state.size}_${state.level}`;
      const pz = PUZZLES[key][state.index];
      state.grid = (savedGrid ?? pz).map(r=>r.slice());
      state.given = pz.map(r=> r.map(v=> v !== 0));
      state.sel = null;
      state.hinted = new Set();
      cancelEffects();
      setWon(false);
      pgS_buildBoard();
      pgS_buildPad();
      pgS_updateDots();
      updateNest();
      pgS_update();
      // 历史通关标记可能属于上一次游玩，只根据当前棋盘恢复锁定状态。
      if (savedGrid) pgS_checkWin(false);
      pgS_save();
    }

    function pgS_gotoPuzzle(i){
      state.index = Math.max(0, Math.min(pgS_levelTotal()-1, i));
      pgS_loadPuzzle();
    }

    function pgS_onCell(r,c){
      if(state.won) return;
      state.sel = {r,c};
      pgS_update();
      pgS_beep(660, 0.04, 'sine', 0.03);
    }

    function pgS_pick(v){
      if(state.won) return;
      const sel = state.sel;
      if(!sel){ pgS_toast('先点一个空格哦 👆'); return; }
      const {r,c} = sel;
      if(state.given[r][c]){ pgS_toast('这是题目给的，不能改啦～'); return; }

      const before = state.grid[r][c];
      state.hinted.delete(r+','+c);
      state.grid[r][c] = (before === v) ? 0 : v;
      pgS_update();

      if(state.grid[r][c]){
        lightUnits(r, c);
        pgS_beep(560, 0.07, 'sine', 0.06);
        if(state.conflicts.has(r * state.size + c)){
          const el = cells[r*state.size + c];
          el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
          scheduleEffect(()=> pgS_beep(200, 0.14, 'square', 0.05), 40);
        }
      } else {
        pgS_beep(380, 0.06, 'sine', 0.04);
      }
      pgS_checkWin();
      pgS_save();
    }

    function pgS_erase(){
      if (state.won) return;
      const sel = state.sel;
      if(!sel) { pgS_toast('先点一个格子哦 👆'); return; }
      if(state.given[sel.r][sel.c]) return;
      state.hinted.delete(sel.r+','+sel.c);
      state.grid[sel.r][sel.c] = 0;
      pgS_update(); pgS_save();
    }

    function pgS_restart(){
      const key = `${state.size}_${state.level}`;
      const pz = PUZZLES[key][state.index];
      state.grid = pz.map(r=>r.slice());
      state.sel = null;
      state.hinted = new Set();
      cancelEffects();
      setWon(false);
      pgS_update(); pgS_save();
      pgS_toast('重新开始这道题 🔄');
    }

    function pgS_hint(){
      if(state.won) return;
      const n = state.size;
      if (state.conflicts.size) {
        const conflict = [...state.conflicts].find(index => !state.given[Math.floor(index / n)][index % n]);
        if (conflict !== undefined) {
          state.sel = {r: Math.floor(conflict / n), c: conflict % n};
          pgS_update();
        }
        pgS_toast('有重复的数字，先改一改标出的格子吧。');
        return;
      }
      const solved = solveSudoku(state.grid);
      if(!solved) { pgS_toast('咦，这里有填错的格子，先改一改～'); return; }
      if (!clue) {
        const next = sudokuClue(state.grid, state.sel);
        if (!next) return;
        state.sel = {r: next.r, c: next.c};
        pgS_update();
        clue = next;
        for (const i of clue.peers) cells[i].classList.add('clue');
        for (const v of clue.occupied) {
          padBtns[v-1].classList.add('seen');
          padBtns[v-1].setAttribute('aria-label', v + ' 已出现');
        }
        tip.textContent = clue.occupied.size === n-1 ? '打勾的都有啦，还缺谁？' : '打勾的数字不能填哦！';
        hintBtn.textContent = '💡 帮我填';
        return;
      }
      const target = clue;
      state.grid[target.r][target.c] = solved[target.r][target.c];
      state.hinted.add(target.r+','+target.c);
      pgS_update();
      lightUnits(target.r, target.c);
      pgS_beep(880, 0.1, 'triangle', 0.07);
      pgS_checkWin();
      pgS_save();
    }

    function pgS_checkWin(celebrate = true) {
      if (!state.grid.every(row => row.every(Boolean))) return;
      if (state.conflicts.size === 0) pgS_win(celebrate);
      else if (celebrate) pgS_toast('快好啦！有重复的数字，找一找～');
    }

    function pgS_confetti(){
      const emojis = ['🦖','⭐','🦕','🥚','🌿'];
      for(let i=0;i<34;i++){
        const el = window.document.createElement('div');
        el.className = 'confetti';
        el.textContent = emojis[Math.floor(Math.random()*emojis.length)];
        el.style.left = Math.random()*100 + 'vw';
        el.style.animationDuration = (1.9 + Math.random()*1.4) + 's';
        el.style.animationDelay = (Math.random()*0.5) + 's';
        el.style.fontSize = (20 + Math.random()*16) + 'px';
        document.appendChild(el);
        scheduleEffect(()=> el.remove(), 4000);
      }
    }

    function pgS_win(celebrate) {
      setWon(true);
      const key = `${state.size}_${state.level}_${state.index}`;
      const replay = !!state.completed[key];
      state.completed[key] = 1;
      pgS_updateDots();
      if (celebrate) {
        pgS_happySound();
        pgS_confetti();
      }
      const phase = updateNest();
      document.getElementById('winTitle').textContent = replay ? '再次通关！' :
        ['','发现一颗恐龙蛋！','蛋壳裂开啦！','小恐龙出生啦！'][phase];
      document.getElementById('winText').textContent = `${state.size} 宫格 · ${pgS_levelName()} 第 ${state.index+1} 题完成啦～`;
      focusWinAction();
    }

    function pgS_levelName(){
      return {easy:'容易', mid:'中等', hard:'困难'}[state.level];
    }

    /* ---------------- 存档 ---------------- */
    function pgS_save(){
      try{
        localStorage.setItem(LS_KEY, JSON.stringify({
          size: state.size, level: state.level, index: state.index,
          sound: state.sound,
          grid: state.grid, completed: state.completed
        }));
      }catch(e){}
    }

    function pgS_restore(){
      try{
        const raw = localStorage.getItem(LS_KEY);
        if(!raw) return false;
        const d = JSON.parse(raw);
        if(!d || ![4,6].includes(d.size)) return false;
        if(!['easy','mid','hard'].includes(d.level)) return false;
        const arr = PUZZLES[`${d.size}_${d.level}`] || [];
        if(!Number.isInteger(d.index) || d.index < 0 || d.index >= arr.length) return false;
        state.size = d.size;
        state.level = d.level;
        state.index = d.index;
        state.sound = d.sound !== false;
        state.completed = d.completed && typeof d.completed === 'object' && !Array.isArray(d.completed) ? d.completed : {};

        // 校验存档棋盘是否与本题匹配
        const key = `${state.size}_${state.level}`;
        const pz = PUZZLES[key][state.index];
        const g = d.grid;
        if(Array.isArray(g) && g.length === state.size && g.every(row => Array.isArray(row) && row.length === state.size)){
          const valid = g.every((row,r)=> row.every((v,c)=> Number.isInteger(v) && v >= 0 && v <= state.size && (pz[r][c] === 0 || pz[r][c] === v)));
          if(valid) state.savedGrid = g;
        }
        return true;
      }catch(e){ return false; }
    }

    /* ---------------- 初始化 UI ---------------- */
    function pgS_syncSegs(){
      document.querySelectorAll('#sizeSeg [data-size]').forEach(b=>
        b.classList.toggle('on', Number(b.dataset.size) === state.size));
      document.querySelectorAll('#levelSeg [data-level]').forEach(b=>
        b.classList.toggle('on', b.dataset.level === state.level));
      for (const button of document.querySelectorAll('.seg button')) {
        button.setAttribute('aria-pressed', button.classList.contains('on'));
      }
      soundBtn.setAttribute('aria-pressed', state.sound);
      soundBtn.innerHTML = state.sound
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><line x1="16" y1="9" x2="22" y2="15"/><line x1="22" y1="9" x2="16" y2="15"/></svg>';
    }

    document.querySelectorAll('#sizeSeg [data-size]').forEach(b=>{
      b.addEventListener('click', ()=>{
        const s = Number(b.dataset.size);
        if(s === state.size) return;
        state.size = s; state.index = 0;
        pgS_syncSegs(); pgS_loadPuzzle();
        pgS_beep(620,0.06);
      });
    });
    document.querySelectorAll('#levelSeg [data-level]').forEach(b=>{
      b.addEventListener('click', ()=>{
        if(b.dataset.level === state.level) return;
        state.level = b.dataset.level; state.index = 0;
        pgS_syncSegs(); pgS_loadPuzzle();
        pgS_beep(620,0.06);
      });
    });

    soundBtn.addEventListener('click', ()=>{
      state.sound = !state.sound;
      pgS_syncSegs();
      if(state.sound) pgS_beep(720,0.08);
      pgS_save();
    });

    document.getElementById('hintBtn').addEventListener('click', pgS_hint);
    document.getElementById('eraseBtn').addEventListener('click', pgS_erase);
    document.getElementById('restartBtn').addEventListener('click', pgS_restart);
    function nextPuzzle() {
      pgS_gotoPuzzle((state.index + 1) % pgS_levelTotal());
    }
    document.getElementById('nextBtn').addEventListener('click', nextPuzzle);
    document.getElementById('againBtn').addEventListener('click', () => {
      if (state.won) pgS_restart();
    });
    document.getElementById('goNextBtn').addEventListener('click', () => {
      if (state.won) nextPuzzle();
    });

    // 键盘
    function onKeyDown(e) {
      if (!state.sel || state.won) return;
      if(/^[1-6]$/.test(e.key)){
        const v = Number(e.key);
        if(v <= state.size) pgS_pick(v);
        return;
      }
      if(e.key === 'Backspace' || e.key === 'Delete'){ pgS_erase(); return; }
      const map = {ArrowUp:[-1,0], ArrowDown:[1,0], ArrowLeft:[0,-1], ArrowRight:[0,1]};
      if(map[e.key]){
        e.preventDefault();
        const [dr,dc] = map[e.key];
        const r = Math.max(0, Math.min(state.size-1, state.sel.r + dr));
        const c = Math.max(0, Math.min(state.size-1, state.sel.c + dc));
        state.sel = {r,c}; pgS_update();
        cells[r * state.size + c].focus({preventScroll:true});
      }
    }

    /* ---------------- 启动 ---------------- */
    if(!pgS_restore()){
      state.size = 4; state.level = 'easy'; state.index = 0;
    }
    pgS_syncSegs();
    pgS_loadPuzzle(state.savedGrid);
    delete state.savedGrid;
    return {onKeyDown};
  }
};
