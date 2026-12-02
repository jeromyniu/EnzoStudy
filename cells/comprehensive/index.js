cells.comprehensive = {
  styles: ['cells/comprehensive/style.css'],
  template: cellTemplates.comprehensive,
  mount(shadowRoot, window) {
    (function(document, window){

            let answerMap = {};   // inputId -> 正确答案
            let boxCounter = 0;
            let selectedBox = null;
            const EMOJIS = ['🍎','🍓','🍇','🍊','🍉','🥝'];

            const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
            const pick = arr => arr[Math.floor(Math.random() * arr.length)];

            function pgC_makeInput(ans, type) {
                const id = 'box-' + (boxCounter++);
                answerMap[id] = ans;
                const cls = type === 'op' ? 'ans-input op-input' : 'ans-input';
                return `<input type="text" class="${cls}" id="${id}" data-id="${id}" readonly inputmode="none" onclick="pgC_selectBox('${id}')">`;
            }
            function pgC_numBox(n) { return `<span class="num">${n}</span>`; }

            // 一、口算：10以内加减法
            function pgC_buildCalc() {
                const isAdd = Math.random() > 0.5;
                let a, b, ans, op;
                if (isAdd) {
                    a = rand(1, 9);
                    b = rand(1, 10 - a);
                    ans = a + b;
                    op = '+';
                } else {
                    a = rand(2, 10);
                    b = rand(1, a);
                    ans = a - b;
                    op = '−';
                }
                return `<div class="calc-item">
                    ${a} <span class="op">${op}</span> ${b}
                    <span class="op">=</span> ${pgC_makeInput(ans)}
                </div>`;
            }

            // 二、分与合：总数 = 左 + 右，随机挖空一个
            function pgC_buildSplit() {
                const total = rand(3, 10);
                const a = rand(1, total - 1);
                const b = total - a;
                const hide = rand(0, 2); // 0 挖总数, 1 挖左, 2 挖右
                let top, left, right;
                if (hide === 0) { top = pgC_makeInput(total); left = pgC_numBox(a); right = pgC_numBox(b); }
                else if (hide === 1) { top = pgC_numBox(total); left = pgC_makeInput(a); right = pgC_numBox(b); }
                else { top = pgC_numBox(total); left = pgC_numBox(a); right = pgC_makeInput(b); }
                return `<div class="ftree">
                    <div class="ftop">${top}</div>
                    <div class="fconn">
                        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                            <line x1="50" y1="0" x2="38" y2="100"></line>
                            <line x1="50" y1="0" x2="62" y2="100"></line>
                        </svg>
                    </div>
                    <div class="fchildren">${left}${right}</div>
                </div>`;
            }

            // 四、找规律：5项等差数列，随机挖2空
            function pgC_buildPattern() {
                const d = Math.random() < 0.5 ? 1 : 2;
                const start = rand(0, 10 - 4 * d);
                const seq = [start, start+d, start+2*d, start+3*d, start+4*d];
                const positions = [0,1,2,3,4];
                // 随机取两个不同的位置挖空
                const i1 = rand(0,4);
                let i2 = rand(0,3);
                if (i2 >= i1) i2++;
                const holes = [i1, i2];
                const cells = seq.map((v, i) => {
                    const inner = holes.includes(i) ? pgC_makeInput(v) : v;
                    return `<div class="cell">${inner}</div>`;
                }).join('');
                return `<div class="pattern-row">${cells}</div>`;
            }

            // 五、看图列式：加法或减法，算式符号与数字全部留空由孩子自己写出
            function pgC_buildVisual() {
                const isAdd = Math.random() > 0.5;
                let first, second, ans, op;
                let left, right;
                if (isAdd) {
                    // 加法：两组物体，求一共多少
                    first = rand(1, 5);
                    second = rand(1, 5);
                    if (first + second > 10) second = 10 - first;
                    ans = first + second;
                    op = '+';
                    left = Array.from({length:first}, () => '<span class="dot"></span>').join('');
                    right = Array.from({length:second}, () => '<span class="dot"></span>').join('');
                } else {
                    // 减法：总数个物体，划掉一部分，求剩下多少
                    ans = rand(1, 5);       // 剩下的
                    second = rand(1, 5);    // 划掉的
                    first = ans + second;   // 总数
                    if (first > 10) { first = 10; second = first - ans; }
                    op = '−';
                    left = Array.from({length:ans}, () => '<span class="dot"></span>').join('');
                    right = Array.from({length:second}, () => '<span class="dot removed"></span>').join('');
                }
                return `<div class="visual-q">
                    <div class="objects">${left}<span class="gap"></span>${right}</div>
                    <div class="brace-line"><span>?</span></div>
                    <div class="equation">
                        ${pgC_makeInput(first)}${pgC_makeInput(op, 'op')}${pgC_makeInput(second)}
                        ${pgC_makeInput('=', 'op')}${pgC_makeInput(ans)}
                    </div>
                </div>`;
            }

            function pgC_renderAll() {
                answerMap = {};
                boxCounter = 0;
                selectedBox = null;
                const calcGrid = document.getElementById('calcGrid');
                calcGrid.innerHTML = Array.from({length:6}, pgC_buildCalc).join('');
                calcGrid.onclick = event => {
                    const item = event.target.closest('.calc-item');
                    if (!item || event.target.matches('.ans-input')) return;
                    const input = item.querySelector('.ans-input');
                    input.focus();
                    pgC_selectBox(input.id);
                };
                document.getElementById('splitGrid').innerHTML = Array.from({length:6}, pgC_buildSplit).join('');
                document.getElementById('patternGrid').innerHTML = Array.from({length:6}, pgC_buildPattern).join('');
                document.getElementById('visualGrid').innerHTML = Array.from({length:6}, pgC_buildVisual).join('');
                document.getElementById('score').textContent = '';
            }

            function pgC_selectBox(id) {
                selectedBox = id;
                document.querySelectorAll('.ans-input').forEach(el => {
                    el.classList.toggle('selected', el.id === id);
                });
            }

            // 填入值后自动跳到下一个未填写的空格
            function pgC_jumpNext(input) {
                const all = Array.from(document.querySelectorAll('.ans-input'));
                const idx = all.indexOf(input);
                for (let i = idx + 1; i < all.length; i++) {
                    if (all[i].value === '') { pgC_selectBox(all[i].id); return; }
                }
            }

            function pgC_fillValue(value) {
                if (!selectedBox) { alert('请先点选一个空格'); return; }
                const input = document.getElementById(selectedBox);
                input.value = value;
                input.classList.remove('correct', 'wrong');
                pgC_jumpNext(input);
            }

            function pgC_inputDigit(num) { pgC_fillValue(num); }
            function pgC_inputSymbol(sym) { pgC_fillValue(sym); }

            function pgC_clearDigit() {
                if (!selectedBox) return;
                const input = document.getElementById(selectedBox);
                input.value = '';
                input.classList.remove('correct', 'wrong');
            }

            function pgC_checkAnswers() {
                let correct = 0, total = 0;
                document.querySelectorAll('.ans-input').forEach(el => {
                    total++;
                    el.classList.remove('correct', 'wrong');
                    const isOp = el.classList.contains('op-input');
                    const val = el.value.trim();
                    const ans = answerMap[el.id];
                    const ok = isOp ? (val === ans) : (parseInt(val) === ans && val !== '');
                    if (ok) { el.classList.add('correct'); correct++; }
                    else if (val !== '') { el.classList.add('wrong'); }
                });
                const score = document.getElementById('score');
                score.textContent = `得分：${correct} / ${total}`;
                score.style.color = correct === total ? '#28a745' : correct >= total*0.7 ? '#ffc107' : '#dc3545';
            }

            function pgC_showAnswers() {
                document.querySelectorAll('.ans-input').forEach(el => {
                    el.value = answerMap[el.id];
                    el.classList.remove('correct', 'wrong');
                });
                document.getElementById('score').textContent = '';
            }

            function pgC_resetAll() { pgC_renderAll(); }

            function pgC_buildKeypad() {
                const keypad = document.getElementById('keypad');
                keypad.innerHTML = '';
                for (let n = 0; n <= 10; n++) {
                    const btn = window.document.createElement('button');
                    btn.className = 'key';
                    btn.textContent = n;
                    btn.setAttribute('aria-label', `输入 ${n}`);
                    btn.onclick = () => pgC_inputDigit(n);
                    keypad.appendChild(btn);
                }
                const clearBtn = window.document.createElement('button');
                clearBtn.className = 'key key-clear';
                clearBtn.textContent = '清除';
                clearBtn.setAttribute('aria-label', '清除');
                clearBtn.onclick = pgC_clearDigit;
                keypad.appendChild(clearBtn);

                // 符号面板：+  −  =
                const opKeypad = document.getElementById('opKeypad');
                opKeypad.innerHTML = '';
                ['+', '−', '='].forEach(sym => {
                    const btn = window.document.createElement('button');
                    btn.className = 'op-key';
                    btn.textContent = sym;
                    btn.setAttribute('aria-label', `输入符号 ${sym}`);
                    btn.onclick = () => pgC_inputSymbol(sym);
                    opKeypad.appendChild(btn);
                });
            }

            window.addEventListener('keydown', function(e) {
                if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) pgC_resetAll();
            });

            pgC_buildKeypad();
            pgC_renderAll();
        
    window.pgC_buildCalc = pgC_buildCalc;
    window.pgC_buildKeypad = pgC_buildKeypad;
    window.pgC_buildPattern = pgC_buildPattern;
    window.pgC_buildSplit = pgC_buildSplit;
    window.pgC_buildVisual = pgC_buildVisual;
    window.pgC_checkAnswers = pgC_checkAnswers;
    window.pgC_clearDigit = pgC_clearDigit;
    window.pgC_fillValue = pgC_fillValue;
    window.pgC_inputDigit = pgC_inputDigit;
    window.pgC_inputSymbol = pgC_inputSymbol;
    window.pgC_jumpNext = pgC_jumpNext;
    window.pgC_makeInput = pgC_makeInput;
    window.pgC_numBox = pgC_numBox;
    window.pgC_renderAll = pgC_renderAll;
    window.pgC_resetAll = pgC_resetAll;
    window.pgC_selectBox = pgC_selectBox;
    window.pgC_showAnswers = pgC_showAnswers;
    })(shadowRoot, window);
  }
};
