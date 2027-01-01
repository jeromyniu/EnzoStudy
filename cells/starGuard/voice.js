// 单字和例词连读为一条录音，避免移动浏览器拦截第二次播放。
const guardChineseExamples = {
  "山": {"word": "高山", "ms": 1872, "sha256": "6d599661df549fd419956ae3c4729c7d5f4b0cc6c0fc2d4d68097ce116ba66d0"},
  "月": {"word": "月亮", "ms": 1872, "sha256": "98f9b3601ca6b1b00f044535a81fc1e2b67c02ba85e2bc57063413f73daa4414"},
  "水": {"word": "水滴", "ms": 1872, "sha256": "c2e6ffca879cfaae8b4ff7b789be07bb7709a46fd276d5583734d8c905869138"},
  "火": {"word": "火苗", "ms": 1872, "sha256": "d8c98274cb2a5722f32bbf297a066a4135a21362d438d8f2dfbfe30a3b2b79c3"},
  "风": {"word": "大风", "ms": 1872, "sha256": "4575d667408fdc6110235b0f08832bd83e0c90238ce8bfcd4dc5bfbcd511e2c8"},
  "伞": {"word": "雨伞", "ms": 1896, "sha256": "784ee63acb74156484d6256cb76c9e7484e3a52963d443c9ad7e11961e6382e5"},
  "雨": {"word": "下雨", "ms": 1872, "sha256": "44ddd1d141cab04090394b8981d1ad585bcef4b487991e33572177b7229f4ecf"},
  "雪": {"word": "雪花", "ms": 1872, "sha256": "ed4d9b3b3fe9230c5739b7d5622855e8df790644559ba2f561a9b1d0e359bcdc"},
  "口": {"word": "张口", "ms": 1872, "sha256": "e7c0db81e3aff140475f831b3b86ff009a426e323a8fdd3ddcc53ba52de58665"},
  "手": {"word": "小手", "ms": 1896, "sha256": "bb6fa642fb8a59dadf6b8e0268b64226c566ca46f49259ba4261ce30208e1c6c"},
  "耳": {"word": "耳朵", "ms": 1872, "sha256": "79439187473026a58c69dd0d0007c479990e46238f034bad40a0cd551fe77f17"},
  "足": {"word": "足迹", "ms": 1872, "sha256": "92703dfa22bd4ae09ab8bd992ab6b6ecd7257da6303c485224f7f7cd8580dce7"},
  "叶": {"word": "枫叶", "ms": 1872, "sha256": "768f72b6375d5775a2a97f438bbcceba50fc6ccdfc247119eb6e0eaa95d3c588"},
  "花": {"word": "花朵", "ms": 1872, "sha256": "3d06bdbfbb91757ee3a092491009a14d340cae906885850dce71927d37dfcc98"},
  "草": {"word": "小草", "ms": 1872, "sha256": "ebf34a09e4d1d4420388eff38d2c963929555e4193c827f526312e77f9108bac"},
  "树": {"word": "大树", "ms": 1872, "sha256": "84c223a2a0ea4c27a58bf5e8ad22ab4f01ee57283cbf2085659c3d942550ff53"},
  "马": {"word": "小马", "ms": 1872, "sha256": "17f38ff56d45f093199f12fd374766db9290ebf605f5107dd8653e35f6745b2c"},
  "牛": {"word": "奶牛", "ms": 1872, "sha256": "c4aad30eef6648c8f8897429fcb22e0fe69e7bd3f610964784c2f8d21faed85b"},
  "狗": {"word": "小狗", "ms": 1872, "sha256": "df2775ae0cdc37558c931cd3ebdb0203213805fed90c32d620099b8eb72b88b7"},
  "猫": {"word": "小猫", "ms": 1872, "sha256": "8ba0d791e366b88b6cae89baacc5e0f307cf72001b743bbd146d7e88bc1576ef"},
  "虎": {"word": "老虎", "ms": 1872, "sha256": "abc7e0bdc1ecf2ecf3e07332b37e0b5df88cde774e51eb83e2bd356340a0c606"},
  "鹿": {"word": "小鹿", "ms": 1872, "sha256": "3326017938b996b645844abc3381d77ee6edd44c1636af4e06f4787bc4baaecb"},
  "象": {"word": "大象", "ms": 1872, "sha256": "a3dbca0e6aaabf828de775ad98324c03e80af1ea907a9bedd321947c4de32ae1"},
  "猴": {"word": "猴子", "ms": 1872, "sha256": "bda5c1569501f216184cea8b4126f67ccca475641d0cf8003605b7309ccf14be"},
  "鸟": {"word": "小鸟", "ms": 1872, "sha256": "b63e399518eca061ff84133e34cb9cabd14b2ac82f39817c5655147b1dec23d7"},
  "虫": {"word": "小虫", "ms": 1872, "sha256": "c71dbb3d7a967e2a8d8853760a3f3146051483670863d4580889580e940a83e3"},
  "鱼": {"word": "小鱼", "ms": 1872, "sha256": "96a6a03e898f4ba6f20e04e98aa19c5461d011e4e0631939545e2eeab16ba58d"},
  "虾": {"word": "小虾", "ms": 1872, "sha256": "06b9c3bc91c8af249e7976fce5a5ea871a03d2d89e02f4d579a01156cfa17055"},
  "瓜": {"word": "西瓜", "ms": 1872, "sha256": "3ec87f215c3685f9b4bd747b7c9b501162f0dbbd473c046fbf7ad69b22eac927"},
  "桃": {"word": "桃子", "ms": 1872, "sha256": "3b2535a322fb9cc32a323eb60fc3c76dac5d6de2219963ea3430af9bc616d0f0"},
  "梨": {"word": "梨子", "ms": 1872, "sha256": "7753730c2a72f720d3985430b19c7dcff67afa53abc7e787114e0123dd69c591"},
  "橙": {"word": "橙子", "ms": 1872, "sha256": "e0f89b68dbae38a22429c6c8af304229305c6a825b8575261aa95cd4566d099a"},
  "饭": {"word": "米饭", "ms": 1872, "sha256": "f8bf54e935847986bfeee4545d95e36704b3ffd0a09d2a96ff6d6220d6462943"},
  "面": {"word": "面条", "ms": 1872, "sha256": "2daf1506649e6c43bf9c83223eef74431060f47d1595da66b1e9891a6c8a0453"},
  "蛋": {"word": "鸡蛋", "ms": 1872, "sha256": "32bebb4ccaab048fb87f87f8e7a5ebd5d8bd5df80635dd46a42e669423e7f199"},
  "糖": {"word": "糖果", "ms": 1872, "sha256": "ec948ad12745908908649dc29efd7ae9b7ad6e864b1ff9ba34745b914d6c7ada"},
  "书": {"word": "书本", "ms": 1872, "sha256": "cfb7e364a8a753bb50f48c20f4d42a649f491ac31e7e0f7cf2ddb035d5c3a3bb"},
  "尺": {"word": "尺子", "ms": 1872, "sha256": "5c39385e67138392b99a98f0f2dc6fed80f192ba09bfc6b42bf9bc1490f64cdd"},
  "包": {"word": "书包", "ms": 1872, "sha256": "4da681cf1d4a202a13bdcf20bede95e4e85725337eb8e1b3e6baf4c1cdcdb632"},
  "笔": {"word": "铅笔", "ms": 1872, "sha256": "60419dba43e42c375d47060f2b986d13149d21c5b8ab14f0bfd6dff8f912df6e"},
  "弓": {"word": "弓箭", "ms": 1872, "sha256": "1a2319b33ae30bb40dfea63ae703420f7074623250055d551631821b7bea056b"},
  "球": {"word": "足球", "ms": 1872, "sha256": "7533d9af86f5c1506dd8320ecc1da22b99d5424c8f306a8774a7a037e9cb0241"},
  "泳": {"word": "游泳", "ms": 1872, "sha256": "94f92da974daa25b336930267390f929c2e01a4d17f639218abf3ae88c755627"},
  "跑": {"word": "跑步", "ms": 1872, "sha256": "51ba9669480a4dafa6daa3606ab123011a40d07cab815e88e0405e660c5c0d20"},
  "车": {"word": "汽车", "ms": 1872, "sha256": "c8bae0df108bb56f22592c9d6b514b41cd8c1d7521d24109c958e383da1d8d0b"},
  "船": {"word": "轮船", "ms": 1872, "sha256": "b3d80253e1a1f7b46d39734fda1ac0136d50c28cfef9afe6ebd9ea1da0677858"},
  "路": {"word": "马路", "ms": 1872, "sha256": "26872dc3d63aa9204281486c494102b9d813bed48742f3fec5a8039bc532a8f1"},
  "锚": {"word": "船锚", "ms": 1872, "sha256": "c8536581dacff7399c7a97aa127959230301b8b0e36946ac5ae4db4f47e9d71a"},
  "云": {"word": "白云", "ms": 1872, "sha256": "235b26492fadd7bcc65ea63583fb728202e39962ee3323e691971d8fa64242c6"},
  "星": {"word": "星星", "ms": 1872, "sha256": "5f822144dbd3503c8c3076499630b67ddf399330b490797ce04c0ca02fe1c0c0"},
  "羊": {"word": "绵羊", "ms": 1872, "sha256": "6169b91613e221b2ac5867c6e9bfe832317894b70590ad34e4b4bf46efb9421b"},
  "鸭": {"word": "小鸭", "ms": 1872, "sha256": "684be2f36b45fe4079fbb381569aa8539800f82e824ddb727e9428474d6283c5"},
  "脚": {"word": "小脚", "ms": 1872, "sha256": "39f7c5a68c7e8fc14f007fb5a7cfe5ab8283c34f092584847a99e60e24e91476"},
  "牙": {"word": "牙齿", "ms": 1896, "sha256": "a8278796969730c096c65cc6878202ef0c36817c5f98c88cf9010330c6e9dde3"},
  "竹": {"word": "竹子", "ms": 1872, "sha256": "20c0e399be04d53f21c57a11ff3a863301abc0e27ae5d1ed1229945894aee436"},
  "日": {"word": "日出", "ms": 1872, "sha256": "aa4b4bc016eb9810312544d55e00042dfed31e9b266269ba6d16fb408d1dc8b5"},
  "门": {"word": "大门", "ms": 1872, "sha256": "3b0b66cccd390efcc3f95e2224d1018d371f3c7419d6e8e2b235db599b999b59"},
  "石": {"word": "石头", "ms": 1872, "sha256": "858c2996bcbf1f4c1372c1a364d7d3bf117ba6e92c415a00b006b32dab195a6a"},
  "田": {"word": "田地", "ms": 1872, "sha256": "c6dc649470f18cf4e7fc41b17049a86ae5e4995f4f2c24a7735c7eb0b09fa3cf"},
  "木": {"word": "木头", "ms": 1872, "sha256": "4441fe861a0026fc859f09a9e1639545e7f92cbbbde97fd822f4501c810a68c8"}
};

// 与 scripts/speech_assets.py 的路径契约一致，路径相对 main.html。
function guardVoicePath(lang, text) {
  const word = text.trim().normalize('NFC');
  const example = lang === 'zh-CN' && guardChineseExamples[word[0]];
  if (example && word === word[0] + '，' + example.word + '。')
    return VoiceAssets.path({lang, text:word[0], clip:'chineseExample'});
  return VoiceAssets.path({lang, text:word});
}

function createGuardVoiceEngine(win, fallback = createSpeechFallbackEngine(win), options = {}) {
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
