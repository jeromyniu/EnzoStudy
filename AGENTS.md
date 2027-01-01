# EnzoStudy 工程上下文

EnzoStudy 是面向 6 岁儿童的数学学习中心，包含分步讲解、口算练习和益智游戏。

## 儿童界面设计原则

全站界面设计和改版先读[全站 UI 设计规范](docs/ui-design.md)，按其中的字体、配色、尺寸、图标和交互规则出稿与验收。

以下规则适用于讲台、练习和游戏。

- **保持布局稳定，尽量避免跳变。** 切换步骤、播放动画、显示反馈或完成题目时，尽量让题目、图示和常用按钮留在原位。为会出现或消失的内容预留空间，优先在原位更新状态，避免其他控件移位或页面意外滚动。
- **优先用图示表达，减少对文字说明的依赖。** 考虑孩子识字有限，用圆点分组、数学符号、箭头、虚线落点等展示数量关系和操作方法。需要呈现变化过程时，可结合点选、拖动或分步动画。必要文字要简短、清晰，避免用小字解释关键步骤，保留读屏所需的无障碍名称。

## 全工程朗读规则

**所有讲台、练习、游戏和共享模板，新增或修改朗读都先查共享音频库。** 题干、提示、示范、试听、重听、答案回放和自动换题均适用。修改已有页卡时也要检查旧录音来源。背景音乐和非语音音效另按[音频播放规则](docs/audio-playback.md)处理。

1. 开发前先读[朗读接入与验收](docs/audio-playback.md#全工程朗读接入与验收)。列出要读的内容、语言及录音类型，通过 `VoiceAssets` 核对映射和实际录音。复用 `createSpeechPlayer` 只解决播放控制，还要核实传入的录音来自共享库。
2. 库中已有就直接复用。缺少的可复用录音优先补入共享库并登记映射。发现旧页卡私有录音先评估迁入，避免再复制或在页卡拼路径。连续报数、变速和特殊设备播放也先从库取音。
3. 缺音与播放失败分开处理。默认不自动调用系统朗读。已有明确兜底的页面保留其策略，新增例外须记录原因、触发条件和回归用例。依赖声音才能答题时保留进度，提示重试，暂停计时。
4. 交付时说明音源、缺音处理、测试结果和未验证设备。执行 `python3 tests/test_pages.py`，仅检查朗读依赖可执行 `python3 tests/test_pages.py SpeechPolicyTests`。

## 两款保卫战的识字低重复率是硬指标

汉字内容只改 [zh.json](data/literacy/zh.json)，按[汉字接口和迁移验收](docs/guard-literacy-design.md)生成并验证。不得重排稳定 ID、按当前文字重建旧键映射或手改生成脚本的产物。存储修改先用副本跑 `python3 -B tests/test_literacy.py` 和浏览器旧档验收，未通过不得启用。

修改星球保卫战或恐龙蛋保卫战的语文题库、选题、复习、难度、混合练习或存档前，先读[识字低重复率验收](docs/adaptive-learning-games.md#识字低重复率验收)。同字词换图、换方向、换选项仍算重复。新档全对首轮必须覆盖整套才可重复，错题和挑战也必须遵守间隔。不得因重新开局、刷新或新玩法绕过去重。运行 `node tests/guard_rotation.js`、`node tests/egg_guard.js`、`node tests/check_guard_cards.js` 和 `python3 -B tests/test_pages.py`，任何一款未达标都不能交付。新增场景要用实际出题与存档流程补回归用例。

## 英语出题

新增或修改英语单词、拼写、问答或抽题规则前，先读[英语出题范围、逻辑与加题清单](docs/star-guard-english.md)。按题型核对复习键、离线语音和回归测试。词义出题共用 shared/guard-meaning.js，不能绕过跨场景、重开和刷新后的 30 题间隔。改动后运行 `node tests/meaning_rotation.js` 和 `python3 -B tests/test_pages.py`。题量、覆盖范围或规则变化时，同步更新该文档。

## 本地运行与加载

- 保持双击 `main.html` 和静态站点子目录两种运行方式。使用原生 HTML、CSS、普通脚本和相对路径，本地使用无需安装依赖、启动服务器或构建。
- `main.html` 只加载配置和共享脚本，`shared/app.js` 最后初始化导航。页卡脚本、题库和音频按需加载，新增页卡无需改入口。

## 后续开发优先复用

新增或修改讲台、练习、游戏时，先查下表和最接近的已有页卡。**整页能复用就只写业务数据与规则。专项玩法也要逐项复用通用组件和交互。**

1. **先选整页模板。** 题量、难度、挖空位置、计分单位或讲解内容有变化，优先通过 `page` 和 `cellContent` 表达。标准页的业务文件只提供数据和规则，布局、样式、DOM 操作、事件绑定和组件挂载交给模板。
2. **独立流程按需组合。** 按输入、选格、拖放、计时、反馈等功能逐项查找可用组件，用配置和回调接入。比如做限时拖图形，可组合 `mountDragMove` 和 `mountCountdown`，页卡决定哪些图形能放、如何判题、超时如何结算。
3. **现有接口不足时先扩展。** 同一交互只有规则不同，优先增加数据选项或回调，保留已有调用方的默认行为。比如「□ + □ = 5」用 `{sum: 5}` 复用算式题卡和键盘，两个空一起判分。
4. **确有缺口再新增。** 跨页通用的行为和配套样式放在 `shared/`，可复用的整页流程放在 `shared/pages/`。页卡特有的题库、关卡、出题约束和结算规则留在 `cells/<id>/`。避免复制其他页卡的组件实现或跨目录引用私有文件。
5. **改共享实现要检查调用方。** 用 `rg` 搜索函数名、样式类或页面类型，覆盖直接调用和通过模板接入的页卡。按下文「按改动范围验证」检查各调用方的差异，尤其是计分单位、切页暂停或取消、重置和重试。新增通用能力时同步更新下表和接入示例。

### 页面空闲回调与预加载

新增空闲任务或预加载页卡前，先读[接入指南、失败处理与验收清单](docs/page-idle-preload.md)。页面统一提供 `window.onPageIdle(callback)`，各模块在自己的入口订阅。每次订阅执行一次，失败不自动重试。预加载只作加速，始终保留直接点击的完整加载流程。

### 通用能力索引

| 需要的能力 | 复用入口 | 适用场景或参考 |
| --- | --- | --- |
| 目录、加载与切页 | [加载器](shared/cells.js)、[应用外壳](shared/app.js) | 按需加载、样式隔离、挂载复用、重试、切页事件与当前页快捷键转发 |
| 整页模板 | [批量练习](shared/pages/exercise.js)、[十格框讲解](shared/pages/ten-frame.js) | 按下节的 `page` 选择，模板负责装配组件和样式 |
| 出题、打乱与判分 | [exercise-batch.js](shared/exercise-batch.js) 的 `makeCrossTenProblems`、`makeCalculationBatch`、`exerciseRandomInt`、`shuffleExerciseItems`、`gradeExerciseFields` | 加减法、综合练习、交换律。打乱会修改原数组，需保留题库顺序时先复制 |
| 练习布局、键盘与选格 | [布局](shared/exercise-layout.css)、[mountExerciseKeypad](shared/exercise-keypad.js)、[mountExerciseAnswers](shared/exercise-answers.js) | 综合练习用 `continuous: true` 滚动时显示整题，计时口算组合使用三者。 |
| 英语空间题图 | [prepositions.js](shared/prepositions.js) 的 drawGuardPrep(svg, key) 绘制 280 × 116 场景。动作题返回按 0～1 进度更新的函数，终点保留方向线。两款守护游戏共用。 |
| 自适应游戏难度 | [game-difficulty.js](shared/game-difficulty.js) | 新接入游戏先读[全局难度配置与调节顺序](docs/adaptive-learning-games.md#全局难度配置与调节顺序)，在调度器之前加载。共用口算规则和思考时间，玩法独有参数按游戏分组，调整后同步文档与回归测试 |
| 保卫战汉字学习 | [guard-literacy.js](shared/guard-literacy.js)、[guard-chinese.js](shared/guard-chinese.js) | 两款游戏共用 `GuardLiteracy.create` 的 `plan / draw / recordFirst`，结束时调用 `AdaptivePractice.record`。选题、方向、档位和复习统一维护，各自保存学习进度，错题本通过 `GuardReviewStore` 共享。禁在游戏层另写升降档规则 |
| 只读题库与自适应调度 | [practice-bank.js](shared/practice-bank.js)、[adaptive-practice.js](shared/adaptive-practice.js) | 星球保卫战与恐龙蛋保卫战共用 [game-math.js](shared/game-math.js) 的口算池和档内简化，以及 `AdaptivePractice` 的口算调度。恐龙蛋保卫战的 `PracticeBank` 提供词表、语文主题与冲突、问答行、口算池和只读生成器；`AdaptivePractice` 以 `plan / record / release / beginRun / recordWrong / clearWrong / enqueuePractice` 维护各能力的档位窗口、待办和错题，无 DOM 与计时依赖，可在 Node 中单测 |
| 防守游戏场景 | [defense-scene.js](shared/defense-scene.js) 的 `mountDefenseScene(svg)` | 参考 starGuard，按进度绘制下落和命中，暂停时停止刷新。连击调用 `mountComboBadge(badge).show(count)`，独立弹出并在 900ms 内上浮淡出，切页调用 `clear()`。 |
| 语音播放 | [播放器](shared/speech.js)、[引擎选择与适配](shared/speech-engines.js)、[已有录音播放](shared/voice-assets.js) | 星球保卫战中英文朗读、听声拼火车用 `VoiceAssets.decodeDigit(context, text)` 解码共享数字录音，见[音频接入](docs/audio-playback.md)。恐龙蛋保卫战经 `VoiceAssets.createEngine` 只播放已有 MP3 录音，无录音的题面与提示静默，不回退系统朗读。每页创建独立播放器，统一停止、超时和状态通知 |
| 倒计时 | [mountCountdown](shared/countdown.js) | 计时口算切页暂停，听声拼火车切页取消。到期处理由各页提供 |
| 拖放与回退 | [mountDragMove](shared/drag-move.js)、[拖放样式](shared/drag-move.css) | 参考 `findPattern` 和 `hundredMath`，拖放、点选和键盘激活共用放置规则；可选 `cancelOnResize: true` 在视口变化时取消当前手势；可选 `hitTest(target, x, y)` 接管命中（如按 SVG 本地坐标做轮廓命中，高亮与提交共用），`onDrop` 可同步返回 `false` 让拖影回原位，省略时沿用矩形命中与目标中心落位 |
| 公共讲解浮层 | [mountStudyDialog](shared/study-dialog.js)、[样式](shared/study-dialog.css) | `mountStudyDialog(root, {title, content, onClose})` 负责模态显示、焦点和切页清理，详见[接入示例](docs/study-dialog.md) |
| 数列分步讲解 | [数字台阶与算式](shared/pages/sequence.js)、[讲解样式](shared/pages/sequence.css) | 讲台用 `page: "sequence"` 与 `{questions: makeSequenceBatch}`。讲台独立出题，练习提交后仅复用当前题的讲解，不回填、不切页 |
| 讲台布局与分步播放 | [lectureTemplate](shared/lecture-template.js)、[讲台样式](shared/lecture.css)、[registerSlides](shared/slides.js) | 自定义讲解复用讲台布局。按步骤展示图文、算式与重播可用幻灯片 |
| 教学图示与动画 | [分合图](shared/number-bond.js)、[十格框与数字动画](shared/ten-frame.js)、[圆点分组](shared/place-tray.css) | `numberBondTemplate` 画分合图，`makeTenCell`、`moveTenDot` 创建和搬移圆点，`makeTenCell(document, color, true)` 创建可操作格，由模板设置名称和可用状态，`flyTeachingNumber` 演示数字移位，`drawTeachingWire` 按路径绘制引线，`moveTeachingNumberAlong` 让数字沿路径落入目标格 |
| 钟面与拨针 | [钟面组件](shared/clock.js)、[钟面样式](shared/clock.css) | `mountClock(container, {time, showSeconds, onTimeChange})` 以 24 小时秒数 `T` 为唯一正式时刻，三针角度全部由 `ClockCore.angles(T)` 推导。手势只保存起点、累计角度和预览值：`onTimeChange({time, source, phase})` 的 `phase` 为 `preview`（不改 `T`）、`commit`（松手/键盘/自动走秒确认一次）或 `cancel`（恢复起点）。分针每步从 `startT + 累计角度 × 10` 重算，磁吸只影响预览；时针松手立即确认最近整点并把分针、秒针归零，再播放 `180ms` 收拢动效（动画不写时间）；秒针松手吸附整秒。三根指针都要先超过 8px 拖动阈值，未达阈值的轻点保留原时刻、不触发磁吸或确认，越过阈值时仍从最初按下位置累计角度。返回 `time`、`setTime`、`previewTime`、`beginExternalGesture`、`cancelExternalGesture`、`endExternalGesture`、`setPaused`、`setAutoSeconds`、`setShowSeconds`、`cancelDrag`；`showSeconds` 选项或 `setShowSeconds(false)` 隐藏秒针与刻度圆点、拒绝秒针拖动并停止自动走秒；自动走秒仅在可见、显示秒针、开关开启且无钟面或外部手势时计时 | 
| 纯时间模型 | [ClockCore](shared/clock-core.js) | `normalize`、`split`、`angles`、`period`、`isDay`、`describe`、`rotateMinute`、`rotateSecond`、`magnetMinute`、`snapHour`、`snapToStep`、`ringAngle`、`layoutRingMarkers`，全部为无 DOM 纯函数，供钟面、时间带和后续练习判分共用 |
| 一天时间带 | [时间带组件](shared/day-band.js)、[时间带样式](shared/day-band.css) | `mountDayBand(container, {value, start, span, step, rings, dragHandles, formatValue, onGestureStart, onPreview, onConfirm, onCancel, onGestureEnd})` 渲染 24 小时同心圆环时间盘（默认 06:00 在正上方、顺时针）与可旋转游标：`rings` 为 `[{radius, width, segments}]`，每环先画一条 `--border-subtle` 的 `day-band-base` 底线，再用 `pathLength="100"` 的 `stroke-dasharray` 在同一半径、同一线宽上叠加彩色分段线；分段 `tone` 映射为 `day-band-segment--<tone>` 颜色类；未传 `rings` 时兼容单环 `segments`。`dragHandles` 可传入叠放在环上的事件按钮：轻点交给按钮 click 选事件，拖动超过 8px 转为拨时间并吞掉随后 click；拖动或待判定期间忽略方向键/Home/End，取消后页卡按钟面正式时刻统一 `render` 同步读数、游标与高亮。拖动中实时预览，松手先解除 `dragging` 回写限制再确认吸附整点，取消恢复起点；键盘方向键 ±`step`、Home/End；`setValue` 只渲染不回调 |
| 立体几何与面数据 | [SolidGeometry](shared/solid-geometry.js) | 无 DOM 等轴测投影纯函数：`project`、`boxFaces`、`cubeFaces`、`cylinderFaces`、`prismFaces`、`sphere`、`planeOutline`、`makeSolid(id, view, paramsOverride)`、`makeSolids`、`printableFaces`，仿 `ClockCore` 范式可在 Node 下单测；`FaceSpec` 同时保存投影 `path`、真实尺寸 `realSize` 与全局唯一 `faceKey = solidId + ':' + id`，圆柱椭圆短半轴 `ry = rx / √3` |
| 立体 SVG 渲染 | [mountSolidView](shared/solid-view.js)、[立体视图样式](shared/solid-view.css) | `mountSolidView(container, spec, {interactive, pose, onFaceActivate, labelPrefix})` 按 `SolidSpec` 渲染可见面，每面为独立 `<g>`（点击、高亮、`data-drop` 与读屏按钮合一）；返回 `element`、`highlightFace`、`highlightMatchingFaces`、`getFaceElement`、`setDimmed`、`setPose`、`destroy`，参考 `cells/shapeIntro/` |
| 扩展图形动效 | [shape-animations.js](shared/shape-animations.js) | `slideSolid`、`rollSolid`、`rectifyOutline`、`rotatePieceTo`、`flyShapeAlong`、`flyPuzzlePiece`、`pauseShape`，均接受 `AbortSignal`，参考 `cells/shapeIntro/` |
| 配色、按钮与作答反馈 | [角色令牌](shared/theme.css)、[按钮反馈](shared/button-feedback.css)、[唯一点击提示](shared/button-feedback.js)、[答案状态](shared/exercise-answer.css) | 复用栏目色、按压和焦点反馈、选中、对错边框及答错定位 |

## 新增同类页卡

先在 `config/cells.js` 登记名称、图标、描述和 `page`，在 `config/sections.js` 的一个栏目加入 ID。然后只在 `cells/<id>/index.js` 写 `cellContent.<id> = {...}`。出题示例见[凑十填空](cells/makeTenPractice/index.js)，其中的 `colorOnly` 是现有页面的特例。

| page | 业务文件提供 | 参考 |
| --- | --- | --- |
| `exercise` | `maxAnswer` 和每批的 `questions()` 或静态 `questions` 数组，数字或符号表示已知项，`{answer: 值}` 表示待填项。默认按空计分，`scoreBy: 'question'` 按题计分。多组用 `sections`，每组含 `title`、`type`、`questions` | `makeTenPractice`、`subtractTenPractice`、`addsub`、`commutativePractice`、`comprehensive` |
| `ten-frame` | `examples()` 提供每题的框内数量 `inside`、框外数量 `outside`，减法另给 `take`。`steps(problem)` 返回步骤数组。每步给出 `equation` 和 `message`，非末步提供按钮文案 `action`，需要搬点时再加 `move`。末步省略 `action` 和 `move`，避免显示无法推进的按钮。每页使用同一种运算。跨十减法用 `examples: makeCrossTenProblems`，分两次移走框外、框内圆点，支持点选、拖放和分段示范，`action` 可用函数按本步剩余数量返回按钮文案。可选 `algorithms` 提供多种算法（每项含 `id`、`label` 和 `steps(problem)`），首项默认生效，操作区末尾显示切换按钮，切换时保留当前题目并重置进度；搬点步骤可用 `from: 'frame' | 'outside'` 指明来源，省略时先框外、后框内 | `makeTen`、`subtractTen` |

练习的 `type` 可用 `equation`（默认算式）、`comparison`（用 `[左数, 右数]` 生成比大小题，选中时只提供小于、等于、大于和清除键）、`bond`（总数和两个部分）、`sequence`（数列）、`picture`（提供 `left`、`right`、`operation`，设 `fixedEquals: true` 可预填等号）和 `relation`（两排圆点比较）。在练习配置或各个 `sections` 条目中设置 `showUnderline: true` 可给该组填空答案加下划线，默认关闭。数列中的 `{answer: 30, digits: 2}` 使用 0～9 键逐位输入，填满两位才跳格。固定长度的输入不受整数字键上限约束。看图题自动提供符号。加法允许交换图中两组数量，每组只能用一次，减法按图中划去的数量判定。其他含运算符填空的练习可以用 `symbols` 声明符号集合。

`relation` 使用 `{kind, base, gap}`，下排有 `base` 颗，差为 `gap`。用 `difference` 求差，`more` 或 `less` 求上排数量，两排各不超过 9 颗。配对和增减只辅助思考，按答案格判分。算式可用 `exerciseCalculation(13, '−', 5, 8, 'right')` 挖空第二个数。

`maxAnswer` 必须是 0～20 的整数，默认 20。数字区按[数字输入键盘规范](docs/ui-design.md#数字输入键盘)排列为 1 至 9、0，固定答案按答案位数逐位输入，也可显式提供 `digits`。求和题的目标和是 0 到 `2 * maxAnswer` 之间的整数，每个加数都不能超过 `maxAnswer`。求和题按范围限制输入，当前值还能追加数字时可点“下一格”确认。

算式支持多解。例 `cellContent.sumPractice = {"maxAnswer": 5, "questions": [{"sum": 5}]};` 会生成「□ + □ = 5」。两个范围内的非负整数相加等于目标即正确，允许 0 和交换顺序。两个空合计一分，漏填时暂不标错。固定答案题仍用 `{answer: 值}`，可以与求和题放在同一批。`questions()` 可动态返回同样的数据。

标准页由 `shared/cells.js` 按需加载 `shared/pages/<page>.js`，再加载独有的规则依赖和业务文件。模板、CSS、键盘、选格、反馈和切页处理由页面类型负责。新题型优先扩展对应的共享实现。

迁移到标准页时，`cells/<id>/` 顶层不能保留 `template.js` 或 `*.css`，将模板和样式移到 `shared/pages/`。[打包脚本](scripts/build_release.py)还会校验注册键、资源路径，并扫描 `index.js` 和 `dependencies` 中的常见界面代码。

## 页卡注册与依赖

1. 在 `config/cells.js` 声明页卡名称、图标、描述。暂不展示的页卡可加 `"hidden": true`，目录中隐藏且不从上次打开记录恢复；注册配置、页卡代码和回归覆盖保留。独有依赖写入 `dependencies`，路径相对 `cells/<id>/`，按数组顺序执行。多个页卡共用、但不必在 `main.html` 预载的脚本写入 `sharedDependencies`（相对 `shared/` 的 `.js` 路径），加载器在页卡依赖之前按序载入且同一文件只加载一次，打包脚本同步校验路径。
   首次打开时需并行下载多个脚本的页卡可加 `"preload": {"style": ["style.css"], "image": ["assets/sign.webp"]}`（参考 eggGuard）。HTTP(S) 下点击时预取脚本和列出的页内资源，仍按原顺序执行。点击复用低优先级预取资源，不提前执行业务脚本或挂载。省流量或 2G 跳过游戏预取。双击本地入口沿用逐个加载。恐龙蛋保卫战的 PNG 原图保存在 `out/assets/egg-guard-source/`，运行时使用同尺寸 WebP。
2. 在 `config/sections.js` 的一个分组中将 ID 加入 `cellIds`。调整顺序或移动分组只改这里。两份配置的常量值用严格 JSON，供打包脚本读取。
3. 未指定 `page` 的自定义页卡由 `shared/cells.js` 在依赖之后加载 `template.js` 和 `index.js`。目录名、配置 ID、`cellTemplates.<id>` 和 `cells.<id>` 的注册名保持一致。用 `registerSlides` 生成模板时，在页卡配置中设 `"template": false`，可省略 `template.js`。
4. `styles` 中的 CSS 路径相对 `main.html`。页卡只引用自身目录和 `shared/` 的资源。需要跨页复用的逻辑或样式提取到 `shared/`，不要跨页卡引用私有文件。普通脚本共享全局作用域，页卡内部状态放在 `mount` 闭包里，独立题库与规则脚本的顶层名称要能区分页卡。

## 挂载、切页与存档

- `mount(root, window)` 在隐藏的宿主内同步初始化，成功后实例会复用。查询限定在传入的 ShadowRoot 内。依赖可见尺寸或焦点的操作放在 `root.host` 的 `study-cell-open` 回调中，避免重复绑定。
- 页卡级快捷键由 `mount` 返回 `{onKeyDown}`，外壳只转发给当前页。仅在棋盘或输入框聚焦时生效的按键就近绑定，保留 Tab 和组合键。不要给页卡挂全局键盘监听、把处理函数写到 `window` 或在模板中写内联事件。
- 在 `root.host` 的 `study-cell-hide` 回调中暂停计时、停止音频并取消拖放和演示。切页、换题或重置后，旧异步回调不能再改题目或计分。计时练习返回时保留原题、答案和剩余时间。
- 改动导航时，以最后一次导航请求为准。新页挂载成功后再切换、缓存并记录当前页。失败时清理临时宿主，保留原页和存档，允许重试。
- 有存档的页卡应按需校验题目标识、数据结构和值域，再恢复进度。处理旧格式、损坏数据或存储不可用的情况，只回退受影响的状态，避免用初始化的空数据覆盖有效进度。

## 共享组件接入细节

新增或修改游戏音乐、音效、自动朗读前，先读[音频播放与 vivo 兼容规则](docs/audio-playback.md)。iPad 音乐和主要打击音效优先使用原生播放器，其他网络版短循环背景音乐优先直接解码播放。媒体元素报告播放成功仍可能无声。

- 朗读页卡在 `sharedDependencies` 声明 `voice-assets.js`，挂载时创建 `const speaker = createSpeechPlayer(win, {onState})`，默认由共享音频库提供录音。用 `speaker.play({text:'山', lang:'zh-CN'})` 播放。数字另加载 `audio/digits/zh-CN.js` 并指定 `clip:'digit'`。特殊排程先用 `VoiceAssets.decodeDigit` 取音，再传 `clip:{context,buffer,time}`。暂停、切页时调用 `speaker.stop()`。
- 自定义引擎通过 `createSpeechPlayer(win, {engine, onState})` 注入。签名为 `engine({text,lang,rate,clip}, {signal,started,done,fail,unsupported})`。播放开始和结束分别调用 `started()` 和 `done()`，失败调用 `fail()`，无对应资源调用 `unsupported()`。用 `signal` 取消请求，异步加载后检查 `signal.aborted`。主动停止的 `idle` 不触发自动推进。

- 限时作答复用 `shared/countdown.js` 的 `mountCountdown(root, label, {onExpire, pauseOnHide, format})`。每个独立计时器挂载一次，可传入 `format(seconds)` 自定义剩余秒数文案（如星球保卫战的分秒显示）。每题用 `start(毫秒数)` 开始，提前结束用 `stop()`，输入时检查 `expired`。默认切页取消（听声拼火车），设置 `pauseOnHide: true` 则切页暂停、回来续计（计时口算），`elapsed` 只算实际作答毫秒。到期时先清理本轮计时器，再调用回调。`onExpire` 内可以直接开始下一题。
- 讲台复用 `shared/lecture-template.js` 的 `lectureTemplate(title, {content, actions})` 和 `shared/lecture.css`，图示组用 `lecture-diagram`。使用大按钮、分步呈现。课名显示在左侧目录，并作为右侧讲解区域的无障碍名称。分步播放可用 `registerSlides`。
- 钟面与一天时间带参考 `cells/clockIntro/`。`main.html` 按 `shared/clock-core.js`、`shared/clock.js`、`shared/day-band.js` 顺序引入。钟面以 `time` 等选项挂载，生命周期由页卡监听 `study-cell-hide/open` 调用 `cancelDrag`、`setPaused`。时间带拖动时通过 `onGestureStart → onPreview → onConfirm/onCancel → onGestureEnd` 接到 `clock.beginExternalGesture/previewTime/setTime/cancelExternalGesture/endExternalGesture`，保证拖动期间自动走秒不抢时刻、松手前先解除回写限制、取消回到起点；生活图标按钮叠放在环盘上，用 `ClockCore.layoutRingMarkers` 按环盘实际尺寸排布：默认落在半径 39% 的活动主环，若与已放置图标的像素距离小于 46px（44px 按钮 + 2px 间隙）则退到内圈 9.5%（内环内部）或圆心 0%，并用 `#clock-event-links` 引线连回主环对应时刻；排布按事件时长从长到短（睡觉、上学优先占主环），当前早饭 07:00 与上学 08:00 仅隔 1 小时，因此早饭落在内圈 9.5% 并带引线；图标用 `left/top: calc(var(--x/--y) - 22px)` 居中，不能用 transform 覆盖共享按钮的按压缩放，否则按下时位移会丢失点击；页卡在绑定完成后显式调用一次 `render(clock.time)`。布局默认钟面与环形时间盘横向并排，`.clock-page` 容器窄于 460px 时通过容器查询改为竖向；开关行顺序为「显示秒针」「秒针自动走」「显示事件环」（事件环在最右侧）；“显示秒针”（`showSeconds: false`）与“显示事件环”（`#clock-show-ring`、`hidden`、`clock-page--no-ring`）默认关闭，隐藏秒针时同时禁用“秒针自动走”，关闭事件环时隐藏右侧圆环并放大居中钟面，打开时立即重排事件图标。场景词、事件表、图标与布局留在页卡，角度与时段文案留在 `ClockCore`。内环（半径 25、线宽 3.5）只画昼夜两段，并在正上 06:00、正下 18:00 放置半径 25% 的日出/日落小图标（`.clock-event--sky`，32px，不占外环分段）；外环（半径 39、线宽 4.5）画活动分段，分段由事件 `intervals` 扁平化得到，长度对应真实持续时间（如早饭 30 分钟、午饭 60 分钟、上学 08–12 与 13–16 两段、睡觉 21–06 共 9 小时），五类活动（早饭、上学、午饭、晚饭、睡觉）分别用 `--clock-activity-*` 令牌着色；日出 06:00–06:30 与日落 18:00–18:30 仍作为可点击场景事件保留读数，但不画在外环。
- 两位数加减参考 `cells/twoDigitAddSub/`。每组 2 题（一道加法、一道减法），默认加法，题签可切换；每题随机取两位数加减两位数或两位数加减一位数，均不进位、不退位。先沿用十位、个位印章标记算式里实际出现的数字（可点选印章再点数字，也可把印章直接拖到数字上；一位数没有十位数字，不需要标记）。标错或印章拖到错误数字时，该数字所在位置 `data-answer-shake` 抖动提示，不标记；标记只改变原算式，下方并排的十位、个位小算式仍为空槽。标记完成后支持手动拖拽：当前数位的来源数字可拖到小算式空格，拖到其他数位、另一空格或已填空格时目标位置抖动提示，拖对空格立即填入并画出引线，两个数字都填好后直接显示结果；小算式结果可拖到等号后对应得数位，拖到错误得数位时该得数位抖动，拖对后立即连线并推进到下一数位。点「▶ 算个位 / 算十位」的自动演示仍保留，若已手动填入部分数字，演示只处理剩余数字。按先个位、后十位的顺序，点「▶ 算个位 / 算十位」或当前高亮卡片，各段动画串行执行：逐个来源数字先用 `drawTeachingWire` 画出引线，再用 `moveTeachingNumberAlong` 让它沿箭头落入小算式空格，落位后立即填入对应空格（一位数的隐式 0 随十位数字同时出现），第一个填好后再处理第二个；两个来源数字都落位后小算式直接显示结果，不再播放合并动画；随后从结果格上方画出引线，用 `moveTeachingNumberAlong` 把小算式结果沿箭头移到等号后大算式的对应数位。来源引线与结果引线共用同一条曲线函数，来源箭头落在对应空格的外侧上方，箭头固定在用户坐标中，避免同一张卡的两个箭头重合。一位数在十位小算式里用虚线 0 参与运算，不画来源引线，也不提前出现。数字标签和结果只用角色令牌。
- 100 以内加减法参考 `cells/hundredMath/`。每组 10 道随机例题。该页与「认识十位和个位」都在 `styles` 中显式加载 `shared/place-tray.css`，共用 `.place-tray` 和 `.place-outline`，每组两排、每排 5 颗圆点，用 `--place-dot-size` 和 `--place-dot-gap` 调整大小与间距。用 `hundredSteps` 生成各步。点选或拖放一次移一颗个位圆点或一整组十位圆点，合十与拆十各移动一整组。演示用 `moveTenDot` 依次搬完当前步骤剩余的教具，每次落位更新数位和剩余数量。拖动沿用公共落位动画，不再重复播放搬移。
- 用户主动拖放优先复用 `shared/drag-move.js` 的 `mountDragMove(root, options)` 和 `shared/drag-move.css`。共享组件处理指针手势、拖影、落点检测、回退和切页清理。页卡通过 `data-drag`、`data-drop` 标记物件与目标，以 `canDrop`、`onDrop` 提供放置规则和题目状态更新；`canDrop` 只检查目标是否可操作，对错统一由页卡的 `commitPlacement` 判定。可选 `canDrag(source)` 在会话开始时按当前状态拒绝暂不可拖的来源；可选 `cancelOnResize: true` 在视口变化时取消当前手势；可选 `hitTest(target, x, y)` 接管命中规则（外接矩形相同的三角形槽按 SVG 本地坐标与实际轮廓命中，靠近边界保持上一个有效目标），省略时沿用原外接矩形 + 最小面积规则；`onDrop` 同步返回 `false` 时拖影回原位而非朝错目标收拢，返回 `true` 或 `undefined` 时沿用落位，旧调用方默认行为不变。拖放、点选和键盘共用页卡的放置逻辑，判题由页卡负责。换题或重置前可调用返回的 `cancel()`。触屏拖影默认上移 46px，十格框等精确落格场景可传 `touchLift: 0`，让落点跟随指尖。
- 数据框与键盘只能通过 [输入协议](shared/exercise-input.js) 通信，禁止互传组件方法、实例、DOM 或查询对方的节点。每个页卡挂载时创建独立的 `const {source, target} = createExerciseInputChannel()`。键盘用 `mountExerciseKeypad(keypadRoot, {source})`，星球保卫战用 `mountExerciseKeypad(keypadRoot, {source, zeroLast: true})` 将 0 排在 9 后，默认仍从 0 开始。可选 `symbolLabel(symbol, index)` 为图片键提供读屏名称，`renderSymbol(button, symbol)` 绘制图片键内容，返回的 `onKeyDown` 交给页卡快捷键入口。输入源只发 digit、symbol、backspace、confirm 动作，数据框只发布可用符号、可输入的最大数字和确认键状态。

## 练习题卡与判分

- 综合练习数列小节通过 `{type: 'sequence', questions: makeSequenceBatch, showUnderline: true, explainAfterSubmit: true}` 启用提交后解惑。改答或换题撤销入口。弹层复用 [公共组件](docs/study-dialog.md)，保持原题、得分和讲台状态独立。标准页可通过渲染器的 `dependencies(content)` 按需加载共享脚本。

- 批量练习复用 `shared/pages/exercise.js`，由 `shared/exercise-batch.js` 提供算式出题与判分。两位数非进退位题库使用 `twoDigitPool(plus, short)`，需要打乱时先复制数组。复用口算布局时加载 `shared/exercise-layout.css`。保留各页题量、难度和计分单位，例如综合练习按空计分，交换律练习按题计分。
- 题目规则与显示分开，提示、判题和通关共用同一套约束。区分空白、数字 0 和错误答案。改答或清空时撤销受影响的判定和旧总分，重复提交不重复计分。
- 自行组合填空练习时，加载 `shared/exercise-answer.css`，在题目区域调用一次 `mountExerciseAnswers(root)`。整题容器标记 `data-exercise-question`，多空题使用 `data-exercise-question="multiple"`，答案格使用 `.ans-input`。棋盘等需要精确点选的区域可设 `selectOnBackground: false`。
- 默认点题卡背景时按 DOM 顺序聚焦本题首个未填空格，填完则回到首格。使用 `preventScroll` 保持位置稳定。直接点格或 Tab 聚焦以该格为准。
- 题卡默认只标出当前答案格。原有整题底色的题卡加上 `data-exercise-question-background`，选中时切换整题底色并加描边。无整题底色的题目保留原有图形和数格底色。
- 答案格紧贴相邻格边线时，在题目容器上标记 `data-exercise-static-selection`，用静态选中样式保持边线稳定。
- 批量练习默认选中首空，按位退格可退回上一个自动跳过的答案，填完后提示手动提交。综合练习配置 `stayOnEdit: true`，手动选中完整答案后改答留在原格，删空重填也不跳格或滚动；手动选择未填完整的格子后恢复自动跳格。独立接入时用 `mountExerciseAnswers(root, {wrap: true})` 让 `selectNext()` 在末尾回查漏答和未填满指定位数的答案。
- 逐位输入使用 `mountExerciseAnswers(form, {target, wrap: true, onWrite, onMove})`。用 `onWrite(input, value)` 同步输入框和数据。可选的 `symbolsFor(input)` 和 `maxNumber(input)` 分别提供符号集合和多解题数值上限。填满 `data-digits` 位后自动跳到后续未填空格，换题时用 `select(null)` 或 `select(input)` 重置选中。禁用系统软键盘的答题框使用 `readonly inputmode="none"`。

## 按改动范围验证

按本次改动选择所有适用的行。仅改文档时核对相关路径、命令和事实即可。新增或迁移页卡时，用 `git status --short -uall` 核对新增、删除和引用的文件。打包读取工作区，未跟踪的文件也会参与本地测试。

| 改动范围 | 验证要点 |
| --- | --- |
| 配置、页卡、共享代码或打包逻辑 | 运行 `python3 tests/test_pages.py`。它在临时目录打包并校验配置与资源，用独立 Chrome 配置从 `file://` 打开打包后的测试页并遍历所有页卡，检查按键隔离、计时、判题和挂载重试。新增页卡时，在 `tests/pages.js` 补关键交互断言。可用 `CHROME_BIN` 指定浏览器。 |
| JavaScript 或交互 | 可用 `node --check 路径.js` 检查改动脚本的语法。打开实际页卡，验证往返切页、快速操作和适用的换题、重置、重播、提交。修复缺陷时优先在 `tests/pages.js` 补能复现原问题的断言。 |
| 导航、加载或资源路径 | 核对分组、顺序和入口。分别验证本地直开和打包后从 HTTP 子目录打开。改动加载器时模拟资源失败再重试，并检查快速切页和重复进入。 |
| 星球保卫战词库或录音 | 先读[静态语音制作流程](docs/star-guard-speech.md)。新增词条时同步题库、预期清单和测试，保留原生 48 kbps MP3，安装前核对旧录音摘要不变。 |
| 练习和题库 | 验证首空、全填、直点、Tab、网页键盘及换题后的选中态。检查可解性、漏答、错答、全对、改答后重判和实际计分单位。 |
| 布局或交互 | 检查手机竖屏、平板横竖屏和桌面宽屏，确保无横向溢出、按钮可换行、触屏可操作。交付时区分桌面模拟与 Android / iPad 真机。 |
| 新增页卡或修改配色、图示、动效 | 完成下方「视觉与交互验收」的相关项。 |

## Bootstrap

- 本地样式固定为 [Bootstrap 5.3.9](https://github.com/twbs/bootstrap/releases/tag/v5.3.9)，发行文件来自 `https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/css/`。许可证在 `shared/vendor/bootstrap/LICENSE`。`bootstrap.min.css` 的 SHA-256 为 `9caac977a0af0c2229abd397eee3345899c4020da2a1a0b711c1cc543fe3719d`。
- 主页面和页卡都按 Bootstrap CSS、项目样式、公共按钮反馈的顺序加载。页卡只在各自的 Shadow DOM 内加载本地 CSS。统一操作按钮使用 `btn ui-button`，品牌配色通过公共按钮变量映射。项目自定义类使用语义名称，Bootstrap 类仅用于实际采用的控件和工具类。
- 当前控件使用 CSS 与已有交互脚本。以后需要 Bootstrap 插件时，按需接入同版本的本地 JS，并在 Shadow DOM 内对实际元素显式初始化。

## 配色

新增控件逐部分按下列四问推导颜色。运行时角色令牌以 [`shared/theme.css`](shared/theme.css) 为准，更多推导示例见 [`docs/color-system.md`](docs/color-system.md) 第 7 节，验收见第 8 节。

1. **这一部分做什么？** 将控件拆成底面、文字、边线、操作、状态和图形。大面积优先用浅色，外壳底用 `--surface-canvas`，卡片用 `--surface-card`，凹槽用 `--surface-inset`。正文用 `--text-body`，辅助说明用 `--text-muted`。分隔线用 `--border-subtle`，可点击、可输入或可放置的边界用 `--border-control`，棋盘格和教学图示外框用 `--border-strong`。较深的填充留给需要识别的图形和主操作。
2. **它属于哪个栏目，还是在传达状态？** 栏目强调用 `--section-*`，讲台绿、口算橙、游戏蓝。跨栏主操作用 `--brand-*`，普通内容以灰阶分层。正确、警告、错误、信息优先用对应的语义角色。提示面配同族浅底和深字，例如 `--warning-soft` 配 `--warning-text`。黄色留给强调图形。一个界面同一时刻只突出一个主操作，优先用位置、字号、字重和留白表达重要性。每屏最多 3 个色相，需要区分更多项时用文字、图标或线型。
3. **它处于什么状态？** 常态、悬停、按下、选中、键盘聚焦和禁用各有明确的反馈。讲台主操作用深绿底暖白字，口算主操作用杏色底、棕字和棕色描边。选中用 `--section-soft` 浅底时，配至少 3:1 的描边或竖条。键盘聚焦保留共享焦点环，禁用沿用共享禁用角色。重要状态同时用文字、图标或形状传达。新增练习默认答对用双线框，答错用虚线框。批量练习不显示边框图例。仅 `addsub`、`makeTenPractice`、`commutativePractice` 沿用 `colorOnly: true`，对错都用实线框，分数仅供读屏。红色留给错误和危险操作。
4. **上面有字吗，和哪一层相邻？** 普通文字对实际底色至少 4.5:1。大字（至少 24px，或至少 18.66px 且加粗）、承载信息的图形和控件边界至少 3:1。填充上有文字时先配对前景和底色，例如口算橙 400 / 500 底配深字。纯图形先比较填充与相邻底色。控件或图形边缘不足 3:1 时，加达标的描边或选更深的同族填充。逐一检查会变色的状态，描边要检查其两侧的实际颜色。

页面 CSS、内联样式、模板 SVG 和脚本生成的颜色都通过角色令牌引用。禁止在控件里直接写 HEX、颜色函数、颜色名或引用原始色阶、旧 `--study-*` 别名。`transparent`、`currentColor`、`inherit` 和 SVG 的 `none` 按其语义使用。缺少角色时，在 `shared/theme.css` 用现有色阶补充语义令牌，记录用途、配对和对比度。

新增栏目先在 `config/sections.js` 注册，再在 `shared/theme.css` 映射现有色系。栏目需要切换外壳时，同步更新 `shared/app.css` 的栏目选择器。游戏外壳暂用旧样式，新游戏页卡仍按蓝色角色令牌开发。

## 按钮规范

- 使用原生 `<button>`。普通操作用 `btn ui-button`，开始和下一步加 `ui-button--primary`，提交加 `ui-button--submit`。按钮类型按表单语义使用 `button` 或 `submit`。
- 讲台和练习在 `.stage-body` 内使用[暖纸配色](docs/color-system.md#暖纸内容区)。统一调整暖白只改 `shared/theme.css` 的 `--paper-white`，组件继续引用各自角色。左侧目录和游戏独立配色。
- 讲台主操作使用 `--lecture-primary-fill` 和 `--lecture-primary-text`，悬停和按压时加深底色。口算使用 `--section-soft`、`--section-text` 和 `--section-action-border`，悬停和按压时加深文字和描边。换题和重播等次要操作用暖白底灰边。
- 口算练习给页卡容器添加 `exercise-buttons`。开始、下一题用 `ui-button--primary`，提交用 `ui-button--submit`。数字键与运算符键复用 `--key-fill`（暖白底）、`--key-border`（灰边）和 `--text-body`，按下复用悬停的浅灰底。
- 填空框 `.ans-input` 复用 `shared/exercise-answer.css`。保留键盘焦点提示，判题样式遵循上方配色约定。
- 普通 `ui-button--primary` 默认取品牌绿。新游戏需要栏目蓝色主按钮时，给容器添加 `game-buttons`，复用 `shared/button-feedback.css` 中已有的交互状态。

## 动效

先判断动效传达的内容，再复用对应实现。页卡直接调用共享组件或样式，效果、时长和缓动由共享实现统一维护。

| 用途 | 复用入口 | 当前效果 |
| --- | --- | --- |
| 按钮按住、松开、取消 | `shared/button-feedback.css`、`shared/app.js` | 缩放 `.96`，`100ms ease-out`。讲台主按钮按下时加深底色，口算主按钮加深文字和描边。其他按钮沿用角色已有的交互样式。新按钮禁用 `filter: brightness()`。 |
| 唯一点击目标 | `shared/button-feedback.js` 和 `shared/button-feedback.css` | 用 `const cue = createTapCue(area)` 绑定题面，手动等待时调用 `cue.update(button)`，退出时调用 `cue.clear()`。可用 `data-tap-cue-part` 指定局部动画。每 2 秒弹跳一轮，落地时轻压，回弹高度依次递减，点击或切换状态时移除。判断题、推进按钮和自动演示不使用。 |
| 答错定位 | `shared/button-feedback.css` 的 `data-answer-shake` | 每次新判错时，错误项在 `180ms ease-out` 内轻微左右移动一次并回到原位，保留错误描边。 |
| 选中答案 | `shared/exercise-answer.css` | `answer-select`，`180ms ease-out`。标记 `data-exercise-static-selection` 的题目用静态选中样式。 |
| 切换讲解步骤 | `shared/slides.js` 的 `registerSlides` | `650ms ease-out` 的淡入和轻微上移。 |
| 演示十格圆点搬移 | `shared/ten-frame.js` 的 `moveTenDot` | 保留共享实现的默认 `850ms` 和缓动。 |
| 台阶成形 | `shared/ten-frame.js` 的 `raiseSequenceTile` | 650ms ease-in-out 改变宽高，底边对齐，字号不变。 |
| 教学数字移位 | `shared/ten-frame.js` 的 `flyTeachingNumber` | 来源数字脉冲 `380ms ease-in-out`，副本飞入目标槽 `1500ms ease-in-out`，完成或取消时移除副本。找规律传入第五个参数 `{keepSourceColor: true}`，副本保持来源数字的颜色。 |
| 绘制教学引线 | `shared/ten-frame.js` 的 `drawTeachingWire` | 路径沿 `stroke-dashoffset` 在 `650ms ease-in-out` 内画出；完成或取消后清除临时虚线偏移，由页卡按状态重绘或移除路径。 |
| 数字沿箭头落位 | `shared/ten-frame.js` 的 `moveTeachingNumberAlong` | 复制来源数字沿采样曲线在 `1400ms ease-in-out` 内移动并缩放到目标字号；完成或取消时移除副本，由页卡显示目标格数字。 |
| 轮廓转正 | `shared/shape-animations.js` 的 `rectifyOutline` | 采样投影轮廓与正视图路径后逐点插值，`900ms ease-in-out`；完成停在正视图，取消恢复投影形状。 |
| SVG 图形沿曲线落位 | `shared/shape-animations.js` 的 `flyShapeAlong` | 与 `moveTeachingNumberAlong` 同节奏，`1400ms ease-in-out`；完成或取消时移除副本，由页卡显示目标槽图形。 |
| 盒子平移滑动 | `shared/shape-animations.js` 的 `slideSolid` | `900ms ease-in-out` 平移一小段后停下；取消复位。 |
| 圆柱立放转横放 / 直线来回滚 / 球换向滚 | `shared/shape-animations.js` 的 `rollSolid` | `1200ms ease-in-out`；`pose: 'lying'` 旋转 90° 并保存姿态，`direction: 'straight'` 沿直线来回滚，`direction: 'turn'` 换向滚；取消立即复位。 |
| 答对后归位 | [shape-animations.js](shared/shape-animations.js) 的 `fitTeachingPiece(source, target, signal)` | 从大图缩至对应落点，前 250ms 保留反馈，随后 500ms ease-in-out，完成或取消恢复原位。 |
| 拼片合并与拆开 | `shared/shape-animations.js` 的 `flyPuzzlePiece` | 演示时沿曲线同步转向与缩放，单程 `1400ms ease-in-out`，拆开反向播放相同帧，取消时移除副本。 |
| 拼片旋转 | `shared/shape-animations.js` 的 `rotatePieceTo` | 独立旋转按钮触发，`900ms ease-in-out` 转 90°；完成写回 `dataset.angle`，取消恢复原角度。 |
| 拖放图形 | `shared/drag-move.js`、`shared/drag-move.css` | 越过 8px 开始拖动。拾取缩放至 1.04，`120ms ease-out`，拖影直接跟随。放下时移到目标中心并淡出，`180ms ease-out`；`onDrop` 同步返回 `false` 时改回原位并淡出。取消或切页时立即清理拖影和监听。 |
| 钟表指针吸附与收拢 | `shared/clock.js` | 时针松手按 `ClockCore.snapHour` 立即提交最近整点，随后三针从旧视觉角度收拢到目标位置，`180ms ease-out`（Web Animations API）；动画只做表现，结束不写时刻，新输入取消旧动画；分针靠近 12 预览磁吸；秒针松手吸附整秒；取消时立即按正式 `T` 重绘。 |
| 移除图形 | `shared/drag-move.css` 的 `study-move-removed` | 移除后原位轮廓在 `180ms ease-out` 内淡至 .35。 |
| 折叠外壳侧栏 | `shared/app.css` 的 `.app`、`shared/app.js` 的 `setCollapsed` | `280ms` 网格列过渡。 |

- 静态状态足以传达信息时，直接用静态反馈。只有教学过程或必要状态反馈无法由共享效果表达时，才在相关共享实现中补充动效。注明触发条件、视觉变化、时长、缓动和完成或取消后的状态，再从页卡调用。
- 页卡禁止自行定义 `@keyframes`、给现有动效覆写时间或缓动、使用 `transition: all`，或新增循环闪烁、摇晃、庆祝粒子等装饰动效。现有游戏效果按存量处理。
- 保持项目既有约定。系统“减少动态效果”设置开启和关闭时，教学动画、按压反馈和页面过渡默认按原定时长和缓动播放。已有减少动态效果分支（唯一点击提示、数列讲解及部分游戏效果）保留各自行为，见[全站 UI 设计规范](docs/ui-design.md)。答题、导航、重置和重播应能正确结束，快速操作和离开页卡时应清理临时状态。

## 视觉与交互验收

新增或修改教学图示前，先查看同栏目最接近的现有页卡及其共享实现。相同教学用途的图形复用现有组件、形状和配色，页卡可按布局调整尺寸和间距。只改动效或交互时，沿用原有图形样式。明确要求新样式，或现有样式无法表达新的教学含义时，优先扩展共享实现。

1. 对照共享令牌和动效入口检查新增或修改的 CSS、模板、脚本以及 SVG。以下命令扫描页卡内常见的硬编码色值与动效写法，运行前将 `makeTen` 换成本次页卡 ID。逐条核对命中项，并检查本次改动的共享文件、颜色关键字及脚本生成的样式。

   ```bash
   rg -ni -g '*.{css,html,js,svg}' \
     -e '#[[:xdigit:]]{3,8}\b|\b(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color(?:-mix)?)\s*\(' \
     -e '@keyframes\b|\b(?:transition|animation)(?:-[\w-]+)?\s*:|(?:\.animate|\brequestAnimationFrame)\s*\(' \
     cells/makeTen
   ```

2. 在手机竖屏、平板和桌面查看实际页卡，核对主操作、普通字、焦点、选中和判题状态。用浏览器计算后的前景色和背景色验证对比度，确认灰度下仍能识别关键状态。对 `colorOnly` 页卡，记录仅凭颜色区分对错的灰度识别限制，并核对读屏分数和答案格的 `aria-invalid`。
3. 改动教学图示时，与同类页卡并排对照，核对形状、填色、描边及白芯等识别细节，同时确认代码引用了共享样式。讲台计数圆点可对照「凑十法」或「加法交换律」，复用 [`shared/lecture.css`](shared/lecture.css) 的实心绿点和白芯蓝点。
4. 用键盘和触摸检查焦点与按压反馈，验证快速重复操作、中途切页和适用的换题、提交、重置或重播。开启和关闭系统“减少动态效果”各检查一次受影响流程。交付时说明用了哪些共享令牌和动效，以及已验证的场景。
5. 在手机、平板和桌面上对比操作前、操作中和完成后的布局，检查按钮是否移位、页面是否意外滚动。遮住说明文字，检查能否从图示看出题意、下一步操作和操作结果。

## 发布

在工程根目录运行 [build_release.py](scripts/build_release.py)。脚本只在本地工作，不上传文件。

| 用途 | 命令 | 成功时的输出 |
| --- | --- | --- |
| 日常校验 | `python3 -B scripts/build_release.py`（可加 `--check`） | 打印「体检通过」，直接检查入口、页卡配置、资源引用和语音，不复制站点或生成快照 |
| 生成版本目录 | `python3 -B scripts/build_release.py --output dist` | 打印版本目录下 `index.html` 的绝对路径，内容相同时复用已有版本 |

`--check` 和 `--output` 不能同时使用。旧命令若依赖输出路径，须加 `--output 目录` 并移除已取消的 `--keep N`。校验失败时停止后续操作。页面回归测试自行使用临时目录，无需预先生成 dist。

- 公共节点发布时用上表的版本目录命令，将两份入口和 `config/`、`cells/`、`shared/` 打包到 `dist/enzostudy-<内容哈希>/`，已有快照不会自动清理。上传整个版本目录并保持目录名，分享命令打印的 `index.html` 对应的公开地址。任一 Cell 内容或资源变化都会生成新目录，入口、脚本和动态样式随之获得新 URL。
- 公共节点的所有 JS 和 CSS（包括版本目录、Bootstrap 和 Shadow DOM 内动态加载的页卡样式）统一返回 `Cache-Control: public, max-age=10`。若 CDN 单独配置 Edge TTL，将其设为 10 秒或设为遵守源站响应头，并移除覆盖该期限的旧规则（如更长的 `s-maxage`）。发布后通过公开 URL 抽查入口脚本和动态页卡样式的响应头。
- 已上传的版本目录保持原样。若需要固定入口，托管端将该入口配置为可重新验证的 `Cache-Control: no-cache`，并在新版上传完成后更新它的跳转目标。直接发布版本目录时，以新版 URL 访问；旧版本链接仍对应旧快照。
