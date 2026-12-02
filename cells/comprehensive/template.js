cellTemplates.comprehensive = `
<div class="layout">
    <div class="main">
    <div class="container">
        <h1>🎯 10以内综合练习</h1>
        <p class="subtitle">口算 · 分与合 · 找规律 · 看图列式 ｜ 点选空格 → 点右侧数字填写（不弹键盘）</p>

        <div class="controls">
            <button class="btn btn-check" onclick="pgC_checkAnswers()">✅ 提交</button>
            
            <button class="btn btn-new" onclick="pgC_resetAll()">🔄 换一批题</button>
        </div>

        <div class="section">
            <div class="section-title">一、直接写出得数（口算）</div>
            <div class="calc-grid" id="calcGrid"></div>
        </div>

        <div class="section">
            <div class="section-title">二、分与合填数</div>
            <div class="split-grid" id="splitGrid"></div>
        </div>

        <div class="section">
            <div class="section-title">四、找规律填数字</div>
            <div class="pattern-grid" id="patternGrid"></div>
        </div>

        <div class="section">
            <div class="section-title">五、看图列算式</div>
            <div class="visual-grid" id="visualGrid"></div>
        </div>

        <div class="score" id="score"></div>

        <p class="hint">💡 提示：按键盘 R 键也能重新生成一套新题目</p>
    </div>
    </div>

    <div class="side">
        <div class="keypad">
            <div class="keypad-title">👇 点空格后填数字 / 符号</div>
            <div class="keypad-grid" id="keypad"></div>
            <div class="op-keypad" id="opKeypad"></div>
        </div>
    </div>
    </div>
`;
