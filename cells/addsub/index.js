cells.addsub = {
  styles: ['shared/exercise-keypad.css', 'shared/exercise-layout.css', 'shared/exercise-answer.css'],
  template: cellTemplates.addsub,
  mount(root) {
    return mountExerciseBatch(root, {
      carryRate: 0.8,
      keypad: {maxNumber: 20, hint: '答案在 0～20 之间，直接点对应数字'}
    });
  }
};
