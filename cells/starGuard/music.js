// 网络版把已有 MP3 解码到音效使用的 AudioContext。直接打开本地文件时
// 不依赖 fetch(file:)，以及解码失败时，使用页面内的原生播放器。
function createGuardMusic(win, media, button, context) {
  let enabled = true, active = false, retry = false;
  let source, gain, buffer, loading, startedAt, offset = 0, generation = 0;
  let volume = .22, native = false;
  try { enabled = win.localStorage.getItem('guard-music') !== 'off'; } catch {}

  function label() {
    button.textContent = retry ? '重试音乐' : enabled ? '音乐开' : '音乐关';
    button.setAttribute('aria-pressed', enabled && !retry);
  }
  function duck(quiet) {
    volume = quiet ? .055 : .22;
    media.volume = volume;
    if (gain) gain.gain.value = volume;
  }
  function stop() {
    media.pause();
    if (source) {
      offset = (source.context.currentTime - startedAt) % buffer.duration;
      source.stop();
      source.disconnect();
      source = null;
    }
  }
  async function load(ctx) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await win.fetch(media.src, {signal:controller.signal});
      if (!response.ok) throw new Error('音乐请求失败 ' + response.status);
      const bytes = await response.arrayBuffer();
      // 回调写法也兼容未提供 Promise 重载的浏览器。
      return await new Promise((resolve,reject) => {
        ctx.decodeAudioData(bytes,resolve,reject)?.then(resolve,reject);
      });
    } finally {
      clearTimeout(timeout);
    }
  }
  function failed(id) {
    if (generation !== id) return;
    retry = true;
    label();
  }
  function nativePlay() {
    native = true;
    media.volume = volume;
    if (media.error) media.load();
    return media.play();
  }
  async function play(id) {
    const ctx = context();
    const pad = usePadMedia(win);
    if (pad) {
      try {
        await nativePlay();
        return;
      } catch {
        if (generation !== id) return;
        native = false;
      }
    }
    if (ctx && win.location.protocol !== 'file:' && win.fetch) {
      try {
        if (!buffer) {
          loading ??= load(ctx).finally(() => { loading = null; });
          const decoded = await loading;
          if (!decoded) throw new Error('音乐解码不可用');
          buffer = decoded;
        }
        if (generation !== id) return;
        // iPad 上继续时可能已有解码缓存，但音频上下文仍在异步恢复。
        if (ctx.state !== 'running') {
          await ctx.resume();
          if (generation !== id) return;
          if (ctx.state !== 'running') throw new Error('音频通道未启动');
        }
        if (!gain) {
          gain = ctx.createGain();
          gain.connect(ctx.destination);
        }
        gain.gain.value = volume;
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.loop = true;
        node.connect(gain);
        startedAt = ctx.currentTime - offset;
        node.start(0,offset);
        source = node;
        return;
      } catch (error) {
        if (generation !== id) return;
        win.console.warn('星球保卫战：Web Audio 音乐播放失败',error);
      }
    }
    if (pad) return failed(id);
    try {
      await nativePlay();
    } catch (error) {
      if (generation === id) {
        win.console.warn('星球保卫战：音乐播放失败',error);
        failed(id);
      }
    }
  }
  function sync(playing) {
    active = playing;
    generation++;
    retry = native = false;
    label();
    stop();
    if (enabled && active) play(generation);
  }
  media.addEventListener('pause', () => {
    if (native && media.paused) failed(generation);
  });
  media.addEventListener('error', () => {
    if (native && media.error) failed(generation);
  });
  button.onclick = () => {
    enabled = retry || !enabled;
    try { win.localStorage.setItem('guard-music',enabled ? 'on' : 'off'); } catch {}
    sync(active);
  };
  return {sync,duck};
}
