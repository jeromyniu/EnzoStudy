cellContent.comprehensive = {
  maxAnswer: 18,
  sections: [
    {title: '一、口算与算式填空', questions: () => makeCalculationBatch()},
    {
      title: '二、分与合填数',
      type: 'bond',
      questions: () => Array.from({length: 6}, () => {
        const total = exerciseRandomInt(3, 10);
        const left = exerciseRandomInt(1, total - 1);
        const hidden = exerciseRandomInt(0, 2);
        return [total, left, total - left].map((value, i) => i === hidden ? {answer: value} : value);
      })
    },
    {
      title: '三、找规律填数字',
      type: 'sequence',
      questions: () => Array.from({length: 6}, () => {
        const step = exerciseRandomInt(1, 2);
        const start = exerciseRandomInt(0, 10 - 4 * step);
        const blanks = shuffleExerciseItems([0, 1, 2, 3, 4]).slice(0, 2);
        return Array.from({length: 5}, (_, i) => {
          const value = start + i * step;
          return blanks.includes(i) ? {answer: value} : value;
        });
      })
    },
    {
      title: '四、看图列算式',
      type: 'picture',
      questions: () => Array.from({length: 6}, () => {
        const left = exerciseRandomInt(1, 5);
        const right = exerciseRandomInt(1, 5);
        return {left, right, operation: Math.random() < 0.5 ? '+' : '−'};
      })
    }
  ]
};
