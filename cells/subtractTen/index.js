cellContent.subtractTen = {
  examples: makeCrossTenProblems,
  algorithms: [
    {
      id: 'ones',
      label: '先算个位',
      steps({outside: extra, take: subtract}) {
        const rest = subtract - extra;
        return [
          {
            equation: `${10 + extra} − ${subtract} = ？`,
            message: `一共有 ${10 + extra} 个圆点。要拿走 ${subtract} 个，先拿走框外的几个，就会剩下 10 个？`,
            action: left => left === extra ? `先拿走 ${extra} 个` : `再拿走 ${left} 个`,
            move: extra,
            from: 'outside'
          },
          {
            equation: `${10 + extra} − ${subtract} = 10 − ${rest} = ？`,
            message: `拿走 ${extra} 个后，正好剩 10 个。一共要拿走 ${subtract} 个，还要拿走几个？`,
            action: left => `再拿走 ${left} 个`,
            move: rest,
            from: 'frame'
          },
          {
            equation: `${10 + extra} − ${subtract} = 10 − ${rest} = ${10 - rest}`,
            message: `把 ${subtract} 分成 ${extra} 和 ${rest}。先拿走 ${extra} 个减到 10，再拿走 ${rest} 个，还剩 ${10 - rest} 个。`
          }
        ];
      }
    },
    {
      id: 'break-ten',
      label: '先拆十',
      steps({outside: extra, take: subtract}) {
        const total = 10 + extra;
        const remain = 10 - subtract;
        return [
          {
            equation: `${total} − ${subtract} = ？`,
            message: `一共有 ${total} 个圆点，十格框里正好有 10 个。要拿走 ${subtract} 个，先从十格框里拿走几个？`,
            action: left => left === subtract ? `从十格框拿走 ${subtract} 个` : `再拿走 ${left} 个`,
            move: subtract,
            from: 'frame'
          },
          {
            equation: `${total} − ${subtract} = ${remain} + ${extra} = ？`,
            message: `十格框里还剩 ${remain} 个，框外还有 ${extra} 个，合起来是几个？`,
            action: '看答案'
          },
          {
            equation: `${total} − ${subtract} = ${remain} + ${extra} = ${remain + extra}`,
            message: `把 ${total} 分成 10 和 ${extra}。先算 10 − ${subtract} = ${remain}，再加上框外的 ${extra} 个，还剩 ${remain + extra} 个。`
          }
        ];
      }
    }
  ]
};
