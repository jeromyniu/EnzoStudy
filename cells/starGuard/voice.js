// 与 scripts/speech_assets.py 的路径契约一致，路径相对 main.html。
function guardVoicePath(lang, text) {
  const word = text.trim().normalize('NFC');
  if (lang === 'en-US' && /^[a-z]+$/.test(word))
    return 'shared/audio/tts/en-US/' + word + '.mp3';
  if (lang === 'zh-CN' && /^[一-龥]{1,2}$/.test(word))
    return 'shared/audio/tts/zh-CN/' + Array.from(word, c => c.codePointAt(0).toString(16)).join('-') + '.mp3';
  return null;
}

function createGuardVoiceEngine(win, fallback = createSpeechEngine(win)) {
  return (request, events) => {
    const path = !request.clip && guardVoicePath(request.lang, request.text);
    if (!path || !win.Audio) return fallback(request, events);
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
      audio = new win.Audio();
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
      timer = win.setTimeout(unavailable, 1000);
      audio.src = path;
      audio.playbackRate = request.rate;
      if ('preservesPitch' in audio) audio.preservesPitch = true;
      else if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
      Promise.resolve(audio.play()).catch(unavailable);
    } catch { unavailable(); }
  };
}
