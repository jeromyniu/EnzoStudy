function createGuardSpeaker(win, onState) {
  const synth = win.speechSynthesis;
  // 预热异步声音列表，播放时重新读取，兼容后来安装的语音包。
  synth?.getVoices();
  let active, timer;
  function stop(state = 'idle') {
    clearTimeout(timer);
    if (active) {
      active = null; // cancel 可能同步或延迟触发旧语句的事件
      synth.cancel();
    }
    onState(state);
  }

  function play(text, rate = 1, lang = 'en-US') {
    stop();
    if (!text) return onState('empty');
    if (!synth || !win.SpeechSynthesisUtterance) return onState('unsupported');
    try {
      const line = new win.SpeechSynthesisUtterance(text);
      line.lang = lang;
      line.rate = rate;
      // 部分浏览器初次点击时声音列表仍为空，由系统按 lang 选择。
      const voices = synth.getVoices().filter(v => lang === 'zh-CN'
        ? /^zh[-_](CN|Hans)([-_]|$)/i.test(v.lang) : /^en([-_]|$)/i.test(v.lang));
      // macOS 按名称排序时首个英语音色可能是 Albert 等特效声音。
      const local = voices.filter(v => v.localService);
      const pool = local.length ? local : voices;
      const voice = pool.find(v => v.lang === line.lang && v.default)
        || pool.find(v => /Samantha|Zira/i.test(v.name))
        || pool.find(v => v.lang === line.lang) || pool[0];
      if (voice) line.voice = voice;
      active = line;
      line.onend = () => {
        if (active !== line) return;
        active = null;
        clearTimeout(timer);
        onState('done');
      };
      line.onerror = () => { if (active === line) stop('error'); };
      line.onstart = () => {
        if (active !== line) return;
        clearTimeout(timer);
        timer = setTimeout(() => stop('error'), 10000 + text.length * 900);
        onState('playing', line.lang);
      };
      onState('loading');
      timer = setTimeout(() => stop('error'), 12000);
      synth.speak(line);
    } catch {
      stop('error');
    }
  }
  return {play, stop};
}
