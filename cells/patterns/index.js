registerSlides('patterns', {
    title:'找重复规律',
    questions:[
      ['红','蓝'], ['绿','黄'], ['圆形','三角形'],
      ['红','红','蓝'], ['蓝','黄','黄'], ['绿','蓝','绿'],
      ['圆形','圆形','方形'], ['三角形','方形','方形'],
      ['黄','绿','蓝'], ['圆形','三角形','方形'],
      ['红','红','蓝','蓝'], ['方形','圆形','三角形','圆形']
    ].map((unit, index) => {
      const symbols = {红:'🔴', 蓝:'🔵', 绿:'🟢', 黄:'🟡', 圆形:'●', 三角形:'▲', 方形:'■'};
      const shown = index % unit.length;
      const sequence = [...unit, ...unit, ...unit.slice(0, shown)];
      const answer = unit[shown];
      const diagram = items => '<div class="lesson-row" aria-label="' + items.join('、') +
        '"><span aria-hidden="true">' + items.map(item => symbols[item] || item).join(' ') + '</span></div>';
      return [
        ['仔细看看前面的图案，猜猜空格里应该填什么。', diagram([...sequence,'□']), '下一个是？', '看答案'],
        ['下一个是「' + answer + '」。反复出现的一组是「' + unit.join('、') + '」。',
          diagram([...sequence, answer]), '重复的一组：' + unit.join('、')]
      ];
    })
  });
