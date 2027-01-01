// 自适应游戏统一调参入口。时间用毫秒，倍率越大压力越高，题数按同一能力独立统计。
// 调整步骤与验收见 docs/adaptive-learning-games.md。配置只读，不写入用户存档。
const GameDifficulty = (() => {
  const durationMs = 120000; // 两款保卫战共用单局上限，暂停不计时。
  const math = Object.freeze({
    firstStreak: 2,          // 10 以内连续独立答对几题后尝试进退位
    window: 5,               // 最近常规题数
    promoteCorrect: 4,       // 后续档位触发挑战的独立答对数
    demoteErrors: 5,         // 窗口内困难数达到阈值才降档
    attempts: 3,             // 含首次挑战，原题订正不计
    crossingEasy: 3,         // 升入进退位档后的简题数
    errorEasy: 2,            // 困难后至少保留的简题数
    crossingMs: 12000,       // 进退位每题保护时长
    crossingRate: 0.7        // 保护期间的压力倍率
  });
  // 词义按单词加权。matchWeight 为 1 时恢复等概率抽取。
  const meaning = Object.freeze({matchWeight: 2});
  const pace = Object.freeze({
    slowMs: 8000, slowRate: 0.5, slowUsesMax: 4, // 星标思考
    readBudgetMs: 20000                         // 全局首读保护
  });
  const eggGuard = Object.freeze({
    durationMs, travelMs: 55000, stopMs: 2000, dangerMs: 8000,
    hpMax: 8, chargeMax: 4
  });

  const starGuard = Object.freeze({
    durationMs, hpMax: 4, repairEvery: 3,
    slowest: 15000, fastest: 6000, speedUpEvery: 5, speedUpMs: 1000, missReliefMs: 2000
  });
  if (starGuard.fastest > starGuard.slowest) throw new RangeError('飞碟最短下落时间不能超过起步时间');
  const optional = ['crossingEasy', 'errorEasy', 'crossingMs', 'slowMs', 'slowUsesMax', 'readBudgetMs', 'stopMs'];
  for (const group of [math, meaning, pace, eggGuard, starGuard]) {
    for (const [name, value] of Object.entries(group)) {
      const valid = name.endsWith('Rate') ? value > 0 && value <= 1 :
        Number.isSafeInteger(value) && value >= (optional.includes(name) ? 0 : 1);
      if (!valid || typeof value !== 'number') throw new RangeError('游戏难度参数无效 ' + name);
    }
  }
  if (Math.max(math.firstStreak, math.promoteCorrect, math.demoteErrors) > math.window ||
      math.promoteCorrect + math.demoteErrors <= math.window) {
    throw new RangeError('口算阈值超出窗口或升降档条件重叠');
  }
  // 连玩只改变下一局的基础节奏，不改变学习档位或本局的思考保护。
  const replay = Object.freeze({
    maxLevel: 4, starStepMs: 1000, eggStepMs: 3000,
    next(level, won) { return Math.max(1, Math.min(this.maxLevel, level + (won ? 1 : -1))); },
    starMs(level) { return Math.max(starGuard.fastest, starGuard.slowest - (level - 1) * this.starStepMs); },
    eggMs(level) { return eggGuard.travelMs - (level - 1) * this.eggStepMs; },
    label(level) { return '再来一局 · 第 ' + level + ' 档'; }
  });
  if (replay.eggMs(replay.maxLevel) <= 0) throw new RangeError('窃蛋龙最高档全程时间必须为正');
  return Object.freeze({math, meaning, pace, eggGuard, starGuard, replay});
})();
