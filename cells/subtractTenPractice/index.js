cellContent.subtractTenPractice = {
  maxAnswer: 9,
  scoreBy: 'question',
  questions() {
    return shuffleExerciseItems(makeCrossTenProblems()).slice(0, 10)
      .map(({inside, outside, take}) => exerciseCalculation(inside + outside, '−', take, inside + outside - take, false));
  }
};
