// 纯时间模型：24 小时秒数 T 的归一化、三针角度、拨针换算、时段词与读数文本。
// 只做数值换算，不访问 DOM，供钟面、时间带和后续练习页共用。
const ClockCore = (() => {
  const DAY = 86400;
  const HALF_DAY = 43200;
  const HOUR = 3600;
  const MINUTE = 60;
  const MAGNET_DEGREES = 6;

  function normalize(seconds) {
    const value = Number(seconds);
    if (!Number.isFinite(value)) return 0;
    return ((value % DAY) + DAY) % DAY;
  }

  // 读数取整时容忍浮点误差，避免 07:15:00 因 90.0000001° 显示成 7:14:59。
  function wholeSeconds(seconds) {
    return (Math.floor(normalize(seconds) + 1e-6) % DAY + DAY) % DAY;
  }

  function split(seconds) {
    const total = wholeSeconds(seconds);
    const hour24 = Math.floor(total / HOUR);
    return {
      hour24,
      hour12: (hour24 % 12) || 12,
      minute: Math.floor(total / MINUTE) % 60,
      second: total % 60
    };
  }

  function angles(seconds) {
    const value = normalize(seconds);
    return {
      hour: (value % HALF_DAY) / HALF_DAY * 360,
      minute: (value % HOUR) / HOUR * 360,
      second: (value % MINUTE) / MINUTE * 360
    };
  }

  // 00:00:00 起按 6、9、11、13、18 时划分时段；零点整单独叫「午夜」。
  function period(seconds) {
    const total = wholeSeconds(seconds);
    if (total === 0) return '午夜';
    const hour = Math.floor(total / HOUR);
    if (hour < 6) return '凌晨';
    if (hour < 9) return '早上';
    if (hour < 11) return '上午';
    if (hour < 13) return '中午';
    if (hour < 18) return '下午';
    return '晚上';
  }

  function isDay(seconds) {
    const total = wholeSeconds(seconds);
    return total >= 6 * HOUR && total < 18 * HOUR;
  }

  function describe(seconds) {
    const total = wholeSeconds(seconds);
    const time = split(total);
    const name = period(total);
    const parts = [`${time.hour12} 时`];
    if (time.minute) parts.push(`${time.minute} 分`);
    if (time.second) parts.push(`${time.second} 秒`);
    return `${name} ${parts.join(' ')}`;
  }

  // 分针拖动：360° 对应 3600 秒，1° = 10 秒。
  function rotateMinute(seconds, deltaDeg) {
    return normalize(normalize(seconds) + deltaDeg * 10);
  }

  // 秒针拖动：360° 对应 60 秒，1° = 1/6 秒。
  function rotateSecond(seconds, deltaDeg) {
    return normalize(normalize(seconds) + deltaDeg / 6);
  }

  // 分针靠近 12（角度距 0°/360° 不超过 6°）时吸附到最近整点；只做换算，不持有手势状态。
  function magnetMinute(seconds) {
    const value = normalize(seconds);
    const minuteAngle = angles(value).minute;
    const distance = Math.min(minuteAngle, 360 - minuteAngle);
    if (distance > MAGNET_DEGREES + 1e-9) return value;
    return normalize(Math.round(value / HOUR) * HOUR);
  }

  // 时针松手：累计角度换算成秒（1° = 120 秒）后四舍五入到最近整点。
  function snapHour(seconds, accumDeg) {
    return normalize(Math.round((normalize(seconds) + accumDeg * 120) / HOUR) * HOUR);
  }

  // 环形时间盘角度：从起点（默认 06:00）顺时针到当前秒数的角度 0–360°。
  function ringAngle(seconds, start = 6 * HOUR) {
    const relative = ((normalize(seconds) - normalize(start)) % DAY + DAY) % DAY;
    return relative / DAY * 360;
  }

  // 把事件图标排到环形时间盘上，并避免时间相近的图标重叠。
  // 默认放在半径 39% 的活动主环；若与已放置图标的像素距离小于 minGap（默认 46px = 44px 按钮 + 2px 间隙），
  // 退到内圈 9.5%（内环内部）、圆心 0%；换道的图标 linked=true，页卡据此画引线指向主环。
  function layoutRingMarkers(items, options = {}) {
    const size = options.size > 0 ? options.size : 250;
    const base = options.base ?? 39;
    const lanes = options.lanes ?? [base, 9.5, 0];
    const minGap = options.minGap ?? 46;
    const start = options.start ?? 6 * HOUR;
    const placed = [];
    return items.map(item => {
      const degrees = ringAngle(item.at, start);
      const radians = degrees * Math.PI / 180;
      const sin = Math.sin(radians);
      const cos = Math.cos(radians);
      let radius = lanes[0];
      let lane = 0;
      for (let index = 0; index < lanes.length; index++) {
        const candidate = lanes[index];
        const px = sin * candidate / 100 * size;
        const py = -cos * candidate / 100 * size;
        const fits = placed.every(other => Math.hypot(px - other.px, py - other.py) >= minGap);
        radius = candidate;
        lane = index;
        if (fits) break;
      }
      const px = sin * radius / 100 * size;
      const py = -cos * radius / 100 * size;
      placed.push({px, py});
      return {
        id: item.id,
        angleDeg: degrees,
        radius,
        lane,
        linked: lane > 0,
        x: 50 + sin * radius,
        y: 50 - cos * radius,
        baseX: 50 + sin * base,
        baseY: 50 - cos * base
      };
    });
  }

  function snapToStep(seconds, step = HOUR, origin = 0) {
    if (!(step > 0)) return normalize(seconds);
    return normalize(origin + Math.round((normalize(seconds) - origin) / step) * step);
  }

  return {
    DAY, HALF_DAY, HOUR, MINUTE,
    normalize, split, angles, period, isDay, describe,
    rotateMinute, rotateSecond, magnetMinute, snapHour, ringAngle, layoutRingMarkers, snapToStep
  };
})();
