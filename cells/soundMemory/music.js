// 配乐已离线降低 14 dB，原生播放器即使不支持 volume 也能保持低音量。
function createTrainMusic(win, root, button) {
  const path = 'cells/soundMemory/assets/hills.mp3';
  const key = 'enzostudy.soundMemory.music';
  const media = root.getElementById('trainTrack');
  media.muted = true;
  media.src = path;
  let enabled = true;
  try { enabled = win.localStorage.getItem(key) !== 'off'; } catch {}
  let context, buffer, source, gain, request;
  let offset = 0, started = 0, native = false, audible = false;

  function label() {
    button.setAttribute('aria-pressed', String(enabled));
    button.textContent = enabled ? '♫ 开' : '♫ 关';
  }
  function mix() {
    // 朗读前立即归零，取消尚未完成的淡入。音量变化只作用于配乐。
    const on = enabled && audible && !root.host.hidden && !root.ownerDocument.hidden;
    media.muted = !on || !native;
    if (!gain) return;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0, now);
    if (on) gain.gain.linearRampToValueAtTime(1, now + .35);
  }
  function stop(reset = false) {
    request?.abort();
    request = null;
    if (source) {
      offset = (offset + context.currentTime - started) % buffer.duration;
      source.stop();
      source.disconnect();
      gain.disconnect();
      source = gain = null;
    }
    if (native) {
      media.muted = true;
      media.pause();
      offset = media.currentTime;
      native = false;
    }
    context = null;
    if (reset) offset = 0;
  }
  function start(ctx) {
    context = ctx;
    if (!enabled || !ctx) return;
    const job = request = new AbortController();
    const web = win.location.protocol !== 'file:' && win.fetch && ctx.createGain;
    function playNative(fallback) {
      native = true;
      mix();
      function rejected() {
        if (job.signal.aborted) return;
        media.muted = true;
        media.pause();
        native = false;
        if (fallback) playBuffer(false);
      }
      try {
        media.currentTime = offset;
        media.play()?.catch(rejected);
      } catch { rejected(); }
    }
    async function playBuffer(fallback) {
      const load = new AbortController();
      const timer = win.setTimeout(() => {
        load.abort();
        if (fallback) playNative(false);
      }, 5000);
      job.signal.addEventListener('abort', () => {
        win.clearTimeout(timer);
        load.abort();
      }, {once:true});
      try {
        if (!buffer) {
          const response = await win.fetch(path, {signal:load.signal});
          if (!response.ok) throw new Error('配乐不可用');
          const bytes = await response.arrayBuffer();
          if (load.signal.aborted) return;
          const decoded = await new Promise((resolve, reject) => {
            ctx.decodeAudioData(bytes, resolve, reject)?.then(resolve, reject);
          });
          if (load.signal.aborted) return;
          buffer = decoded;
        }
        gain = ctx.createGain();
        gain.connect(ctx.destination);
        mix();
        const loop = ctx.createBufferSource();
        loop.buffer = buffer;
        loop.loop = true;
        loop.connect(gain);
        started = ctx.currentTime;
        loop.start(started, offset % buffer.duration);
        source = loop;
      } catch {
        if (load.signal.aborted) return;
        gain?.disconnect();
        gain = null;
        if (fallback) playNative(false);
      } finally {
        win.clearTimeout(timer);
      }
    }
    if (!web || usePadMedia(win)) playNative(web);
    else playBuffer(true);
  }
  button.addEventListener('click', () => {
    enabled = !enabled;
    label();
    try { win.localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
    const ctx = context;
    stop();
    start(ctx);
  });
  label();
  return {start, stop, setAudible(value) {
    if (value === audible) return;
    audible = value;
    mix();
  }};
}
