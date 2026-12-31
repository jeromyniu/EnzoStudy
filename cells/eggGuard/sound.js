// 声音只响应已裁决事件，不参与战斗计时。每次挂载复用同一播放器。
function createEggSound(win, root) {
  const track = root.ownerDocument.createElement('audio');
  track.loop = true;
  track.preload = 'none';
  track.src = 'cells/eggGuard/assets/valley.mp3';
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
  const voices = new Set();
  function mix() {
    const level = talking ? .085 : .38;
    const ramp = talking ? .018 : .18;
    if (music) music.gain.setTargetAtTime(level, ctx.currentTime, ramp);
    else track.volume = level;
    if (fx) fx.gain.setTargetAtTime(talking ? .27 : 1, ctx.currentTime, ramp);
  }
  function start(restart = false) {
    stop();
    running = true;
    try {
      const Context = win.AudioContext || win.webkitAudioContext;
      if (!ctx && Context) {
        ctx = new Context();
        fx = ctx.createGain();
        fx.connect(ctx.destination);
        // file:// 下媒体源可能因跨域策略静音，直接使用原生播放器。
        if (win.location.protocol !== 'file:') {
          const bus = ctx.createGain();
          bus.gain.value = 0;
          bus.connect(ctx.destination);
          ctx.createMediaElementSource(track).connect(bus);
          music = bus;
        }
      }
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {}
    mix();
    if (restart) track.currentTime = 0;
    if (enabled.music) track.play().catch(() => {});
  }
  function stop() {
    running = talking = false;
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
    source.onended = () => voices.delete(source);
    source.start(t);
    source.stop(t + length);
  }
  function play(kind, combo = 1) {
    if (!enabled.effects || !ctx || !fx || (!running && kind !== 'won' && kind !== 'lost')) return;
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
  return {start, stop, play, speech(active) { talking = active; mix(); }};
}
