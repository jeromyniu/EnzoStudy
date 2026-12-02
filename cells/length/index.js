registerSlides('length', {
    title:'比长度',
    slides:[
      ['两条纸条从同一个地方开始。用一样大的方块一格一格量，猜猜下面这条长几个方块？', lectureLabel('上面的纸条',lectureBlocks(4)) + lectureLabel('下面的纸条',lectureBlocks(6)), '上面 4 格，下面 6 格', '比一比'],
      ['前 4 格一样长。下面多出来 2 格，所以它长 2 个方块。', lectureBlocks(4) + lectureBlocks(6,2), '6 − 4 = 2']
    ]
  });
