// 全站的引擎选择入口。预录语音沿用已解锁的音频上下文，其他文本走系统朗读。
function createSpeechEngine(win) {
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
    // macOS 的首个英语音色可能是特效声音。
    const voice = pool.find(v => v.lang === lang && v.default)
      || pool.find(v => language === 'en' && /Samantha|Zira/i.test(v.name))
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
