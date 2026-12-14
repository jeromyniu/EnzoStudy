cellContent.commutativePractice = {
  maxAnswer: 20,
  scoreBy: 'question',
  colorOnly: true,
  questions() {
    const pairs = [];
    for (let first = 1; first < 9; first++) {
      for (let second = first + 1; second <= 9; second++) {
        pairs.push([first, second]);
      }
    }

    const blankCounts = shuffleExerciseItems([2, 2, 2, 2, 2, 3, 3, 3, 3, 3]);
    return shuffleExerciseItems(pairs).slice(0, blankCounts.length).map(([a, b], index) => {
      const [left, right] = Math.random() < 0.5 ? [a, b] : [b, a];
      const values = [left, right, right, left, left + right];
      // 保留两个不同的已知数，保证两个加数和总和都能推出。
      const positions = shuffleExerciseItems([0, 1, 2, 3, 4]);
      const first = positions.shift();
      const second = positions.find(i => values[i] !== values[first]);
      const visible = [first, second];
      if (blankCounts[index] === 2) visible.push(positions.find(i => i !== second));
      const terms = values.map((value, i) => visible.includes(i) ? value : {answer: value});
      return [terms[0], '+', terms[1], '=', terms[2], '+', terms[3], '=', terms[4]];
    });
  }
};
