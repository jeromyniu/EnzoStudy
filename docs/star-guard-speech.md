# 星球保卫战静态语音

## 新增一个词的标准流程

适用于星球保卫战现有中英文词库。下文以新增英文 `sloth`（树懒）为例，示例不属于正式词库。仅运行网站或验证现有成品时，跳到下方「已接入工程的全量资源」，无需原音缓存。句子、外部录音和新专项不适用这条流程。

### 1. 先确认环境和旧录音

从仓库根目录执行。按下方环境说明准备 Python 3.10+、依赖、Node 和 Chrome。先看 `git status --short`。以下示例假定仓库中的清单和成品是本次增量的基线。若已有未完成的词库变更，先分清归属，避免覆盖其他工作。

当前生成器会遍历全部条目，缓存未命中就请求合成。换机器时先恢复原音目录。以下命令只读，检查现有成品、原音及合成工具版本。若失败，先排查环境或恢复匹配的原音，避免无意中重新生成旧词。仅有 Git 仓库时仍可运行下方的成品校验。

```sh
python -B - <<'PY'
import json, sys, edge_tts
sys.path.insert(0, 'scripts')
from speech_assets import ROOT, WORK, load, validate_speech, digest
validate_speech(ROOT)
rows = load(ROOT/'scripts/speech-build.json')['entries']
bad = []
for key, row in rows.items():
    token = digest(json.dumps([row['spoken'], row['voice'], '+0%', edge_tts.__version__]).encode())
    raw = WORK/'originals'/(token+'.mp3')
    if token != row['sourceKey'] or not raw.is_file() or digest(raw.read_bytes()) != row['sourceSha256']:
        bad.append(key)
if bad:
    sys.exit(f'原音或版本不匹配 {len(bad)} 条，前五条 {bad[:5]}，目录 {WORK / "originals"}')
print('原音校验通过', len(rows))
PY
```

### 2. 同步题库、预期清单和测试

1. 在 `data/english/words.json` 的 items 添加 `{"word":"sloth","icon":"🦥","meaning":"树懒","category":"animals","difficulty":0,"availableTypes":["meaning","spelling"]}`。先核对已有词、易混组和题图。只练词义时 availableTypes 只填 meaning。拼写词长度必须为 3 至 5 个字母。两种题型共用一条录音。
2. 运行 `python3 -B scripts/build_literacy.py` 生成 `shared/generated/en-words.js` 和中英文语音清单。核对 `scripts/expected-speech.csv` 自动新增下方一行。非拼写词的题型填「单词含义」。常规新词不改 20 词试点名单。特殊读法在 `scripts/readings.json` 的 entries 指定 spoken 和 reason，参照 bow。不要直接改生成清单或覆盖同名 MP3。

```csv
"en-US","sloth","树懒","单词含义、拼写","en-US-AriaNeural","shared/audio/tts/en-US/sloth.mp3"
```

3. 运行 `python scripts/generate_star_guard_audio.py plan`。此命令只核对题卡和数量，不写 CSV、不合成。从目前 682 条基线新增 sloth 应得到含义 443、拼写 351、中文 240，合计 683 条。实际增量以本次基线为准。
4. 同步 `tests/pages.js` 的覆盖断言和抽题次数。当前含义测试只抽 26 × 17 次，示例可改为 27 × 17 次并断言 443 个不同词。拼写的首轮不重复、词面和题面总数都要改为 351，确保练习轮数足够。不要删掉覆盖断言。若测试已改为动态计数，只核对运行结果。

中文分支改 `data/literacy/zh.json`，按[题库维护流程](guard-literacy-design.md)生成离线脚本和语音清单。CSV 使用主题、组号和 Xiaoxiao 音色，路径以小写十六进制码点连接，如「苹果」为 `zh-CN/82f9-679c.mp3`。同步核对每主题题量、总数和初始可选字断言。按 0.9 倍速预计时长不能超过 1100 ms，保留现有四条 108 ms 和一条 132 ms 特例。

### 3. 在工程外生成，安装前检查差异

每一步成功后再继续。若失败，查看报错及对应目录中的 failures.json。不要删除原音缓存或放宽校验来绕过失败。生成会更新桌面工作目录的 pilot 和 full，需保留旧预览时先备份这两个目录。

```sh
(
  set -e
  python scripts/generate_star_guard_audio.py generate --pilot
  python scripts/generate_star_guard_audio.py verify --pilot
  python scripts/generate_star_guard_audio.py generate --workers 3
  python scripts/generate_star_guard_audio.py verify
  python tests/test_pages.py --full-preview
)
```

以下命令核对新增键、路径及旧录音的实际字节。将 expected 改为本次计划新增的全部键。若旧词有变化，先排查原音、音色、读音配置和裁剪参数，再决定如何处理。人工试听可选。

```sh
python -B - <<'PY'
import sys
sys.path.insert(0, 'scripts')
from speech_assets import ROOT, WORK, load, validate_speech, digest
expected = {'en-US:sloth'}
folder = WORK/'full'
validate_speech(folder, manifest_path=folder/'speech-build.json')
old = load(ROOT/'scripts/speech-build.json')['entries']
new = load(folder/'speech-build.json')['entries']
added, removed = new.keys()-old.keys(), old.keys()-new.keys()
changed = [k for k in old.keys() & new.keys() if
           old[k]['path'] != new[k]['path'] or
           digest((ROOT/old[k]['path']).read_bytes()) != old[k]['sha256'] or
           old[k]['sha256'] != new[k]['sha256']]
print('新增', sorted(added), '删除', sorted(removed), '旧录音变化', sorted(changed))
if added != expected or removed or changed:
    sys.exit('与新增计划不符，停止安装')
PY
```

### 4. 安装、验证和提交

```sh
(
  set -e
  python scripts/generate_star_guard_audio.py install
  python scripts/generate_star_guard_audio.py verify --site .
  python -m unittest tests.test_star_guard_audio
  python tests/test_pages.py
  git status --short -uall
)
```

按文末「上传前必须验证实际发布目录」构建并解码。核对网站在本地直开和 HTTP 子目录下的实际朗读。取得提交授权后，只暂存本次题库、CSV、测试、生成的 `scripts/speech-build.json`、新增 MP3 及确实变更的读音规则。用 `git diff --cached --name-status` 检查本例音频只有新增的 `shared/audio/tts/en-US/sloth.mp3`，没有修改或删除旧 MP3。不要提交桌面缓存、试听页产物和 dist。提交与对外发布分开处理。

## 已接入工程的全量资源

直接打开 main.html 即可使用 shared/audio/tts 下的 442 条英文和 240 条中文录音。scripts/speech-build.json 记录每个词条的相对路径、音色、摘要与时长。提交时同时保留清单与 MP3。游戏运行不依赖桌面工作目录。恐龙蛋保卫战只读复用这些成品及星球保卫战问答录音，由 [shared/voice-assets.js](../shared/voice-assets.js) 按题面文本选文件，不参与生成、安装与清单维护。

在项目根目录准备 Python 3.10+ 虚拟环境，安装解码与生成依赖。页面测试另需 Chrome，题卡核验需 Node。正式打包校验只用 Python 标准库。

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r scripts/speech-requirements.txt
node tests/check_guard_cards.js
python -m unittest tests.test_star_guard_audio
```

语音单元测试自动运行 tests/check_guard_cards.js，检查题型、朗读词和词表覆盖。直接运行 Node 时调用 Python 读取词库并比对 CSV，可通过 PYTHON 指定解释器。生成脚本内部用 --stdin 传入同一份词库 JSON。空集合失败。

在项目根目录运行以下命令检查工程自身的资源与页面。--installed 使用临时静态站点，不会创建公开版本。

```sh
python3 -B scripts/generate_star_guard_audio.py verify --site .
python3 -B tests/test_pages.py --installed
```

从已验证的全量工作目录安装到工程可运行 python3 -B scripts/generate_star_guard_audio.py install。安装后直接运行 python3 -B tests/test_pages.py 验证正式构建及页面。人工试听仅供排查问题，生成、安装、验证、打包均不要求人工记录。

## 试点生成和复核

工作目录默认为 ~/Desktop/双语词库语音批量生成/EnzoStudy-build，见 scripts/speech_assets.py 的 WORK。需要 Python 3.10+、Node、Chrome。生成环境可用虚拟环境安装 scripts/speech-requirements.txt。首次合成需要联网，已缓存的原音可复用。

```sh
python3 -B scripts/generate_star_guard_audio.py plan --pilot
python3 -B scripts/generate_star_guard_audio.py generate --pilot
python3 -B scripts/generate_star_guard_audio.py verify --pilot
python3 -B tests/test_star_guard_audio.py
python3 -B tests/test_pages.py --pilot
python3 -B tests/preview_speech.py
```

直接打开生成的 EnzoStudy-20词试听.html 可按游戏倍率或原速播放并导出反馈。测试工具的 prepare_pilot(site) 可生成独立临时目录，site 需为不存在的路径。试点未收录的词走系统语音。所有成品取自 Edge TTS 原始 48 kbps 单声道 24 kHz MP3 连续整帧，不重编码。保留开头，尾部默认保护 156 ms 并向上对齐整帧。舌头、松鼠、篮球、帆船使用 108 ms，橡皮使用 132 ms。cat 使用多词上下文，首词结束位置绑定原音 SHA-256；重新合成若摘要不同，需重新定位停顿并更新 firstFrames 和 sourceSha256。原音位于 originals，勿放入发布目录。

## 从试点到全量

- 全量生成前自动检查 20 条试点文件、清单与配置。更改词库时同步更新 scripts/expected-speech.csv 并刷新试点。既有原音缓存可复用。例外键始终按全库检查。试点签名只纳入试点词的 entries 和 tailMs，其他词的读音调整仅影响全量签名。
- 来源签名包含 shared/generated/en-words.js、shared/generated/zh-bank.js、expected-speech.csv 和 readings.json 中除 reviews 和 homophones 外的配置。适配器和页面逻辑变更仍需跑题卡检查及页面回归。install 会把自动校验通过的成品安装到工程，之后才能执行不带 --pilot 的页面测试和正式打包。
- 正式 build_release.py 不允许试点清单或缺少音频的版本。上传前另执行 verify --site 实际版本目录，再确认音源授权。当前协作范围只含 starGuard，接入第二个专项前须实现多来源合并与 owner 校验。

## 全量生成与可选试听

试点确认后，用同一 Python 环境生成全量音频并执行以下检查。预览只在本机组装，网站入口与开发记录分开，不应上传工作目录。

```sh
python3 -B scripts/generate_star_guard_audio.py generate --workers 5
python3 -B scripts/generate_star_guard_audio.py verify
python3 -B tests/test_pages.py --full-preview
python3 -B tests/preview_speech.py --full
```

全量试听页可按单词、中文释义和主题查找录音，也可以只看未核听或问题条目。反馈按成品摘要保存在本机浏览器。换设备前先导出。浏览器限制本地文件存储时，导出反馈仍可用。

如需把全量录音与页面复制到一个可双击的独立目录，运行下列命令，目标须为尚不存在的目录。

```sh
python3 -B tests/preview_speech.py --full --site "$HOME/Desktop/EnzoStudy-local-review"
```

打开输出目录下的 main.html，进入星球保卫战。仅本地预览，生成工作目录、原音和审核记录不会复制到站点。需要重建时另选空路径以保留旧快照。


## 发布核验

- verify 和 install 检查全部文件并解码。--local 仅兼容旧命令，检查范围相同。verify --pilot 仅检测试点。正式构建要求完整全量清单，并检查路径、摘要、格式、重复录音和时长。reviews 仅保留历史反馈。
- 中文 240 条按帧数推算原速时长，再按 0.9 倍速检查 1100 ms 上限。此检查不能覆盖浏览器调度与切题，仍须实测 T09。另需真机验证及音源授权确认。
- 目前仅接入 starGuard。鹿和路同读 lù。在 scripts/readings.json 的 homophones 下，以成品 SHA-256 为键、完整词条键数组为值登记。正式构建比对全部重复文件与登记集合，漏登、多登或摘要失效都会失败。T22 多专项并集在接入第二专项前实施。


### 上传前必须验证实际发布目录

日常运行 `python3 -B scripts/build_release.py --check` 即可检查文件结构、帧头和摘要。发布前必须加 `--output dist` 并去掉 `--check`，才能从标准输出取得入口路径。每次发布都要在虚拟环境中对刚生成的版本逐条解码，把日志保存在站点目录之外。以下命令任一步失败都应停止发布。核对日志中的版本路径和通过条数，保留该版本的日志。

```sh
(
  set -e
  python3 -B tests/test_pages.py
  entry=$(python3 -B scripts/build_release.py --output dist)
  site=$(dirname "$entry")
  log=$(mktemp "${TMPDIR:-/tmp}/$(basename "$site").verify.XXXXXX")
  echo "$log"
  python3 -B scripts/generate_star_guard_audio.py verify --site "$site" > "$log" 2>&1
  cat "$log"
)
```

## 看图识字的单字组词

单字题结算时显示“山 · 高山”，有声时以 0.9 倍速播放“山，高山。”。双字题沿用单词录音。例词只用于反馈，不进入抽题、判分或复习记录。原有 144 条中文录音继续保留。

106 个单字各配一条连读录音。新增或替换时，在工程外用 edge-tts 的 zh-CN-XiaoxiaoNeural、默认语速，按“单字，例词。”合成一整条原生 48 kbps MP3。核对图意、单字读音和词尾后，以单字的小写十六进制码点命名，放入 cells/starGuard/audio/examples/。同步更新 data/literacy/example-audio.json 中的 spoken、ms 和 sha256，运行题库生成器。打包校验覆盖单字集合、例词是否含目标字、文件集合、音频帧、时长及摘要。
