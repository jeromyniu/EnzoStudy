cellTemplates.commutativePractice = `
<div class="layout exercise-buttons commutative-practice">
  <div class="main">
    <form class="exercise-panel card" aria-labelledby="commutative-practice-title">
      <h2 class="section-title" id="commutative-practice-title">加法交换律练习</h2>
      <div class="calc-grid commutative-questions"></div>
      <div class="controls">
        <button class="btn ui-button ui-button--submit" type="submit">提交</button>
        <button class="btn ui-button" id="commutative-practice-change" type="button">换一组</button>
      </div>
      <p class="score commutative-feedback" id="score" role="status"></p>
    </form>
  </div>
  <div class="side">
    <div class="keypad" id="exercise-keypad"></div>
  </div>
</div>
<template id="commutative-practice-answer">
  <input class="form-control ans-input" type="text" inputmode="none" readonly>
</template>
`;
