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
    return [
      {
        equation: `${first} + ${second} = ？`,
        message: `十格里有 ${first} 个绿点。要从下面的 ${second} 个蓝点里搬几个，才能把十格填满？`,
        action: '搬进空格',
        move: needed
      },
      {
        equation: `${first} + ${second} = 10 + ${rest} = ？`,
        message: `从 ${second} 个蓝点里搬了 ${needed} 个，${first} + ${needed} = 10。下面还剩 ${rest} 个，10 加 ${rest} 等于几？`,
        action: '看答案'
      },
      {
        equation: `${first} + ${second} = (${first} + ${needed}) + ${rest} = ${first + second}`,
        message: `把 ${second} 分成 ${needed} 和 ${rest}。先用 ${needed} 凑成 10，再加剩下的 ${rest}。`
      }
    ];
  }
};
