// 两款游戏共用页面的媒体会话，各自保留自己的 Web Audio 图。
// 只在用户开始/继续游戏时申请播放模式，不在加载资源时占用音频。
function createGameAudioSession(win, root, getContext) {
  let active = false, owned = null;
  function activate() {
    active = true;
    try {
      const session = win.navigator.audioSession;
      if (session?.type === 'auto') {
        session.type = 'playback';
        owned = session;
      }
    } catch { /* 不支持切换会话时沿用系统默认 */ }
  }
  function release() {
    active = false;
    try {
      if (owned?.type === 'playback') owned.type = 'auto';
    } catch {}
    owned = null;
  }
  function recover() {
    if (!active || win.document?.hidden || root.host?.hidden) return;
    const ctx = getContext();
    if (ctx?.state !== 'interrupted' && ctx?.state !== 'suspended') return;
    try { ctx.resume()?.catch(() => {}); } catch {}
  }
  root.addEventListener?.('click', recover, true);
  root.addEventListener?.('keydown', recover, true);
  root.host?.addEventListener('study-cell-hide', release);
  return {activate, release};
}

// iPadOS 桌面站点模式也可能报告 MacIntel。仅 iPad 的主要声音直连原生播放器。
function usePadMedia(win) {
  const nav = win.navigator;
  return /iPad/.test(nav?.userAgent) ||
    (nav?.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

// 每个游戏复用一个短音效播放器。过期的 play() 拒绝不能在切页后补播。
function createPadEffect(win, root) {
  if (!usePadMedia(win)) return null;
  const media = root.ownerDocument.createElement('audio');
  media.preload = 'none';
  let generation = 0;
  function stop() {
    generation++;
    media.pause();
  }
  function play(path, fallback) {
    stop();
    const id = generation;
    function failed() {
      if (id !== generation) return;
      stop();
      fallback();
    }
    try {
      if (media.getAttribute('src') !== path) media.src = path;
      else media.currentTime = 0;
      media.play()?.catch(failed);
    } catch { failed(); }
  }
  return {play, stop};
}
