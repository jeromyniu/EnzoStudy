'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const tests = ['原播放方式 · Web Audio', '原生播放器', '原生播放器与英语朗读'];
  const files = ['../cells/eggGuard/assets/valley.mp3', '../cells/starGuard/impact.wav', 'audio/tts/en-US/road.mp3'];
  const log = ['声音自测 v1', navigator.userAgent, location.protocol + ' touch=' + navigator.maxTouchPoints];
  try {
    log.push('session=' + (navigator.audioSession?.type ?? 'n/a'));
    for (const key of ['guard-music','egg-guard-music','egg-guard-effects']) {
      log.push(key + '=' + (localStorage.getItem(key) === 'off' ? 'off' : 'on'));
    }
  } catch { log.push('设置不可读'); }
  let index = 0, active, result;
  const errorName = e => e?.name || 'Error';
  function update() {
    $('report').value = log.join('\n');
    $('step').textContent = index === tests.length ? '自测完成' : (index + 1) + '/3　' + tests[index];
    $('copy').disabled = !index;
  }
  function stop(run, interrupted = false) {
    if (active !== run) return;
    active = null;
    clearTimeout(run.timer);
    run.controller.abort();
    for (const el of run.media) {
      run.data.push(el.currentTime.toFixed(2) + 's/' + (el.error?.code ?? 'ok'));
      el.pause();
    }
    if (run.ctx) {
      run.data.push(run.ctx.state, 'clock=' + run.ctx.currentTime.toFixed(2), 'peak=' + run.peak.toFixed(4));
      run.ctx.close().catch(() => {});
    }
    $('listen').disabled = false;
    $('listen').textContent = '重新试听';
    if (interrupted) {
      $('status').textContent = '试听中断，请重新试听。';
      return;
    }
    result = run.data.join(' ');
    $('status').textContent = index === 2 ? '分别记录音乐、打击声和英语朗读。' : '刚才听到了什么？';
    const options = index === 2 ? ['三种都有','只有英语','音乐和英语','打击声和英语','音乐和打击声','只有音乐','只有打击声','都没有'] :
      ['两种都有','只有音乐','只有打击声','都没有'];
    for (const text of options) {
      const button = document.createElement('button');
      button.textContent = text;
      button.onclick = () => {
        log.push(tests[index] + ' / ' + text + ' / ' + result);
        index++;
        $('choices').replaceChildren();
        $('listen').hidden = index === tests.length;
        $('listen').textContent = '下一组试听';
        $('status').textContent = index === tests.length ? '请复制下方报告发回对话。' : '请点击下一组试听。';
        update();
      };
      $('choices').append(button);
    }
  }
  async function web(run) {
    const Context = window.AudioContext || window.webkitAudioContext;
    const ctx = run.ctx = new Context();
    run.data.push('initial=' + ctx.state);
    const ready = ctx.resume();
    const meter = ctx.createAnalyser();
    meter.connect(ctx.destination);
    const samples = new Float32Array(meter.fftSize);
    function sample() {
      if (active !== run) return;
      meter.getFloatTimeDomainData(samples);
      for (const value of samples) run.peak = Math.max(run.peak, Math.abs(value));
      requestAnimationFrame(sample);
    }
    sample();
    await Promise.all([ready, ...files.slice(0, 2).map(async (path, i) => {
      try {
        const response = await fetch(path, {signal:run.controller.signal});
        run.data.push(i + ':HTTP' + response.status);
        const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
        if (active !== run) return;
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        source.buffer = buffer;
        gain.gain.value = i ? 1 : .38;
        source.connect(gain).connect(meter);
        source.start();
        run.data.push(i + ':decoded');
      } catch (e) { run.data.push(i + ':' + errorName(e)); }
    })]);
  }
  $('listen').onclick = () => {
    if (active || index >= tests.length) return;
    const run = active = {data:[], media:[], controller:new AbortController(), peak:0};
    $('choices').replaceChildren();
    $('listen').disabled = true;
    $('status').textContent = '试听中…';
    run.timer = setTimeout(() => stop(run), 8000);
    const task = index === 0 ? web(run) : Promise.all(files.slice(0, index + 1).map(async (path,i) => {
      const audio = new Audio(path);
      run.media.push(audio);
      audio.volume = i ? 1 : .38;
      try { await audio.play(); } catch (e) { run.data.push(i + ':' + errorName(e)); }
    }));
    task.catch(e => run.data.push(errorName(e))).finally(() => {
      if (active !== run) return;
      clearTimeout(run.timer);
      run.timer = setTimeout(() => stop(run), 2600);
    });
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('report').value);
      $('note').textContent = '已复制';
    } catch {
      $('report').focus();
      $('report').select();
      $('note').textContent = '请长按报告复制';
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) stop(active, true);
  });
  update();
})();
