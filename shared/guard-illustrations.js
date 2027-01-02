// 识字进阶图。沿用空间题图的轮廓和色板，田用田垄代替容易误认成稻谷的单株图标。
function guardIllustration(letter, advanced = false) {
  const path = (d, color) => `<path d="${d}" fill="${color ? 'var(--' + color + ')' : 'none'}"/>`;
  const dot = (x,y,r,color='blue-900') => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--${color})"/>`;
  const white = 'gray-0', gold = 'yellow-500', wood = 'orange-300', leaf = 'green-300';
  let art;
  switch (letter) {
    case '马路':
      art = path('M-22 20L-6-16H6L22 20Z','gray-400')
        + path('M0-13v4M0-5v7M0 7v10')
        + path('M-19-2V-9M19-2V-9') + dot(-19,-13,6,leaf) + dot(19,-13,6,leaf);
      break;
    case '树叶':
      art = path('M-15 14Q-24-13 20-20Q20 18-15 14Z',leaf)
        + path('M-22 21L12-12M-9 8V-3M-9 8L3 7M1-2V-10M1-2L11-3');
      break;
    case '鸭梨':
      art = path('M-4-10Q-4-17 3-21') + path('M-3-15Q-8-23-19-20Q-15-12-3-15Z',leaf)
        + path('M-4-12Q0-16 5-12L10-5C25 6 16 20 1 20C-17 20-21 7-13-3L-7-8L-11-12Z',gold)
        + dot(-7,6,1,wood)+dot(-2,11,1,wood)+dot(6,8,1,wood);
      break;
    case '冰棍':
      art = path('M-3 7v11a3 3 0 0 0 6 0V7Z',wood)
        + path('M-13 8V-8a13 13 0 0 1 26 0V8Q13 11 10 11H-10Q-13 11-13 8Z','orange-400')
        + path('M-5-11V3M5-11V3');
      break;
    case '南瓜':
      art = path('M-4-9Q-3-16-9-20L-3-21Q4-20 4-9Z',leaf)
        + path('M0-12C-28-23-32 22-9 17Q0 21 9 17C32 22 28-23 0-12Z','orange-400')
        + path('M0-12C-13-15-17 13-6 18M0-12C13-15 17 13 6 18M0-12Q-3 3 0 18');
      break;
    case '小桥':
    case '桥':
      art = path('M-25 16q6-4 12 0t12 0 12 0 12 0M-10 21q5-3 10 0t10 0')
        + path('M-24 0Q0-13 24 0V12H15C12-4-12-4-15 12H-24Z',wood)
        + path('M-24 0v-9Q0-22 24-9V0M-12-14v9M0-16v9M12-14v9');
      break;
    case '一': case '二': case '三': case '四': case '五':
    case '六': case '七': case '八': case '九': case '十': {
      // 每行至多五颗珠子，第二行从左起接着数。
      const n = '一二三四五六七八九十'.indexOf(letter) + 1;
      art = path('M-26-16H26V16H-26Z',white);
      for (let i=0; i<n; i++) {
        const x = n<=5 ? (i-(n-1)/2)*10 : i%5*10-20;
        art += dot(x,n<=5?0:i<5?-7:7,4,gold);
      }
      break;
    }
    case '上': case '下': case '左': case '右':
      art = '<g transform="rotate(' + '上右下左'.indexOf(letter)*90 + ')">'
        + path('M0-21L19-2H8V19H-8V-2H-19Z','blue-200') + '</g>';
      break;
    case '桌':
    case '桌子':
      art = path('M-20-5V19H-15V-5M20-5V19H15V-5M-13-12V9H-9V-12M13-12V9H9V-12',wood)
        + path('M-25-5L-16-16H16L25-5V0H-25ZM-25-5H25',wood);
      break;
    case '莲':
    case '荷花':
      art = path('M0 7V19M-20 18Q-6 8 21 16Q6 23-20 18Z',leaf)
        + path('M0 9Q-16-2 0-21Q16-2 0 9Z','orange-100')
        + path('M0 9Q-19 9-19-14Q-3-10 0 9Q3-10 19-14Q19 9 0 9Z','orange-300')
        + path('M0 9Q-15 14-25-3Q-9-4 0 9Q9-4 25-3Q15 14 0 9Z','orange-100');
      break;
    case '头':
      art = path('M-16-3C-25-8-23 7-15 6C-10 23 10 23 15 6C23 7 25-8 16-3Q14-19 0-19Q-14-19-16-3Z','orange-100')
        + path('M-17-3Q-23-20 0-21Q19-21 17-3L5-11Q-4-4-17-3Z','blue-900')
        + dot(-7,1,1.4)+dot(7,1,1.4)+path('M-4 9Q0 12 4 9');
      break;
    case '尾':
    case '尾巴':
      art = path('M-18 19C-3-5 12 8 7-14C5-26 22-20 22-5Q22 17-18 19Z','orange-400')
        + path('M7-14C5-26 22-20 22-5L16-8 13-3 9-6Z',white);
      break;
    case '爪':
      art = path('M-17 13Q-17 8-11 6Q-4-7 4 0Q8 3 12 7Q24 19 8 19Q0 15-8 19Q-17 21-17 13Z',wood)
        + dot(-18,0,4,wood)+dot(-7,-9,5,wood)+dot(7,-9,5,wood)+dot(18,0,4,wood)
        + path('M-21-6l-1-4M-9-16l-1-4M9-16l1-4M21-6l1-4');
      break;
    case '翅膀':
      art = path('M-20 12Q-21-3-7-6L24-19Q23-9 13-5L22-8Q19 0 9 2L16 1Q11 12 1 12L-12 15Q-17 16-20 12Z',white)
        + path('M-11 1Q-1 2 13-5M-13 7L9 2');
      break;
    case '水果':
      art = path('M-24-6Q-23-18-9-13L1-15Q11-9 1 4H-19ZM-9-12L-12-20','orange-400')
        + dot(13,-3,11,gold)+path('M11-13Q12-21 21-18Q19-12 11-13Z',leaf)
        + path('M-25 1H25Q18 21 0 20Q-18 21-25 1Z','blue-200');
      break;
    case '萝卜':
      art = path('M4-6Q-6-25 8-18L10-11Q14-25 22-19L16-11Q29-11 22-5L10-2Z',leaf)
        + path('M-22 20Q-16 14-16 10C-19-4-2-18 8-7C20 4 1 17-12 14ZM-11 0L-7 4M-2 8L1 11',white);
      break;
    case '竹叶':
      art = path('M-21 20L15-20M-13 11Q-19-6-9-19Q-4-7-13 11ZM-10 9Q4 4 19 12Q5 17-10 9ZM1-4Q14-14 25-10Q17-2 1-4Z',leaf);
      break;
    case '荷叶':
      art = path('M0-3Q5 9 1 21')
        + path('M-7 9C-31 8-35-19 0-18C34-19 33 8 7 9L0-4ZM0-4L-15-9M0-4L0-14M0-4L15-9M0-4L17 2M0-4L-17 2',leaf);
      break;
    case '瓶子':
      art = path('M-6-15V-10C-6-5-13-6-13 1V16Q-13 20-9 20H9Q13 20 13 16V1C13-6 6-5 6-10V-15Z','blue-200')
        + path('M-7-20H7V-15H-7Z',gold)+path('M-7 3V13');
      break;
    case '站': case '坐': {
      const sitting = letter === '坐';
      const x = sitting ? -11 : 10, y = sitting ? -13 : -15;
      art = path('M-21-6V20M-1 9V20') + path('M-21 5H-1V9H-21Z',wood)
        + '<g transform="translate('+x+' '+y+')">'
        + path(sitting ? 'M-2 17H11V32H16' : 'M-2 18L-4 34H1M3 18L6 34H11')
        + path('M-5 18V10Q-5 6 0 6Q5 6 5 10V18Z','blue-200')
        + path(sitting ? 'M0 10L4 15H10' : 'M0 10L3 18')
        + dot(0,0,6,'orange-100')+dot(3,0,.6)+'</g>';
      break;
    }
    case '大': case '小':
      art = path('M-24 18H24') + (letter==='大' ? dot(0,0,18,gold) : dot(0,11,7,gold));
      break;
    case '开': case '关':
      art = path('M-21 18H21M-14 18V-19H14V18','blue-200')
        + (letter==='开'
          ? path('M-14-19L-24-13V21L-14 18Z',wood)+dot(-21,3,1)
          : path('M-14-19H14V18H-14Z',wood)+dot(9,1,1.6));
      break;
    case '内': case '外':
      art = path('M-24-15H6V15H-24Z','blue-200')+dot(letter==='内'?-9:18,0,7,gold);
      break;
    case '多': case '少':
      art = path('M-24-18H24V18H-24Z',white);
      for (let i=0;i<(letter==='多'?12:2);i++) {
        art += dot(letter==='多'?i%4*11-16.5:i*12-6,letter==='多'?Math.floor(i/4)*11-11:0,4,leaf);
      }
      break;
    case '长': case '短': {
      const end = letter==='长' ? 16 : -6;
      art = path('M-23-6H'+end+'l9 6-9 6H-23Z',gold)
        + path('M-17-6V6M'+end+'-6V6M-23 0H'+end);
      break;
    }
    case '进': case '出': {
      const entering = letter==='进';
      art = path('M-24 19H24M1 19V-18H24V19','blue-200')
        + '<g transform="translate('+(entering?-12:12)+' 0)">'
        + dot(0,-2,4,'orange-100')+path('M0 2V10L-5 18M0 10L5 18M-6 8L0 4 6 8')+'</g>'
        + '<g transform="scale('+(entering?1:-1)+' 1)">'
        + path('M-12-16H6V-21L17-13 6-5V-10H-12Z',gold)+'</g>';
      break;
    }
    case '读': case '写':
      art = dot(0,-9,11,'orange-100')+dot(-4,-7,.8)+dot(4,-7,.8)
        + path('M-15 18Q-16 2 0 2Q16 2 15 18Z','blue-200')
        + (letter==='读'
          ? path('M0 3Q-9-2-21 0V15Q-11 14 0 20Q11 14 21 15V0Q9-2 0 3V20Z',leaf)
            + dot(-20,9,3,wood)+dot(20,9,3,wood)
          : path('M-25 19H25M-13 18L-7 9H14L20 18Z',white)
            + path('M3 15L6 8 19-9 24-5 10 12Z',gold)
            + dot(-12,12,4,wood)+dot(11,8,4,wood));
      break;
    case '鸦':
    case '乌鸦':
      art = path('M-6 11v7h5M6 10v8h5')
        + path('M9-14L26-8 10-6Z','gray-400')
        + path('M-4-8C-3-23 16-23 16-10L12-4C17 9 7 15-6 12L-24 15-17 5Z','blue-900')
        + path('M3-2Q-10-9-20 9Q-5 11 3-2Z','gray-400')
        + dot(8,-12,4,white)+dot(9,-12,1);
      break;
    case '积木':
      art = path('M-24-5L-12-20 0-5Z','orange-400')
        + path('M-22-5H-2V14H-22Z',gold)
        + path('M-22 5H-2')
        + path('M3 0L18-6 25 10 10 16Z','blue-200')
        + dot(12,5,2,white);
      break;
    case '橡皮':
      art = path('M-23 3L6-17 23-9V2L-6 21-23 13Z','orange-100')
        + path('M-23 3L6-17 23-9-6 11Z',white)
        + path('M-14-3L1-14 18-6V5L3 15V5Z','blue-200')
        + path('M3 5L18-6M-6 11V21M-24 19h4M-15 21h2');
      break;
    case '云':
      art = path('M-15 11a9 9 0 0 1-1-18A12 12 0 0 1 7-9Q17-12 17-3A7 7 0 0 1 16 11Z',white)
        + path('M-15 6h18');
      break;
    case '星':
      art = path('M0-21 6-7 22-6 10 5 14 20 0 12-14 20-10 5-22-6-6-7Z',gold)
        + path('M-5-2 0-4 2-10');
      break;
    case '羊':
      art = path('M-15 11Q-25 4-18-6Q-19-17-9-16Q0-24 8-16Q19-18 18-7Q25 0 16 11Z',white)
        + path('M-11-4Q-28-9-22 1Q-18 7-10 3M11-4Q28-9 22 1Q18 7 10 3',wood)
        + path('M-12-6Q-16 19 0 19T12-6L6-5 0-9-6-5Z','orange-100')
        + dot(-6,3,1)+dot(6,3,1)+path('M-3 10l3 2 3-2');
      break;
    case '鸭':
      art = path('M-18-3Q-8 3-5-3A11 11 0 1 1 14 0Q17 17-1 17Q-18 17-18-3Z',gold)
        + path('M14-9l10 4-10 3Z','orange-400') + dot(8,-10,1)+path('M-10 6q7 7 13 0');
      break;
    case '脚':
      art = path('M-10-20H5V-5Q6 3 16 6Q25 10 20 15Q16 19 3 15Q-4 13-11 16Q-22 17-16 4Q-10-6-10-20Z','orange-100')
        + path('M-9 0q4 4 6 0M14 7q4 3 1 6');
      break;
    case '牙':
      art = path('M0-15C-23-27-19-5-14 2Q-9 23-5 18Q0-3 5 18Q9 23 14 2C19-5 23-27 0-15Z',white)
        + path('M-11-7q0-5 5-4M0-15l5 3');
      break;
    case '竹':
      art = path('M-12 20V-20H-5V20ZM1 20L6-16H13L8 20Z',leaf)
        + path('M-13-9h9M-13 6h9M4-4h9M1 10h9')
        + path('M-12-8Q-22-7-23-18Q-15-16-12-8M12-4Q17-14 23-12Q21-4 12-4M10 9Q14 0 23 3Q18 10 10 9',leaf);
      break;
    case '日':
      art = dot(0,0,12,gold)+path('M0-21v4M0 17v4M-21 0h4M17 0h4M-15-15l3 3M12 12l3 3M-15 15l3-3M12-12l3-3');
      break;
    case '门':
      art = path('M-16 20V-20H16V20Z',wood)+path('M-11 20V-15H11V20M-6-10H6V-3H-6Z','orange-100')+dot(6,5,2,gold);
      break;
    case '石':
      art = path('M-22 7L-15-9-3-16 11-12 22 5 18 13-8 16-20 13Z','gray-400')
        + path('M-15-9-4-3 11-12M-4-3-8 16M-4-3 9 7 22 5');
      break;
    case '田':
      // 两种田景分别用近处秧苗和远山水田，避免只靠颜色区分。
      art = (advanced
        ? path('M-26-5L-12-19 0-9 11-17 26-5Z',leaf) + dot(0,-15,4,gold)
        : path('M-26-4Q-14-13 0-6Q15-15 26-4Z',leaf))
        + path('M-26-4H26V18H-26Z',advanced ? 'blue-200' : 'green-300')
        + path('M-7-4-15 18M7-4 15 18M-26 5H26')
        + path('M0 14Q-1 5-7 4Q-3 3 0 8Q3 0 8 1Q2 7 0 14ZM-18 2Q-18-6-24-9Q-20-10-18-6Q-15-13-11-12Q-16-8-18 2ZM19 2Q18-5 13-7Q17-8 19-5Q21-12 25-11Q21-6 19 2Z','green-600');
      break;
    case '木':
      art = path('M-19-5L9-17C23-20 28 4 16 7L-12 18Z',wood)
        + path('M-19-5C-7-10 1 14-12 18C-23 21-29 0-19-5Z','orange-100')
        + path('M-17 2q-4 8 3 9q4-2 0-6M-4-4l12-5M1 7l16-7');
      break;
    default: return '';
  }
  return `<svg viewBox="-28 -23 56 46" width="1.2em" height="1em" stroke="var(--blue-900)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${art}</svg>`;
}
