registerSlides('placeValue', {
    title:'认识十位和个位',
    slides:[
      ['这里有 13 个圆点。把 10 个放进十格框，框外还剩几个？', lectureDots(13,13), '13 个圆点', '圈出一组十'],
      ['一满框是 1 个十，框外有 3 个一。写 13 时，左边的 1 表示 1 个十，右边的 3 表示 3 个一。', lectureLabel('十位 · 1 个十',lectureDots(10,10,0,true)) + lectureLabel('个位 · 3 个一',lectureDots(3,0,3)), '13 = 10 + 3']
    ]
  });
