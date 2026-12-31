// 每艘飞碟用自己的入场年龄计算路程和落地时间。等待入场、暂停、重试不重置保护。
function guardFlight(baseMs, crossing, challenge, {math,pace} = GameDifficulty) {
  const crossEnd = crossing ? math.crossingMs : 0;
  const starEnd = challenge ? pace.slowMs : 0;
  const first = Math.min(crossEnd,starEnd);
  const last = Math.max(crossEnd,starEnd);
  const firstRate = Math.min(math.crossingRate,pace.slowRate);
  const lastRate = crossEnd > starEnd ? math.crossingRate : pace.slowRate;
  const middle = first * firstRate;
  const end = middle + (last-first) * lastRate;
  const duration = baseMs <= middle ? baseMs / firstRate
    : baseMs <= end ? first + (baseMs-middle) / lastRate : last + (baseMs-end);
  function fraction(age) {
    const distance = age <= first ? age * firstRate
      : age <= last ? middle + (age-first) * lastRate : end + (age-last);
    return Math.max(0, Math.min(1,distance / baseMs));
  }
  return {duration, fraction};
}
