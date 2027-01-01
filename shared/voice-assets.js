// 共享语音库：只播放已有录音素材，无录音时静默，不回退浏览器朗读。
const VoiceAssets = (() => {
  'use strict';
  const EN_DIR = 'shared/audio/tts/en-US/';
  const ZH_DIR = 'shared/audio/tts/zh-CN/';
  const QA_DIR = 'cells/starGuard/audio/qa/';

  // 与 cells/starGuard/qaAudio.js 的文本和编号一致；只收录本站问答行会用到的题面。
  const qaClips = {
    "In China, one yuan. What about two?":"qa327",
    "People from Japan are called what?":"qa325",
    "People from China are called what?":"qa323",
    "One offspring. Is or are?":"qa321",
    "Two headquarters. Is or are?":"qa319",
    "Two crossroads. Is or are?":"qa317",
    "One species of owl. Is or are?":"qa315",
    "Two book series. Is or are?":"qa313",
    "One means of travel. Is or are?":"qa311",
    "Two spacecraft. Is or are?":"qa309",
    "One aircraft. Is or are?":"qa307",
    "Two goldfish. Is or are?":"qa305",
    "Two fish. Is or are?":"qa303",
    "One fish. Is or are?":"qa301",
    "My thanks. Is or are?":"qa299",
    "My savings. Is or are?":"qa297",
    "My surroundings. Is or are?":"qa295",
    "My belongings. Is or are?":"qa293",
    "This pair of headphones. Is or are?":"qa291",
    "My headphones. Is or are?":"qa289",
    "My pyjamas. Is or are?":"qa287",
    "This pair of scissors. Is or are?":"qa285",
    "My scissors. Is or are?":"qa283",
    "This pair of glasses. Is or are?":"qa281",
    "My glasses. Is or are?":"qa279",
    "This pair of jeans. Is or are?":"qa277",
    "My jeans. Is or are?":"qa275",
    "This pair of shorts. Is or are?":"qa273",
    "My shorts. Is or are?":"qa271",
    "This pair of trousers. Is or are?":"qa269",
    "My trousers. Is or are?":"qa267",
    "My clothes. Is or are?":"qa265",
    "Two British pennies. How much in total?":"qa263",
    "One die. What about two?":"qa261",
    "One louse. What about two?":"qa259",
    "One ox. What about two?":"qa257",
    "One woman. What about two?":"qa255",
    "One man. What about two?":"qa253",
    "One person. What about two?":"qa251",
    "One child. What about two?":"qa249",
    "Which word fits after three?":"qa225",
    "Which word fits after one?":"qa224",
    "Which word fits after two?":"qa222",
    "Add one star. How many stars now?":"qa96",
    "Are the stars around the moon?":"qa198",
    "Are there fewer dogs than cats?":"qa90",
    "Are there more dogs than cats?":"qa92",
    "Can it fly?":"qa45",
    "Can it jump?":"qa50",
    "Can it swim?":"qa47",
    "Can you draw with it?":"qa53",
    "Can you eat soup with it?":"qa57",
    "Cat beats Dog. Dog beats Fox. Who is last?":"qa149",
    "Cat beats Dog. Dog beats Fox. Who wins?":"qa147",
    "Does it have legs?":"qa51",
    "Does the ball roll away from the box?":"qa210",
    "Does the ball roll into the box?":"qa201",
    "Does the ball roll out of the box?":"qa204",
    "Does the ball roll towards the box?":"qa207",
    "Does the bird fly over the gate?":"qa213",
    "Does the bird fly through the gate?":"qa216",
    "Does the duck swim across the river?":"qa219",
    "Does this face look happy?":"qa69",
    "Does this face look sad?":"qa66",
    "First a bike, then a bus. What came first?":"qa133",
    "First a bike, then a bus. What came last?":"qa131",
    "How many apples do you see?":"qa08",
    "How many are not apples?":"qa88",
    "How many balloons are there?":"qa33",
    "How many cars do you see?":"qa30",
    "How many cars, not buses?":"qa98",
    "How many ducks do you see?":"qa27",
    "How many fish do you see?":"qa05",
    "How many stars do you see?":"qa24",
    "I ate my apple. Which fruit is left?":"qa161",
    "I ate my pear. Which fruit is left?":"qa159",
    "I can fly but I'm not a bird. Who am I?":"qa115",
    "I can take one toy, but no books. Which?":"qa167",
    "I can't take toys. What can I read?":"qa169",
    "I chose a pear but got an apple. What did I get?":"qa135",
    "I chose a pear but got an apple. What did I pick?":"qa137",
    "I drink after I eat. What comes first?":"qa127",
    "I eat after I drink. What comes first?":"qa129",
    "I have eight legs, not six. Who am I?":"qa119",
    "I read before I play. What comes first?":"qa123",
    "I read before I play. What comes last?":"qa125",
    "I swim and breathe air. Who am I?":"qa117",
    "I swim but can't fly. Who am I?":"qa112",
    "I'm a bird but I can't fly. Who am I?":"qa114",
    "I'm a striped cat. Who am I?":"qa121",
    "Is it a bird?":"qa49",
    "Is it a bus?":"qa18",
    "Is it a cat?":"qa11",
    "Is it a rabbit?":"qa16",
    "Is it an apple?":"qa14",
    "Is it for brushing teeth?":"qa55",
    "Is it for cutting paper?":"qa58",
    "Is it for telling time?":"qa60",
    "Is it snowing?":"qa65",
    "Is it sunny?":"qa63",
    "Is the ball in the box?":"qa71",
    "Is the ball on the box?":"qa74",
    "Is the ball under the box?":"qa73",
    "Is the circle blue?":"qa43",
    "Is the circle green?":"qa40",
    "Is the circle red?":"qa42",
    "Mia has a cat. Ben has a dog. Which is Ben's?":"qa143",
    "Mia has a cat. Ben has a dog. Which is Mia's?":"qa145",
    "Not green or blue. Which color is left?":"qa153",
    "Not red or blue. Which color is left?":"qa151",
    "One duck leaves. How many animals now?":"qa163",
    "One duck leaves. How many ducks now?":"qa165",
    "One fish swims away. How many fish are left?":"qa94",
    "Sam has one pet. It isn't a cat. What is it?":"qa157",
    "Sam has one pet. It isn't a dog. What is it?":"qa155",
    "Stop on red. Go on blue. I go. Which color?":"qa141",
    "Stop on red. Go on blue. I stop. Which color?":"qa139",
    "What color is it?":"qa36",
    "What comes just after the bus?":"qa82",
    "What comes just before the car?":"qa84",
    "What is it?":"qa00",
    "What's right of the moon?":"qa86",
    "Which animal is among the flowers?":"qa195",
    "Which animal is behind the tree?":"qa180",
    "Which animal is beside the chair?":"qa183",
    "Which animal is between the boxes?":"qa192",
    "Which animal is in the basket?":"qa171",
    "Which animal is on the table?":"qa174",
    "Which animal is under the table?":"qa177",
    "Which carries more people?":"qa106",
    "Which has a longer neck?":"qa104",
    "Which makes honey from nectar?":"qa108",
    "Which one is colder?":"qa110",
    "Which shape is above the line?":"qa186",
    "Which shape is below the line?":"qa189",
    "Which usually runs faster?":"qa100",
    "Which weighs less?":"qa102",
    "Who is between the cat and the fox?":"qa76",
    "Who is just left of the dog?":"qa78",
    "Who is second from the right?":"qa80"
  };

  // 数字录音以普通脚本按需注册，file:// 下无需 fetch。数字必须显式请求，避免改变其他游戏的文本匹配。
  const digitBanks = new Map();
  function registerDigits(lang, clips, mime = 'audio/wav') {
    digitBanks.set(lang, clips.map(clip => 'data:' + mime + ';base64,' + clip.replace(/\s/g, '')));
  }

  async function decodeDigit(context, text, lang = 'zh-CN') {
    const source = path({text, lang, clip:'digit'});
    if (!source) throw new Error('缺少数字录音 ' + text);
    const bytes = Uint8Array.from(atob(source.split(',')[1]), ch => ch.charCodeAt(0));
    return new Promise((resolve, reject) => {
      const result = context.decodeAudioData(bytes.buffer, resolve, reject);
      if (result) Promise.resolve(result).then(resolve, reject);
    });
  }

  function qaPath(id) {
    return /^qa[0-9]+$/.test(id) ? QA_DIR + id + '.mp3' : null;
  }

  function path(request) {
    const text = String(request && request.text != null ? request.text : '').trim().normalize('NFC');
    if (!text) return null;
    if (request.clip === 'digit') {
      const bank = digitBanks.get(request.lang || 'zh-CN');
      return /^[1-9]$/.test(text) ? bank?.[Number(text) - 1] || null : null;
    }
    if (Object.prototype.hasOwnProperty.call(qaClips, text)) return qaPath(qaClips[text]);
    const lang = request.lang || 'zh-CN';
    if (lang === 'zh-CN' && request.clip === 'chineseExample' && /^[一-龥]$/.test(text))
      return 'cells/starGuard/audio/examples/' + text.codePointAt(0).toString(16) + '.mp3';
    if (lang === 'en-US' && /^[a-z]+$/.test(text)) return EN_DIR + text + '.mp3';
    if (lang === 'zh-CN' && /^[\u4e00-\u9fa5]{1,2}$/.test(text))
      return ZH_DIR + Array.from(text, ch => ch.codePointAt(0).toString(16)).join('-') + '.mp3';
    return null;
  }

  async function playBuffer(win, path, request, events, options, next) {
    const {signal} = events;
    if (signal.aborted) return;
    let context;
    try { context = options.context(); } catch { return next(); }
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

  // 一个页卡复用一个媒体元素，首题在点击手势内启动，后续自动换题沿用已解锁的元素。
  function createEngine(win, options = {}) {
    // 只有明确接入的游戏在安卓 vivo 自带浏览器上改用已解锁的音频通道。
    const ua = win.navigator?.userAgent || '';
    const useBuffer = options.exampleContext && /Android/i.test(ua) && /vivo\s*browser/i.test(ua)
      && win.fetch && win.location?.protocol !== 'file:';
    let audio = null;
    return (request, events) => {
      const src = (options.path && options.path(request)) || path(request);
      const {signal} = events;
      if (signal.aborted) return;
      if (!src) return events.unsupported();
      if (useBuffer && request.clip === 'chineseExample') {
        return playBuffer(win, src, request, events, {context:options.exampleContext, startTimeout:2000},
          () => media(src, request, events));
      }
      return media(src, request, events);
    };
    function media(src, request, events) {
      const {signal} = events;
      if (signal.aborted) return;
      if (!win.Audio) return events.unsupported();
      if (!audio) {
        try { audio = new win.Audio(); } catch { return events.fail(); }
        audio.preload = 'auto';
      }
      let stage = 'waiting', timer;
      function detach() {
        win.clearTimeout(timer);
        if (!audio) return;
        audio.onplaying = audio.onended = audio.onerror = null;
        try { audio.pause(); } catch {}
      }
      function settle(result) {
        if (stage === 'settled' || stage === 'cancelled') return;
        stage = 'settled';
        signal.removeEventListener('abort', cancel);
        detach();
        events[result]();
      }
      function cancel() { stage = 'cancelled'; detach(); }
      function unavailable() {
        if (stage !== 'waiting' || signal.aborted) return;
        settle('fail');
      }
      signal.addEventListener('abort', cancel, {once:true});
      audio.onplaying = () => {
        if (stage !== 'waiting') return;
        stage = 'playing';
        win.clearTimeout(timer);
        events.started();
      };
      audio.onended = () => { if (stage === 'playing') settle('done'); };
      audio.onerror = () => { if (stage === 'playing') settle('fail'); else unavailable(); };
      timer = win.setTimeout(unavailable, options.startTimeout || 2000);
      try {
        // 每次重新赋 src 从头播放；同一元素保留音量与解调设置。
        audio.src = src;
        audio.playbackRate = request.rate || 1;
        if ('preservesPitch' in audio) audio.preservesPitch = true;
        else if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
        Promise.resolve(audio.play()).catch(unavailable);
      } catch { unavailable(); }
    }
  }

  return {path, qaPath, createEngine, playBuffer, qaClips, registerDigits, decodeDigit};
})();
