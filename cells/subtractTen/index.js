registerSlides('subtractTen', {
    title:'跨十减法',
    slides:[
      ['一共有 13 个点，要拿走 5 个。先把框外 3 个拿走，还要拿走几个？', lectureDots(10,10,0,true) + lectureDots(3,0,3), '13 − 5 = □', '拿走框外 3 个'],
      ['拿走 3 个后正好剩 10 个。总共要拿 5 个，还要从框里拿走 2 个。', lectureDots(10,10,0,true), '13 − 3 = 10', '再拿走 2 个'],
      ['先拿走 3 个，再拿走 2 个，一共拿走 5 个。框里还剩 8 个。', lectureDots(10,8,0,true), '13 − 5 = 10 − 2 = 8']
    ]
  });
