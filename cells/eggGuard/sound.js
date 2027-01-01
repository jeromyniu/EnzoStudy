// 声音只响应已裁决事件，不参与战斗计时。每次挂载复用同一播放器。
function createEggSound(win, root) {
  const track = root.ownerDocument.createElement('audio');
  track.loop = true;
  track.preload = 'none';
  const path = 'cells/eggGuard/assets/valley.mp3';
  track.src = path;
  const enabled = {music:true, effects:true};
  for (const [key,label] of [['music','音乐'],['effects','音效']]) {
    const button = root.getElementById(key + 'Toggle');
    const setting = 'egg-guard-' + key;
    try { enabled[key] = win.localStorage.getItem(setting) !== 'off'; } catch {}
    function sync() {
      button.setAttribute('aria-pressed', String(enabled[key]));
      button.textContent = label + (enabled[key] ? ' 开' : ' 关');
    }
    button.addEventListener('click', () => {
      enabled[key] = !enabled[key];
      sync();
      try { win.localStorage.setItem(setting, enabled[key] ? 'on' : 'off'); } catch {}
    });
    sync();
  }

  let ctx, fx, music, running = false, talking = false;
  const session = createGameAudioSession(win, root, () => ctx);
  const padEffect = createPadEffect(win, root);
  const voices = new Set();
  function mix() {
    const level = talking ? .085 : .38;
    const ramp = talking ? .018 : .18;
    if (music) music.gain.setTargetAtTime(level, ctx.currentTime, ramp);
    track.volume = level;
    if (fx) fx.gain.setTargetAtTime(talking ? .27 : 1, ctx.currentTime, ramp);
  }
  // vivo 的媒体元素可能报告 playing 却无声。网络版直接解码，见 docs/audio-playback.md。
  let buffer, source, pending, startedAt, offset = 0;
  function nativePlay(fallback, seek = true) {
    try {
      if (seek && track.currentTime !== offset) track.currentTime = offset;
      track.play()?.catch(() => fallback?.());
    } catch { fallback?.(); }
  }
  async function loadBuffer(signal) {
    if (buffer) return buffer;
    const response = await win.fetch(path, {signal});
    if (!response.ok || signal.aborted) throw new Error('音乐加载中断');
    const bytes = await response.arrayBuffer();
    return new Promise((resolve, reject) => {
      ctx.decodeAudioData(bytes, resolve, reject)?.then(resolve, reject);
    });
  }
  let playbackId = 0;
  async function startLoop(ready, allowNative = true) {
    const request = new AbortController();
    pending = request;
    const timer = win.setTimeout(() => {
      request.abort();
      pending = null;
      if (allowNative) nativePlay();
    }, 5000);
    request.signal.addEventListener('abort', () => win.clearTimeout(timer), {once:true});
    try {
      const [decoded] = await Promise.all([loadBuffer(request.signal), ready]);
      if (request.signal.aborted) return;
      if (ctx.state !== 'running') throw new Error('音频未启动');
      buffer = decoded;
      const loop = ctx.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      loop.connect(music);
      startedAt = ctx.currentTime;
      loop.start(startedAt, offset % buffer.duration);
      source = loop;
    } catch {
      if (request.signal.aborted) return;
      request.abort();
      if (allowNative) nativePlay();
    } finally {
      win.clearTimeout(timer);
      if (pending === request) pending = null;
    }
  }
  function start(restart = false) {
    stop();
    running = true;
    if (enabled.music || enabled.effects) session.activate();
    if (restart) offset = 0;
    let ready;
    try {
      const Context = win.AudioContext || win.webkitAudioContext;
      if (!ctx && Context) {
        ctx = new Context();
        fx = ctx.createGain();
        fx.connect(ctx.destination);
        music = ctx.createGain();
        music.gain.value = 0;
        music.connect(ctx.destination);
      }
      if (ctx && ctx.state !== 'running') ready = ctx.resume();
    } catch (error) { ready = Promise.reject(error); }
    mix();
    if (enabled.music && usePadMedia(win)) {
      const id = playbackId;
      ready?.catch(() => {});
      nativePlay(() => {
        if (id !== playbackId || !running || !music || !win.fetch || win.location.protocol === 'file:') return;
        startLoop(ready, false);
      }, restart);
    } else if (enabled.music && music && win.fetch && win.location.protocol !== 'file:') {
      startLoop(ready);
    } else {
      ready?.catch(() => {});
      if (enabled.music) nativePlay();
    }
  }
  function stop(ending = false) {
    playbackId++;
    padEffect?.stop();
    if (!ending || !enabled.effects || !fx || ctx.state !== 'running') session.release();
    running = talking = false;
    pending?.abort();
    pending = null;
    if (source) {
      offset = (offset + ctx.currentTime - startedAt) % buffer.duration;
      source.stop();
      source.disconnect();
      source = null;
    }
    if (!track.paused) offset = track.currentTime;
    track.pause();
    for (const voice of voices) voice.stop();
    voices.clear();
  }
  // 短促的软起音和自然衰减，避免方波蜂鸣。延时以声卡时钟为准。
  function pulse(from, to, offset, length, volume, type = 'sine') {
    const source = ctx.createOscillator(), env = ctx.createGain();
    const t = ctx.currentTime + offset;
    source.type = type;
    source.frequency.setValueAtTime(from,t);
    source.frequency.exponentialRampToValueAtTime(to,t + length * .72);
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(volume,t + .009);
    env.gain.exponentialRampToValueAtTime(.0001,t + length);
    source.connect(env).connect(fx);
    voices.add(source);
    source.onended = () => {
      if (voices.delete(source) && !running && !voices.size) session.release();
    };
    source.start(t);
    source.stop(t + length);
  }
  function play(kind, combo = 1) {
    if (!enabled.effects || (!running && kind !== 'won' && kind !== 'lost')) return;
    if (padEffect && ['hit','star','spawn'].includes(kind)) {
      const tier = Math.min(3, Math.max(kind === 'star' ? 2 : 1, combo));
      const clip = kind === 'spawn' ? 'spawn' : 'hit' + tier;
      padEffect.play('cells/eggGuard/assets/' + clip + '.wav', () => synth(kind, combo));
      return;
    }
    synth(kind, combo);
  }
  function synth(kind, combo) {
    if (!ctx || !fx) return;
    switch (kind) {
      case 'hit':
      case 'star':
        pulse(390,850,0,.13,.074);
        pulse(960,310,.095,.18,.064,'triangle');
        pulse(205,90,.18,.19,.12);
        if (combo >= 2 || kind === 'star') pulse(780,810,.20,.21,.052);
        if (combo >= 3 || kind === 'star') pulse(1180,1160,.27,.23,.04);
        break;
      case 'spawn':
        // 轻轻落脚，接两声短促的探头叫声。
        pulse(160,85,0,.16,.083,'triangle');
        pulse(410,710,.045,.19,.064,'triangle');
        pulse(620,390,.19,.24,.056);
        break;
      case 'tick': pulse(540,360,0,.115,.073,'triangle'); break;
      case 'error': pulse(290,180,0,.18,.066); break;
      case 'corrected': pulse(490,620,0,.22,.074); break;
      case 'shieldGain': pulse(660,790,.32,.29,.06); break;
      case 'shieldUsed': pulse(175,92,0,.28,.12,'triangle'); pulse(490,740,.05,.4,.078); break;
      case 'danger': pulse(166,115,0,.32,.14); pulse(166,115,.28,.32,.11); break;
      case 'rescue': pulse(525,1050,.26,.36,.085); break;
      case 'waveDown': pulse(278,88,.36,.48,.1,'triangle'); break;
      case 'won': pulse(390,785,0,.48,.1); pulse(1046,1050,.22,.65,.072); break;
      case 'lost': pulse(395,260,0,.35,.071); pulse(295,215,.27,.45,.065); break;
    }
  }
  return {start, stop, play, context:() => ctx, speech(active) { talking = active; mix(); }};
}
