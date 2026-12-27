cellContent.subtractTenPractice = {
  maxAnswer: 19,
  scoreBy: 'question',
  questions() {
    // 每组随机选 4 题把被减数增加 10，保留原有的个位退位关系。
    const batch = shuffleExerciseItems(makeCrossTenProblems()).slice(0, 15);
    return shuffleExerciseItems(batch.map(({inside, outside, take}, index) => {
      const left = inside + outside + (index < 4 ? 10 : 0);
      return exerciseCalculation(left, '−', take, left - take, false);
    }));
  }
};
