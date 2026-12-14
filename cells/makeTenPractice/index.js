cellContent.makeTenPractice = {
  colorOnly: true,
  maxAnswer: 10,
  questions() {
    const pairs = Array.from({length: 9}, (_, i) => [{answer: 9 - i}, '+', i + 1, '=', 10]);
    return shuffleExerciseItems(pairs);
  }
};
