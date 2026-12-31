// 默认只从共享库取音。已解码的片段仍按音频时钟播放，不隐式切到系统语音。
function createSpeechEngine(win) {
  let recorded;
  return (request, events) => {
    if (request.clip?.buffer) return playSpeechClip(request, events);
    if (typeof VoiceAssets === 'undefined') return events.unsupported();
    recorded ??= VoiceAssets.createEngine(win);
    return recorded(request, events);
  };
}

// 仅用于明确允许系统兜底的调用方，且应在录音通道已尝试后使用。
function createSpeechFallbackEngine(win) {
  const read = createBrowserSpeechEngine(win);
  return (request, events) => request.clip
    ? playSpeechClip(request, events)
    : read(request, events);
}

function playSpeechClip({clip, rate}, {signal, started, done}) {
  const {context, buffer, time} = clip;
  const voice = context.createBufferSource();
  voice.buffer = buffer;
  voice.playbackRate.value = rate;
  voice.connect(context.destination);
  signal.addEventListener('abort', () => {
    voice.onended = null;
    voice.disconnect();
    try { voice.stop(); } catch {} // start 也可能直接抛错
  }, {once:true});
  voice.onended = () => {
    voice.disconnect();
    done();
  };
  voice.start(time);
  started();
}

function chooseEnglishVoice(voices, lang) {
  // 系统默认声音也可能是特效音色。先排除，再优先使用同地区的本地语音。
  const effects = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox)\b/i;
  const normal = voices.filter(v => !effects.test(v.name));
  const local = normal.filter(v => v.localService);
  const pool = local.length ? local : normal;
  const locale = tag => tag.replace(/_/g, '-').toLowerCase();
  const exact = pool.filter(v => locale(v.lang) === locale(lang));
  const choices = exact.length ? exact : pool;
  return choices.find(v => /premium|enhanced|natural|neural|增强|高质量|优质/i.test(v.name))
    || choices.find(v => /Samantha|Zira|Ava|Allison|Jenny|Aria/i.test(v.name))
    || choices.find(v => v.default) || choices[0];
}

function createBrowserSpeechEngine(win) {
  // 部分浏览器的声音列表异步加载，播放时再取一次。
  try { win.speechSynthesis?.getVoices(); } catch {}
  return ({text, lang, rate}, {signal, started, done, fail, unsupported}) => {
    const synth = win.speechSynthesis;
    if (!synth || !win.SpeechSynthesisUtterance) return unsupported();
    const line = new win.SpeechSynthesisUtterance(text);
    line.lang = lang;
    line.rate = rate;
    const language = lang.split('-')[0].toLowerCase();
    const voices = synth.getVoices().filter(v => lang === 'zh-CN'
      ? /^zh[-_](CN|Hans)([-_]|$)/i.test(v.lang)
      : v.lang.split(/[-_]/)[0].toLowerCase() === language);
    const local = voices.filter(v => v.localService);
    const pool = local.length ? local : voices;
    const voice = language === 'en' ? chooseEnglishVoice(voices, lang)
      : pool.find(v => v.lang === lang && v.default)
        || pool.find(v => v.lang === lang) || pool[0];
    if (voice) line.voice = voice;
    line.onstart = started;
    line.onend = done;
    line.onerror = fail;
    signal.addEventListener('abort', () => {
      line.onstart = line.onend = line.onerror = null;
      synth.cancel();
    }, {once:true});
    synth.speak(line);
  };
}
