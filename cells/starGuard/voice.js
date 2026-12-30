// 与 scripts/speech_assets.py 的路径契约一致，路径相对 main.html。
function guardVoicePath(lang, text) {
  const word = text.trim().normalize('NFC');
  if (lang === 'en-US' && /^[a-z]+$/.test(word))
    return 'shared/audio/tts/en-US/' + word + '.mp3';
  if (lang === 'zh-CN' && /^[一-龥]{1,2}$/.test(word))
    return 'shared/audio/tts/zh-CN/' + Array.from(word, c => c.codePointAt(0).toString(16)).join('-') + '.mp3';
  return null;
}

function createGuardVoiceEngine(win, fallback = createSpeechEngine(win), options = {}) {
  // vivo 浏览器可能拒绝自动换题时新建的媒体元素，甚至触发 playing 但无声。
  const preferContext = /vivo\s*browser/i.test(win.navigator?.userAgent);
  return (request, events) => {
    const path = !request.clip && (options.path?.(request.text) || guardVoicePath(request.lang, request.text));
    if (!path) return fallback(request, events);
    const media = () => playGuardMedia(win, path, request, events, options, fallback);
    if (!options.context || !win.fetch || win.location?.protocol === 'file:')
      return media();
    if (preferContext) return playGuardBuffer(win, path, request, events, options, media);
    // 其他浏览器优先沿用保调变速。媒体启动失败时再尝试游戏音频通道。
    return playGuardMedia(win, path, request, events, options, (req, relay) =>
      playGuardBuffer(win, path, req, relay, options, () => fallback(req, relay)));
  };
}

async function playGuardBuffer(win, path, request, events, options, next) {
  const {signal} = events;
  if (signal.aborted) return;
  const context = options.context();
  if (!context) return next();
  const controller = new AbortController();
  async function load() {
    const response = await win.fetch(path, {signal:controller.signal});
    if (!response.ok || controller.signal.aborted) return null;
    const bytes = await response.arrayBuffer();
    return new Promise((resolve, reject) => {
      context.decodeAudioData(bytes, resolve, reject)?.then(resolve, reject);
    });
  }
  // 解码本身无法取消，超时或切题后忽略迟到的结果。
  let timer, cancel;
  const cancelled = new Promise(resolve => {
    cancel = () => {
      resolve(null);
      controller.abort();
    };
    signal.addEventListener('abort', cancel, {once:true});
    timer = win.setTimeout(cancel, options.startTimeout || 1000);
  });
  const buffer = await Promise.race([load(), cancelled]).catch(() => null);
  win.clearTimeout(timer);
  signal.removeEventListener('abort', cancel);
  if (signal.aborted) return;
  if (buffer && context.state === 'running') {
    try {
      return playSpeechClip({...request, clip:{context, buffer, time:context.currentTime}}, events);
    } catch { /* 部分内核能解码但无法启动音源 */ }
  }
  return next();
}

function playGuardMedia(win, path, request, events, options, fallback) {
  if (!win.Audio) return fallback(request, events);
  const {signal} = events;
  let stage = 'waiting', audio, timer;
  function cleanup() {
    win.clearTimeout(timer);
    if (!audio) return;
    const old = audio;
    audio = null;
    old.onplaying = old.onended = old.onerror = null;
    old.pause();
    old.removeAttribute('src');
    old.load();
  }
  function cancel() {
    stage = 'cancelled';
    cleanup();
  }
  function finish(result) {
    stage = 'done';
    signal.removeEventListener('abort', cancel);
    cleanup();
    events[result]();
  }
  // 超时、error 和 play() 拒绝可能同时到达。先撤下旧音频再回退。
  function unavailable() {
    if (stage !== 'waiting' || signal.aborted) return;
    stage = 'fallback';
    cleanup();
    const relay = result => () => {
      if (stage !== 'fallback' || signal.aborted) return;
      if (result === 'started') events.started();
      else finish(result);
    };
    const fail = relay('fail');
    try {
      Promise.resolve(fallback(request, {
        signal, fail, started:relay('started'), done:relay('done'), unsupported:relay('unsupported')
      })).catch(fail);
    } catch { fail(); }
  }
  if (signal.aborted) return;
  signal.addEventListener('abort', cancel, {once:true});
  try {
    audio = options.take?.(path) || new win.Audio();
    audio.onplaying = () => {
      if (stage !== 'waiting') return;
      stage = 'playing';
      win.clearTimeout(timer);
      events.started();
    };
    audio.onended = () => {
      if (stage === 'playing') finish('done');
    };
    audio.onerror = () => {
      if (stage === 'playing') finish('fail');
      else unavailable();
    };
    timer = win.setTimeout(unavailable, options.startTimeout || 1000);
    if (!audio.getAttribute?.("src")) audio.src = path;
    audio.playbackRate = request.rate;
    if ('preservesPitch' in audio) audio.preservesPitch = true;
    else if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
    Promise.resolve(audio.play()).catch(unavailable);
  } catch { unavailable(); }
}
