cellTemplates.comprehensive = `
<div class="layout exercise-buttons">
    <div class="main">
    <div class="exercise-panel card">
        <h1>🎯 10以内综合练习</h1>
        <p class="subtitle">口算与算式填空 · 分与合 · 找规律 · 看图列式 ｜ 点选空格 → 点右侧数字填写（不弹键盘）</p>

        <div class="section">
            <div class="section-title">一、口算与算式填空</div>
            <div class="calc-grid" id="calcGrid"></div>
        </div>

        <div class="section">
            <div class="section-title">二、分与合填数</div>
            <div class="split-grid" id="splitGrid"></div>
        </div>

        <div class="section">
            <div class="section-title">三、找规律填数字</div>
            <div class="pattern-grid" id="patternGrid"></div>
        </div>

        <div class="section visual-section">
            <div class="section-title">四、看图列算式</div>
            <div class="visual-grid" id="visualGrid"></div>
        </div>

        <div class="controls">
            <button class="btn ui-button ui-button--submit" onclick="pgC_checkAnswers()">↑ 提交</button>
            <button class="btn ui-button ui-button--new" onclick="pgC_resetAll()">↻ 换一批题</button>
        </div>
        <div class="score" id="score"></div>

    </div>
    </div>

    <div class="side">
        <div class="keypad" id="exercise-keypad"></div>
    </div>
    </div>
`;
