cellContent.arithmeticCrossword = {
  levelCount: arithmeticCrosswordLayouts.length,
  maxNumber: arithmeticCrosswordMax,
  makeBoard: makeArithmeticCrossword,
  checkBoard(level, values) {
    return arithmeticCrosswordEquations[level].map(({left, right, sum, equals, vertical}) => ({
      equals,
      vertical,
      correct: Number(values[left]) + Number(values[right]) === Number(values[sum])
    }));
  }
};
