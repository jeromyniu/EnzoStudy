# 星球保卫战静态语音

## 已接入工程的全量资源

直接打开 main.html 即可使用 shared/audio/tts 下的 442 条英文和 144 条中文录音。scripts/speech-build.json 记录每个词条的相对路径、音色、摘要与时长。提交时同时保留清单与 MP3。游戏运行不依赖桌面工作目录。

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

直接打开生成的 EnzoStudy-20词试听.html 可按游戏倍率或原速播放并导出反馈。测试工具的 prepare_pilot(site) 可生成独立临时目录，site 需为不存在的路径。试点未收录的词走系统语音。所有成品取自 Edge TTS 原始 48 kbps 单声道 24 kHz MP3 连续整帧，不重编码。保留开头，尾部默认保护 156 ms 并向上对齐整帧。舌头、松鼠、篮球、帆船使用 108 ms。cat 使用多词上下文，首词结束位置绑定原音 SHA-256；重新合成若摘要不同，需重新定位停顿并更新 firstFrames 和 sourceSha256。原音位于 originals，勿放入发布目录。

## 从试点到全量

- 全量生成前自动检查 20 条试点文件、清单与配置。更改词库时同步更新 scripts/expected-speech.csv 并刷新试点。既有原音缓存可复用。例外键始终按全库检查。试点签名只纳入试点词的 entries 和 tailMs，其他词的读音调整仅影响全量签名。
- 来源签名包含 questions.js、chinese.js、expected-speech.csv 和 readings.json 中除 reviews 和 homophones 外的配置。适配器和页面逻辑变更仍需跑题卡检查及页面回归。install 会把自动校验通过的成品安装到工程，之后才能执行不带 --pilot 的页面测试和正式打包。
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
- 中文 144 条按帧数推算原速时长，再按 0.9 倍速检查 1100 ms 上限。此检查不能覆盖浏览器调度与切题，仍须实测 T09。另需真机验证及音源授权确认。
- 目前仅接入 starGuard。鹿和路同读 lù。在 scripts/readings.json 的 homophones 下，以成品 SHA-256 为键、完整词条键数组为值登记。正式构建比对全部重复文件与登记集合，漏登、多登或摘要失效都会失败。T22 多专项并集在接入第二专项前实施。


### 上传前必须验证实际发布目录

打包阶段只使用标准库检查文件结构、帧头和摘要。每次发布都要在虚拟环境中对刚生成的版本逐条解码，把日志保存在站点目录之外。以下命令任一步失败都应停止发布。核对日志中的版本路径和通过条数，保留该版本的日志。

```sh
(
  set -e
  python3 -B tests/test_pages.py
  entry=$(python3 -B scripts/build_release.py)
  site=$(dirname "$entry")
  log=$(mktemp "${TMPDIR:-/tmp}/$(basename "$site").verify.XXXXXX")
  echo "$log"
  python3 -B scripts/generate_star_guard_audio.py verify --site "$site" > "$log" 2>&1
  cat "$log"
)
```
