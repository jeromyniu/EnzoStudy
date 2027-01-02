// 识字进阶图。沿用空间题图的轮廓和色板，田用田垄代替容易误认成稻谷的单株图标。
function guardIllustration(letter, advanced = false) {
  const path = (d, color) => `<path d="${d}" fill="${color ? 'var(--' + color + ')' : 'none'}"/>`;
  const dot = (x,y,r,color='blue-900') => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--${color})"/>`;
  const white = 'gray-0', gold = 'yellow-500', wood = 'orange-300', leaf = 'green-300';
  let art;
  switch (letter) {
    case '桥':
      art = path('M-25 16q6-4 12 0t12 0 12 0 12 0M-10 21q5-3 10 0t10 0')
        + path('M-24 0Q0-13 24 0V12H15C12-4-12-4-15 12H-24Z',wood)
        + path('M-24 0v-9Q0-22 24-9V0M-12-14v9M0-16v9M12-14v9');
      break;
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
