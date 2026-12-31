// 恐龙蛋保卫战战斗模型：单一时钟、连续路程、停步/半速/首读保护/护盾/换波。无定时器、音频和随机数，可在 Node 中回放。
const EggGuardBattle = (() => {
  'use strict';
  const EPS = 1e-7;
  const DEFAULTS = Object.freeze({
    durationMs: 180000, travelMs: 55000, stopMs: 2000, readBudgetMs: 20000,
    dangerMs: 8000, hpMax: 8, slowMs: 8000, slowUsesMax: 4, chargeMax: 4, segments: 7
  });
  const NORMAL_SPEED = 14; // 距离单位 / 毫秒
  const SLOW_SPEED = 7;
  const DEFAULT_PARAMS = {
    durationMs: DEFAULTS.durationMs, travelMs: DEFAULTS.travelMs, stopMs: DEFAULTS.stopMs,
    readBudgetMs: DEFAULTS.readBudgetMs, dangerMs: DEFAULTS.dangerMs, hpMax: DEFAULTS.hpMax,
    slowMs: DEFAULTS.slowMs, slowUsesMax: DEFAULTS.slowUsesMax, chargeMax: DEFAULTS.chargeMax,
    segments: DEFAULTS.segments
  };

  function resolveParams(options = {}) {
    const params = {...DEFAULT_PARAMS, ...options};
    params.totalUnits = params.travelMs * NORMAL_SPEED;
    params.segmentUnits = params.travelMs * 2; // 全程均分 7 段；变更全程时长时同步重算
    return params;
  }

  function initial(options = {}) {
    const params = resolveParams(options);
    return {
      params,
      elapsedMs: 0, wave: 1, hp: params.hpMax, distance: 0,
      stopMs: 0, dangerMs: null, charge: 0, shield: false, combo: 0,
      slowUses: 0, slowMs: 0, slowQid: null,
      reading: false, readQid: null, readId: null, readBudgetMs: params.readBudgetMs,
      phase: 'playing'
    };
  }

  function clone(state) {
    return {...state, params: state.params};
  }

  function endSlow(state, qid, effects) {
    if (state.slowMs > EPS && (qid == null || state.slowQid === qid)) {
      state.slowMs = 0;
      state.slowQid = null;
      effects.push({type: 'slowEnd', at: state.elapsedMs});
    }
  }

  function fireBoundary(state, effects) {
    if (state.phase !== 'playing') return;
    const params = state.params;
    const at = state.elapsedMs;
    // 1. 抵达巢边：有盾自动消耗并退 3 段，无盾进入抢蛋。
    if (state.dangerMs === null && state.distance >= params.totalUnits - 1e-5) {
      state.distance = params.totalUnits;
      if (state.shield) {
        state.shield = false;
        state.charge = 0;
        state.distance = 4 * params.segmentUnits;
        effects.push({type: 'shieldUsed', at, p: 4});
      } else {
        state.dangerMs = params.dangerMs;
        effects.push({type: 'danger', at});
      }
    }
    // 2. 180 秒到达判胜；3. 抢蛋倒计时耗尽判败（两者同刻算胜）。
    if (state.phase === 'playing' && state.elapsedMs >= params.durationMs - EPS) {
      state.phase = 'won';
      effects.push({type: 'win', at});
      return;
    }
    if (state.phase === 'playing' && state.dangerMs !== null && state.dangerMs <= EPS) {
      state.dangerMs = 0;
      state.phase = 'lost';
      effects.push({type: 'lose', at});
    }
  }

  function stepDelta(state, dt) {
    if (dt <= 0) return;
    const params = state.params;
    const transit = state.dangerMs === null;
    const slowOn = state.slowMs > EPS;
    let frozen = 0;
    if (transit && state.reading && state.readBudgetMs > EPS) {
      frozen = Math.min(dt, state.readBudgetMs);
      state.readBudgetMs = Math.max(0, state.readBudgetMs - frozen);
    }
    const stopDt = Math.min(state.stopMs, dt);
    state.stopMs = Math.max(0, state.stopMs - stopDt);
    // 半速预算按有效游戏时长推进，与停步、首读冻结重叠照扣。
    state.slowMs = Math.max(0, state.slowMs - dt);
    const blocked = Math.max(frozen, stopDt);
    const moving = Math.max(0, dt - blocked);
    if (transit) {
      if (moving > 0) state.distance += moving * (slowOn ? SLOW_SPEED : NORMAL_SPEED);
    } else {
      state.dangerMs = Math.max(0, state.dangerMs - dt * (slowOn ? 0.5 : 1));
    }
  }

  function nextBoundary(state) {
    const params = state.params;
    const at = state.elapsedMs;
    let best = params.durationMs;
    if (state.stopMs > EPS) best = Math.min(best, at + state.stopMs);
    if (state.slowMs > EPS) best = Math.min(best, at + state.slowMs);
    if (state.dangerMs === null) {
      if (state.reading && state.readBudgetMs > EPS) best = Math.min(best, at + state.readBudgetMs);
      const remaining = params.totalUnits - state.distance;
      if (remaining <= 1e-5) {
        best = Math.min(best, at);
      } else if (state.stopMs <= EPS) {
        const freeze = state.reading && state.readBudgetMs > EPS ? state.readBudgetMs : 0;
        if (state.slowMs > EPS) {
          const slowCover = remaining / SLOW_SPEED;
          if (slowCover <= state.slowMs + EPS) best = Math.min(best, at + freeze + slowCover);
          else best = Math.min(best, at + freeze + state.slowMs + (remaining - SLOW_SPEED * state.slowMs) / NORMAL_SPEED);
        } else {
          best = Math.min(best, at + freeze + remaining / NORMAL_SPEED);
        }
      }
    } else if (state.slowMs > EPS) {
      const cover = 0.5 * state.slowMs;
      if (state.dangerMs <= cover + EPS) best = Math.min(best, at + state.dangerMs / 0.5);
      else best = Math.min(best, at + state.slowMs + (state.dangerMs - cover));
    } else {
      best = Math.min(best, at + state.dangerMs);
    }
    return Math.max(best, at);
  }

  function stepTo(state, target, effects, fireAtTarget) {
    let guard = 0;
    while (state.phase === 'playing') {
      const boundary = nextBoundary(state);
      const due = boundary < target - EPS || (fireAtTarget && boundary <= target + EPS);
      if (!due) break;
      const time = Math.max(boundary, state.elapsedMs);
      const dt = time - state.elapsedMs;
      if (dt > 0) state.elapsedMs = time;
      stepDelta(state, dt);
      fireBoundary(state, effects);
      if (target - state.elapsedMs <= EPS) break;
      if (++guard > 10000) break;
    }
    if (state.phase === 'playing' && target > state.elapsedMs) {
      const dt = target - state.elapsedMs;
      state.elapsedMs = target;
      stepDelta(state, dt);
    }
  }

  function applyEvent(state, event, effects) {
    if (state.phase !== 'playing') return;
    const params = state.params;
    const at = state.elapsedMs;
    if (event.type === 'readStart') {
      if (!state.reading) {
        state.reading = true;
        state.readQid = event.qid ?? null;
        state.readId = event.playId ?? null;
      }
      return;
    }
    if (event.type === 'readEnd') {
      if (state.reading && (event.playId == null || event.playId === state.readId)) {
        state.reading = false;
        state.readId = null;
        state.readQid = null;
      }
      return;
    }
    if (event.type === 'questionChange') {
      endSlow(state, event.qid, effects);
      if (state.reading) {
        state.reading = false;
        state.readId = null;
        state.readQid = null;
      }
      return;
    }
    if (event.type === 'slowStart') {
      if (state.slowUses < params.slowUsesMax && state.slowMs <= EPS) {
        state.slowUses += 1;
        state.slowMs = params.slowMs;
        state.slowQid = event.qid ?? null;
        effects.push({type: 'slowStart', at, qid: state.slowQid});
      }
      return;
    }
    if (event.type === 'hint') {
      state.combo = 0;
      endSlow(state, event.qid, effects);
      if (event.qid != null && event.qid === state.readQid) {
        state.reading = false;
        state.readId = null;
        state.readQid = null;
      }
      return;
    }
    if (event.type !== 'answer') return;
    // 首次有效提交或重试都结束本题半速；重试不重开。
    endSlow(state, event.qid, effects);
    if (event.qid != null && event.qid === state.readQid) {
      state.reading = false;
      state.readId = null;
      state.readQid = null;
    }
    if (!event.independent) {
      if (event.difficult) state.combo = 0;
      return;
    }

    const star = Boolean(event.star);
    const wasDanger = state.dangerMs !== null;
    const damage = star ? 2 : 1;
    state.hp -= damage;
    if (!state.shield) {
      state.charge += star ? 2 : 1;
      if (state.charge >= params.chargeMax) {
        state.charge = 0;
        state.shield = true;
        effects.push({type: 'shieldGain', at});
      }
    }
    state.stopMs = params.stopMs;
    state.combo += 1;

    if (wasDanger) {
      state.dangerMs = null;
      state.distance = Math.max(0, state.distance - (star ? 2 : 1) * params.segmentUnits);
      effects.push({type: 'rescue', at, star});
    } else if (star) {
      state.distance = Math.max(0, state.distance - params.segmentUnits);
    }
    effects.push({type: 'hit', at, star, damage, combo: state.combo, danger: wasDanger});

    if (state.hp <= 0) {
      // 体力归零立即换波：保留连击、盾、充能和时间；清空抢蛋、停步与当前半速。
      const overkill = -state.hp;
      state.wave += 1;
      state.hp = params.hpMax;
      state.distance = 0;
      state.dangerMs = null;
      state.stopMs = 0;
      state.slowMs = 0;
      state.slowQid = null;
      state.lastOverkill = overkill;
      effects.push({type: 'waveDown', at, wave: state.wave - 1, nextWave: state.wave, overkill});
    }
  }

  // 推进到 toMs 并处理所有不晚于 toMs 的外部事件。返回新状态与一次性表现事件。
  function advance(state, toMs, events = []) {
    const next = clone(state);
    const effects = [];
    const queue = events
      .map((event, index) => ({...event, _index: index}))
      .filter(event => event.at <= toMs + EPS)
      .sort((a, b) => (a.at - b.at) || (a._index - b._index));
    let index = 0;
    let guard = 0;
    while (next.phase === 'playing' && ++guard < 20000) {
      const boundary = nextBoundary(next);
      const event = queue[index];
      if (event && event.at <= boundary + EPS) {
        const target = Math.max(event.at, next.elapsedMs);
        stepTo(next, target, effects, false);
        if (next.phase !== 'playing') break;
        index += 1;
        applyEvent(next, event, effects);
        continue;
      }
      if (boundary <= toMs + EPS) {
        stepTo(next, boundary, effects, true);
        continue;
      }
      stepTo(next, toMs, effects, false);
      break;
    }
    while (next.phase === 'playing' && index < queue.length) {
      const event = queue[index++];
      stepTo(next, Math.max(event.at, next.elapsedMs), effects, false);
      if (next.phase !== 'playing') break;
      applyEvent(next, event, effects);
    }
    if (next.elapsedMs < toMs && next.phase === 'playing') stepTo(next, toMs, effects, false);
    return {state: next, effects};
  }

  function view(state) {
    const params = state.params;
    return {
      elapsedMs: state.elapsedMs,
      remainingMs: Math.max(0, params.durationMs - state.elapsedMs),
      dangerMs: state.dangerMs,
      hp: state.hp,
      hpMax: params.hpMax,
      wave: state.wave,
      p: state.distance / params.segmentUnits,
      charge: state.charge,
      shield: state.shield,
      combo: state.combo,
      slowMs: state.slowMs,
      slowUses: state.slowUses,
      slowActive: state.slowMs > EPS,
      reading: state.reading,
      readBudgetMs: state.readBudgetMs,
      phase: state.phase
    };
  }

  return {DEFAULTS, resolveParams, initial, advance, view};
})();
