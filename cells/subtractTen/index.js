cellContent.subtractTen = {
  examples: makeCrossTenProblems,
  steps({outside: extra, take: subtract}) {
    const rest = subtract - extra;
    return [
      {
        equation: `${10 + extra} − ${subtract} = ？`,
        message: `一共有 ${10 + extra} 个圆点。要拿走 ${subtract} 个，先拿走框外的几个，就会剩下 10 个？`,
        action: left => left === extra ? `先拿走 ${extra} 个` : `再拿走 ${left} 个`,
        move: extra
      },
      {
        equation: `${10 + extra} − ${subtract} = 10 − ${rest} = ？`,
        message: `拿走 ${extra} 个后，正好剩 10 个。一共要拿走 ${subtract} 个，还要拿走几个？`,
        action: left => `再拿走 ${left} 个`,
        move: rest
      },
      {
        equation: `${10 + extra} − ${subtract} = 10 − ${rest} = ${10 - rest}`,
        message: `把 ${subtract} 分成 ${extra} 和 ${rest}。先拿走 ${extra} 个减到 10，再拿走 ${rest} 个，还剩 ${10 - rest} 个。`
      }
    ];
  }
};
