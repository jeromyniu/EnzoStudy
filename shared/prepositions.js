// 场景键也用于复习存档。相同画面供两种问法复用。
const guardPrepScenes = {
  "basketA": "猫在篮内，狗挨篮外",
  "basketB": "狗在篮内，猫挨篮外",
  "tableA": "狗在桌上，猫在桌下",
  "tableB": "猫在桌上，狗在桌下",
  "treeA": "兔在树后，猫在树旁",
  "treeB": "猫在树后，兔在树旁",
  "chairA": "狗在椅旁，猫在椅上",
  "chairB": "猫在椅旁，狗在椅上",
  "lineA": "星在线上方，月在线下方",
  "lineB": "月在线上方，星在线下方",
  "boxesA": "鸭在两箱之间，蛙紧靠箱后",
  "boxesB": "蛙在两箱之间，鸭紧靠箱后",
  "flowersA": "兔在花丛中，猫在花丛旁",
  "flowersB": "猫在花丛中，兔在花丛旁",
  "starsA": "星星围月成圈",
  "starsB": "星星排在月亮上方",
  "ballEnter": "球滚进盒内",
  "ballExit": "球滚出盒子",
  "far": "球滚离盒子",
  "near": "球滚向盒子",
  "gateIn": "鸟穿过门洞",
  "gateOver": "鸟越过门顶",
  "along": "鸭沿岸游",
  "across": "鸭横渡到对岸"
};

// 坐标系 280 × 116。只有固定的绘图指令进入 SVG，不插入题干或用户文本。
function drawGuardPrep(svg, key) {
  svg.replaceChildren();
  if (!key) return;
  const ink = 'blue-900', paper = 'gray-0', gold = 'yellow-500', wood = 'orange-300';
  const group = (x,y,body,scale=1) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
  const path = (d,fill='') => `<path d="${d}" fill="${fill ? 'var(--'+fill+')' : 'none'}"/>`;
  const dot = (x,y,r,c=ink) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--${c})"/>`;
  const rect = (x,y,w,h,c,r=4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="var(--${c})"/>`;
  const star = path('M0-18 6-6 19-4 9 5 12 18 0 12-12 18-9 5-19-4-6-6Z',gold);
  const moon = path('M8-19 A20 20 0 1 0 18 10 Q-8 11 8-19Z','yellow-300');
  const face = dot(-7,-1,1.2)+dot(7,-1,1.2)+path('M-4 6Q0 10 4 6');
  const cat = path('M-19 0V-21L-9-14Q0-17 9-14L19-21V0Q19 17 0 17T-19 0Z',wood)
    + face + path('M-12 4l-11-2M-12 8l-10 3M12 4l11-2M12 8l10 3M0-14v5');
  const dog = rect(-18,-16,36,33,'orange-100',14)
    + path('M-14-14Q-24-22-25 0Q-20 10-14-7ZM14-14Q24-22 25 0Q20 10 14-7Z','orange-700')
    + face + dot(0,3,1.8);
  const rabbit = path('M-13-8Q-22-36-11-34Q-6-34-4-11H4Q6-34 11-34Q22-36 13-8',paper)
    + rect(-18,-13,36,30,paper,14) + face + path('M-10-24l1 5M10-24l-1 5');
  const frog = rect(-20,-10,40,27,'green-300',13)+dot(-11,-10,8,'green-300')
    +dot(11,-10,8,'green-300')+dot(-11,-10,1)+dot(11,-10,1)+path('M-9 4Q0 12 9 4');
  const duck = path('M-18-3Q-8 3-5-3A11 11 0 1 1 14 0Q17 17-1 17Q-18 17-18-3Z',gold)
    + path('M14-9l10 4-10 3Z','orange-400') + dot(8,-10,1)+path('M-10 6q7 7 13 0');
  const swap = key.endsWith('B');
  const pair = (a,b) => swap ? [b,a] : [a,b];
  const box = rect(-25,-17,50,42,wood)+path('M-24-16l10-12h47l-9 12M25 24l9-12v-39l-9 12Z','orange-200')
    + rect(-5,-17,10,15,'yellow-100',1);
  const flower = path('M0 0v21l7-6')+path('M-5-5C-6-16 6-16 5-5C16-9 16 6 6 5C10 16-10 16-6 5C-16 6-16-9-5-5Z','red-300')+dot(0,0,3,gold);
  let art = '', front = '', actor = '', route = '';
  const ground = path('M18 100H262');
  switch (key.replace(/[AB]$/,'')) {
    case 'basket': {
      const [a,b] = pair(cat,dog);
      art = ground+rect(51,34,106,42,'orange-600',21)+group(104,42,a)
        +path('M49 54Q104 68 159 54L148 99H60Z',wood)+path('M59 75Q104 86 149 75M87 63l5 34M121 63l-5 34')
        +group(190,82,b);
      break;
    }
    case 'table': {
      const [a,b] = pair(dog,cat);
      art = ground+rect(73,51,14,49,wood)+rect(193,51,14,49,wood)+rect(61,43,158,12,'orange-400')
        +group(140,25,a)+group(140,82,b);
      break;
    }
    case 'chair': {
      const [a,b] = pair(dog,cat);
      art = ground+rect(96,13,14,87,wood)+rect(156,60,13,40,wood)+rect(96,52,82,13,'orange-400')
        +group(142,34,b)+group(208,82,a);
      break;
    }
    case 'tree': {
      const [a,b] = pair(rabbit,cat);
      art = ground+group(112,72,a)+path('M121 100L128 35H154L161 100Z',wood)
        +path('M107 40Q89 13 124 16Q146-8 161 15Q197 16 180 42Q162 57 140 44Q120 52 107 40Z','green-300')
        +group(193,82,b);
      break;
    }
    case 'line': {
      const [a,b] = pair(star,moon);
      art = path('M40 58H240') + group(140,28,a)+group(140,87,b);
      break;
    }
    case 'boxes': {
      const [a,b] = pair(duck,frog);
      art = ground+group(50,39,b)+group(66,74,box)+group(204,74,box)+group(140,82,a);
      break;
    }
    case 'flowers': {
      const [a,b] = pair(rabbit,cat);
      art = ground+group(62,41,flower)+group(89,15,flower)+group(137,41,flower)+group(101,65,a)
        +group(48,79,flower)+group(76,80,flower)+group(126,80,flower)+group(157,79,flower)+group(203,82,b);
      break;
    }
    case 'stars':
      art = group(140,swap ? 82 : 58,moon) + Array.from({length:6},(_,i) => {
        const a = Math.PI*i/3;
        return group(swap ? 40+i*40 : 140+91*Math.cos(a),swap ? 25 : 58+49*Math.sin(a),star,.54);
      }).join('');
      break;
    case 'ballEnter': case 'ballExit': case 'near': case 'far': {
      const entering = key.startsWith('ball');
      const end = entering ? 224 : 139;
      route = key==='ballEnter' || key==='near' ? `M34 80H${end}` : `M${end} 80H34`;
      actor = dot(0,0,16,'red-500')+path('M-10-4Q-9-9-4-10');
      art = ground+rect(184,33,76,65,'orange-100',1)
        +path('M184 54V33H260V98H184V96H251V42H193V54Z',wood);
      break;
    }
    case 'gateIn': case 'gateOver':
      actor = path('M-19-7Q-10-1-4-6Q9-18 14-4L22 0L14 4Q7 17-10 8Z','blue-300')
        +path('M-3 0L-14-13Q-23 5-4 6','blue-500')+dot(8,-3,1);
      route = key==='gateOver' ? 'M25 79C72 79 71 20 140 20S208 79 255 79' : 'M25 79L255 79';
      art = ground+rect(109,49,17,51,wood)+rect(109,44,64,13,wood);
      front = rect(156,54,17,46,wood);
      break;
    case 'along': case 'across':
      actor = duck;
      route = key==='along' ? 'M52 79H220' : 'M54 85L212 29';
      art = rect(0,0,280,116,'blue-200',0)+rect(-3,-4,286,19,'green-300')+rect(-3,101,286,19,'green-300')
        +path('M22 41q6 5 12 0t12 0M111 28q6 5 12 0t12 0M214 61q6 5 12 0t12 0');
      break;
    default: throw new Error('未绘制的场景 ' + key);
  }
  svg.innerHTML = art + (route ? `<path data-route="" d="${route}" fill="none" stroke-dasharray="5 6"/>
    <g data-start="" opacity=".35">${actor}</g><g data-actor="">${actor}</g>${front}
    <path data-direction="" d="M-6-6L4 0L-6 6" fill="none"/>` : '');
  if (!route) return;
  const line = svg.querySelector('[data-route]'), length = line.getTotalLength();
  function move(node, t) {
    const p = line.getPointAtLength(length*t);
    node.setAttribute('transform', `translate(${p.x} ${p.y})`);
  }
  const start = svg.querySelector('[data-start]'), item = svg.querySelector('[data-actor]');
  const arrow = svg.querySelector('[data-direction]');
  move(start,0);
  const mid = line.getPointAtLength(length*.5), next = line.getPointAtLength(length*.51);
  arrow.setAttribute('transform',`translate(${mid.x} ${mid.y}) rotate(${Math.atan2(next.y-mid.y,next.x-mid.x)*180/Math.PI})`);
  return fraction => {
    move(item,fraction);
    for (const node of [start,arrow,line]) node.style.display = fraction===1 ? '' : 'none';
  };
}
