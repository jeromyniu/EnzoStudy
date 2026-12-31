cellContent.makeTen = {
  examples() {
    const problems = [];
    for (let first = 6; first <= 9; first++) {
      for (let second = 11 - first; second <= 5; second++) {
        problems.push({inside: first, outside: second});
      }
    }
    return problems;
  },
  steps({inside: first, outside: second}) {
    const needed = 10 - first;
    const rest = second - needed;
    const inside = text => ({inside: text});
    const outside = text => ({outside: text});
    const position = {position: true};
    const sum = [inside(first), ' + ', outside(second), ' = '];
    return [
      {
        equation: [...sum, '？'],
        message: ['十格里有 ', inside(`${first} 个绿点`), '。要从', position, '的 ',
          outside(`${second} 个蓝点`), '里搬几个，才能把十格填满？'],
        action: '搬进空格',
        move: needed
      },
      {
        equation: [...sum, `10 + ${rest} = ？`],
        message: ['从 ', outside(`${second} 个蓝点`), `里搬了 ${needed} 个，${first} + ${needed} = 10。`,
          position, `还剩 ${rest} 个，10 加 ${rest} 等于几？`],
        action: '看答案'
      },
      {
        equation: [...sum, `(${first} + ${needed}) + ${rest} = ${first + second}`],
        message: `把 ${second} 分成 ${needed} 和 ${rest}。先用 ${needed} 凑成 10，再加剩下的 ${rest}。`
      }
    ];
  }
};
