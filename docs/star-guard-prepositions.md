# 星球保卫战 · 英语空间介词练习开发与验收方案

**状态**　已完成两轮方案评审和首版开发，待真机与教研验收。基线为 EnzoStudy 的 `425249c`。本文可独立评审，仓库路径供核对实现。读者包括产品、英语教研、开发和测试 AI。

## 1. 目标与边界

面向约 6 岁的孩子。孩子听到英文问题，观察物体的位置或运动路线，在两个选项中选出符合描述的对象或判断正误，结算时听完整答句。沿用顶部英文文字，允许静音看题，因此成绩反映图文或听力理解，不能单独证明纯听力水平。

- 用户给的参考图只限定词汇范围。按图中实际标签逐项清点，共 17 项，含多词短语。下表列全，画面无需复刻原图。
- 开发方直接制作原创 SVG 图示和短动画，随网站静态资源发布。无需家长提供素材，无运行时生成服务或外部图库依赖。
- 建议入口为「星球保卫战 → 英语练习 → 问答」，并沿用英语综合抽题。首版不另设菜单，不扩展单词含义、拼写、跨科混合或改变计分规则。
- **首版建议**每项新增 2 题，共 34 题，原有 108 题全部保留。首版已按下表接入题库，实际使用方式见[英语题库说明](star-guard-english.md)。

## 2. 如何证明题目考到了介词

每道题先写出参照物、目标关系和唯一正确答案，再画图。每个考点至少有一组对照，不能靠对象名称、颜色、选项位置、动词或固定场景猜中。

1. **同图换词**。猫在桌下，狗在桌上。问 “Which animal is under the table?” 选猫，问 “Which animal is on the table?” 选狗。只替换介词，正确对象翻转。
2. **同问换图**。仍问 under，交换猫狗位置，改选狗。两题是独立题卡，使用不同场景键和题号，运行时只随机左右按钮，不临时交换图而忘记更新答案。
3. **路径对照**。同一球、同一盒子、同一问句 “Does the ball roll into the box?”。从外进内选 Yes，从内出外选 No。后一题反馈 “No, it rolls out of the box.”。两段动画保持相同大小、时长和视角，不能用停帧代替完整路径。
4. **同图双问审查**。每幅图用下表主问和附录对照问各问一次，只有关系词变化，两个答案必须不同。审核员看不到答案表，记录两次选择及排除依据。再验算只选最靠近地标、最显眼、运动最远者等策略，有稳定捷径就改画。问句挖空后不通顺，不能以此作为通过依据。二选一仍可猜中或用反义词排除，单次答对不能证明掌握。

## 3. 首版题目设计表

每行 A、B 使用同一句英文。对象题 B 交换两个对象的空间角色，按钮仍为原来的两个对象。判断题 B 按表改变路径或布局。A、B 仅标识设计稿，出题时打散。下表给出预期键，完整答句见附录，录音前逐题审校。

| 考点 | 英文问句 | A 场景 | B 变化 | 正确键 A / B |
| --- | --- | --- | --- | --- |
| in | Which animal is in the basket? | 猫在篮内露出头，狗紧挨篮外侧 | 互换 | cat / dog |
| on | Which animal is on the table? | 狗脚贴桌面，猫在桌下 | 互换 | dog / cat |
| under | Which animal is under the table? | 与 on 共用桌子图 | 互换 | cat / dog |
| behind | Which animal is behind the tree? | 兔子被树干挡住半身，猫在树旁完整可见 | 互换，保留可辨的耳朵和脸 | rabbit / cat |
| beside | Which animal is beside the chair? | 狗紧挨椅子侧面，猫坐在椅面 | 互换 | dog / cat |
| above | Which shape is above the line? | 星星在线上方，月亮在线下方，均不接触线 | 互换 | star / moon |
| below | Which shape is below the line? | 与 above 共用水平线图 | 互换 | moon / star |
| between | Which animal is between the boxes? | 两箱分列小鸭左右，青蛙在两箱后方，偏外侧（斜俯视） | 互换 | duck / frog |
| among | Which animal is among the flowers? | 兔子置身一片花丛，猫紧靠花丛外缘 | 互换 | rabbit / cat |
| around | Are the stars around the moon? | 多颗星围月亮一圈 | 同样多的星排在月亮一侧 | Yes / No |
| into | Does the ball roll into the box? | 球从外滚入开口盒并停在里面 | 从里面滚出来 | Yes / No |
| out of | Does the ball roll out of the box? | 与 into 的 A 共用入盒动画 | 从里面滚出来 | No / Yes |
| towards | Does the ball roll towards the box? | 球与盒子的距离变大 | 距离变小，停在外面 | No / Yes |
| away from | Does the ball roll away from the box? | 与 towards 的 A 共用远离动画 | 靠近但不接触 | Yes / No |
| over | Does the bird fly over the gate? | 鸟从门洞飞过 | 鸟从门顶上方越过 | No / Yes |
| through | Does the bird fly through the gate? | 与 over 的 A 共用穿门动画 | 从门顶上方越过 | Yes / No |
| across | Does the duck swim across the river? | 鸭子沿同一岸游动 | 从一岸游到对岸 | No / Yes |

**语义约束**　以上是本版选取的典型用法。避免用 above 与 over、under 与 below 作互斥选项。between 选两个分开的参照物，among 选一个群体，不教成绝对的数量规则。around 本版只考环绕分布。over 与 through 需用能看清门顶与门洞的视角。across 要看得见两岸。避免把左右移动方向本身变成答案，复核镜像后的语义。

## 4. 游戏内呈现与时序

- 复用问答的图示位置和双按钮。图中对象靠轮廓可辨，颜色只做辅助。按钮沿用图标加英文或 Yes / No。作答前不显示译文、答案高亮或暗示正误的配色。图与按钮的动物特征须一致。
- **保留全幅战场**。横竖屏均不缩放或平移战场，不另开图示栏。介词题飞碟从左右外侧轨道随机入场，图示固定在对侧，直到换题。转屏只重新计算大小和位置，重听、暂停、恢复均不换边。普通题保持原轨道。
- 静态题立即显示。动作题从可辨起点出发，建议起止各停 300 ms、运动约 1.2 秒。首读与演示并行，**两者都结束后才开始下落**。保留首读抢答，提前结算、暂停、切页、重开时取消或冻结相应任务，避免旧回调触发新题。
- 下落时保留起终点及方向线索。重听问句时同步重演，沿用当前下落计时，不重置进度。结算阶段重听只播答句。静音、音频失败或系统减少动态效果时，提供带方向箭头和起终点的静态分步图，文字可读，无需等待失效的播放器。静音中途切换不能导致重复下落。
- 错选沿用重试，结算时给完整英文答句，明确目标关系。例 “The cat is under the table.” 或 “Yes, it rolls into the box.”。保留现有结算等待和答句重听规则。报告用可理解的场景摘要加问句，不能只显示内部键。

### 窄屏与绘图约束

英文问答在原顶栏内显示，最多两行。内容宽度小于 460 px 时紧凑显示生命并隐藏计分，小于 380 px 时将生命和时间合并到左列，给题干留出宽度。保持顶栏高度不变。

飞碟纵向路程、炮台和星空位置保持不变。仅问号飞碟按屏幕宽度限制大小，保留左右 6% 边距。利用飞碟到中线的距离随下落而递减的特性，在若干进度点分别计算对侧可用宽度和飞碟上方可用高度，选择能放下最大题图的矩形。矮屏也可让题图完全避开整条轨迹的横向范围。

320 px 下，每个可选对象可见外接框至少 24×24 CSS px，关键轮廓至少 2 CSS px。若无法达标，先调整图内构图后复测，仍失败就暂停该图上线，若减题须先同步调整题表、音频盘点和全部验收计数。灰度图由两名独立评审各自辨认对象与路线，均须正确。#task 仅在非专用图示时显示，换题清理 #qaPicture，连续重绘检查两者不重叠。

### 首轮演示与计时的事件约束

把「首读结束」和「首演结束」分别记在当前题，另存是否已放行下落。与结算动画完成标志 animDone 分开。每次回调核对题目实例与播放批次，只有仍在答题、未暂停、两项都满足且从未放行时，才能调用一次 beginDrop。演示不能依赖下落时钟驱动。普通静态题绘制完成即就绪。动作题降级为分步图时，从完整分步图首次可见起重新累计（不抵扣此前的动画时间）至少 1200 ms 有效展示时间，暂停不计，抢答除外。使用独立 JS 计时和取消句柄驱动 demoEnd，animationEnd 仅表示结算动画完成。重听不重新设置首演等待。

| 复现顺序 | 必须观察到的结果 |
| --- | --- |
| 首读先结束 → 演示中暂停 → 恢复 | 不得因语音已进入 fall 而直接 restart。演示从暂停点继续，到终点才放行 |
| 演示先结束 → 首读中暂停 → 恢复 | 保留终点图，从头重播首读，播完放行 |
| 首读中静音或超时 → 迟到的播放回调 | 切到完整分步图，语音等待解除，仅放行一次。减少动态效果只替代动画，有声时仍等首读 |
| 首读中答错 → 重试命中 → 旧演示结束 | 答错可重试，命中立即作废首轮任务，不能再下落。答句与命中动画都完成才换题 |
| 下落中重听 → 暂停 → 恢复 | 记录已下落时长，恢复原计时，不再经过首轮等待。重听被打断时展示路径摘要 |
| 下落中重听 → 静音 → 恢复声音 | 取消重听与重演，保留静态路径，原下落计时继续，不追加首演等待、不自动重播、不重复放行 |
| 切页、重开、整局到时或耗尽生命 → 迟到回调 | 释放动画和音频任务，禁止旧题复活、越过结束界面或推进新题 |


## 5. 开发步骤与交付物

1. **冻结题稿**。按第 3 节建立 34 行清单，记录考点、对照题号、场景键、问句、正确键、干扰键、完整答句及场景摘要。按第 2 节双向核对。确认句子后再制作录音。
2. **验证原型**。用原生 SVG、共享颜色令牌和本地脚本完成全部 24 个场景原型，可先用花丛、穿门和横渡三例验证布局，在真实战斗界面留存窄屏及平板截图、动作起中终三帧。先评审可辨性，再批量复用场景。
3. **接题库**。按 [英语题库说明](star-guard-english.md) 在 [qa.js](../cells/starGuard/qa.js) 的 guardQaRows 追加七列数据。建议用独立 prep 前缀，配套场景表保存对应关系及描述。guardQaDeck 当前只为 pos、col 生成 picture，须显式接入新场景，drawQaPicture 遇到未知键应在校验阶段报错，不能误画成旧盒子。新题固定存档格式为 `听问答 <id> · 1 × <场景键> · <问句>`。发布后不改以上字段，必要变更先迁移。旧键保持原样。新场景表直接提供非空 icon 摘要和 reportPrompt（摘要加问句），不经词库拆词，测试按 ID 定位。
4. **实现交互**。在 [index.js](../cells/starGuard/index.js) 的 beginQa、clearQa 和 [qa.js](../cells/starGuard/qa.js) 的 createQaTurn 接入演示及取消逻辑。沿用一题一个生命周期和原有播放器。若分拆脚本，按需更新 config/cells.js 的 dependencies 和测试脚本加载清单，核对构建校验，不在 main.html 重复注册按需脚本。横竖屏重绘保持当前题和进度。
5. **录音与打包**。问句和答句按全文去重，复用已有录音。新增整句按现行 en-US-AriaNeural、速率 -12%、24 kHz 单声道 48 kbps MP3 制作，放入 cells/starGuard/audio/qa/，登记 [qaAudio.js](../cells/starGuard/qaAudio.js) 的编号、文本、时长、摘要和音色信息。逐条听首尾，尤其是 out of、away from。无需为此把短语加入拼写词库。
6. **回归与交接**。更新题库说明、[题卡测试](../tests/check_guard_cards.js)、[页面测试](../tests/pages.js) 和受影响的音频检查。仅在 A8 验收和交付时用 [构建脚本](../scripts/build_release.py) 加 `--output dist` 生成完整版本目录。日常校验省略该参数。交付代码、题表、素材、测试日志和设备证据。实际上传发布另行执行，不能只上传 main.html。

七列数据示意，以下两行只展示入盒考点的对照关系，已接入对应录音和图示。

```json
[
  ["prepInto01","ballEnter",1,"Does the ball roll into the box?","Yes","No","Yes, it rolls into the box."],
  ["prepInto02","ballExit",1,"Does the ball roll into the box?","No","Yes","No, it rolls out of the box."]
]
```

## 6. 验收清单

以下数值按 34 题提案计算。若调整题量，先同步更新题表与预期。每项记录通过、失败或未测，未测项附原因。本文列的是未来实现的验收条件。

| 编号 | 操作 | 通过标准与证据 |
| --- | --- | --- |
| A1 教研 | 独立审阅全部 A/B 对照，按附录执行同图双问并记录评审人和结论 | 17 项各 2 题，34 题都能说明唯一解，换图后答案翻转。附逐题审核表，标明歧义和修订 |
| A2 数据 | 遍历问答整袋，检查场景、答案及复习键 | 142 个唯一 ID、142 个唯一存档键，逐题检查场景键映射和同问异图报告，原 108 题含 48 道 adv 保留。每题两键不同，恰一键命中。新增 20 静态、14 动作，场景及报告无缺失，旧 pos01–04 仍正常 |
| A3 抽题 | 固定洗牌顺序，无错题干预时跑英语综合 426 次，再载入新旧错题复测 | 71 组六题，每组词义、拼写、问答各 2 次，无同类三连，覆盖 142 道问答。新旧错题可优先复习，同问异图不串题。跨科混合仍无问答 |
| A4 图示 | 按第 4 节尺寸和双人识别标准对每个场景核对起点、路径、终点和遮挡，在灰度及减少动态效果下复查 | 两个对象可辨，静态分步图与动画答案相同。动画不被飞碟移动误解，首尾方向无歧义。附每组场景截图或三帧图 |
| A5 时序 | 自动化覆盖第 4 节事件表，断言分步图第 1199 ms 不下落、满 1200 ms 且语音就绪后只下落一次。另测接近落地重听、暂停 2 秒恢复、语音先结束、演示先结束、抢答、连点重听、错误重试、暂停恢复、中途静音、切页重入和重开 | 正常首读与演示都完成后下落一次。抢答结算后无迟到下落。暂停无进度漂移，重听不延长答题时间，无重叠音频、重复扣血、重复计分或遗留图层 |
| A6 声音 | 新增句子逐条记录时长及试听结果，不足 1 秒或显著偏短的二次核听，并模拟缺音、超时与静音 | 文本、语音、场景、反馈一致，无吞词或截断。失败可看题、作答、结算和进入下一题。答句正常结束保留 800 ms 重听窗口，静音或失败时至少显示 1.5 秒 |
| A7 设备 | 至少检查 320×568、390×844、844×390、820×1180、1280×720，另在 vivo 原生浏览器与安卓 Chrome 实测有声首题、重听、暂停和转屏 | 遍历 142 题问句及答句，断言 round 文本与原句相等、无省略，scrollHeight 和 scrollWidth 分别不超过 clientHeight 和 clientWidth。字体加载完成及转屏后重测统一高度，核对飞碟起终点、底座与按钮无意外重叠，附最窄屏截图，生命、暂停等顶部整行无额外留白，飞碟外沿距左右边界至少画幅宽度的 6%，图示和按钮无遮挡。触摸与键盘可作答。记录设备和版本，模拟结果不能替代真机 |
| A8 发布 | 断开外网后直开 main.html，再以 HTTP 子目录访问打包版本，复测新旧题及新录音 | 逐项核对打包清单，新 SVG、脚本、整句 MP3 全来自本地或本站，资源无缺失，无外站请求依赖。提交构建目录名、测试命令结果和未验证项 |

在仓库根目录执行以下命令，全部退出码为 0，另附人工教研、试听和设备验收结果。

```sh
node tests/check_guard_cards.js
python3 -B tests/test_star_guard_audio.py
python3 -B tests/test_pages.py
python3 -B scripts/build_release.py --output dist
```

## 7. 给评审 AI 的任务

请先给出「可实施 / 修改后实施 / 需重新设计」及理由。逐条引用章节、考点或验收编号，按阻断、重要、建议分级。每条写明问题、可复现反例、最小修改和验证办法。区分文档已确认的范围、建议默认值及需要实测的假设。没有运行环境时明确标记未验证。

重点检查以下问题。

1. 哪些场景存在第二种合理解释？能否只凭名词、动词、固定配色或出题顺序猜对？请给替换问句或替代画法。
2. 34 道新增题占问答池约 24%。随机混排能否满足练习频率？是否有必要另加专项，收益是否抵得过入口和复习逻辑的成本？
3. 飞碟内能否看清花丛、门洞和两岸？如果原型失败，建议怎样在不挤压现有控件的情况下呈现？
4. 首读与演示并行、静态降级、抢答和暂停的组合是否会造成卡题或跳题？给出最小事件序列和应补的自动化断言。
5. 题号、场景、错题存档、整句音频和离线打包之间有没有遗漏的依赖？哪些验收项无法客观判断，应如何改写？


## 附录 · 34 张题卡与场景登记

按考点关联第 3 节的唯一问句。相同 ID 前缀的 01 与 02 互为换图对照。另按场景键查找同图换词题号，没有对应题号的只做口头盲审。下表每行一题，数字 01、02 分别对应 A、B。摘要也作为场景键的绘制说明。对照列仅用于盲审，把主问中的介词替换成所列短语，预期答案为该行干扰键。对照问不额外入库或录音。around 的对照问为 “Are the stars on one side of the moon?”，指所有星星是否都在月亮同一侧。

| ID | 考点 | 类型 | 场景键 | 报告摘要 | 正确键 | 干扰键 | 答句 | 对照替换 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| prepIn01 | in | 静态 | basketA | 猫在篮内，狗挨篮外 | cat | dog | The cat is in the basket. | beside |
| prepIn02 | in | 静态 | basketB | 狗在篮内，猫挨篮外 | dog | cat | The dog is in the basket. | beside |
| prepOn01 | on | 静态 | tableA | 狗在桌上，猫在桌下 | dog | cat | The dog is on the table. | under |
| prepOn02 | on | 静态 | tableB | 猫在桌上，狗在桌下 | cat | dog | The cat is on the table. | under |
| prepUnder01 | under | 静态 | tableA | 狗在桌上，猫在桌下 | cat | dog | The cat is under the table. | on |
| prepUnder02 | under | 静态 | tableB | 猫在桌上，狗在桌下 | dog | cat | The dog is under the table. | on |
| prepBehind01 | behind | 静态 | treeA | 兔在树后，猫在树旁 | rabbit | cat | The rabbit is behind the tree. | beside |
| prepBehind02 | behind | 静态 | treeB | 猫在树后，兔在树旁 | cat | rabbit | The cat is behind the tree. | beside |
| prepBeside01 | beside | 静态 | chairA | 狗在椅旁，猫在椅上 | dog | cat | The dog is beside the chair. | on |
| prepBeside02 | beside | 静态 | chairB | 猫在椅旁，狗在椅上 | cat | dog | The cat is beside the chair. | on |
| prepAbove01 | above | 静态 | lineA | 星在线上方，月在线下方 | star | moon | The star is above the line. | below |
| prepAbove02 | above | 静态 | lineB | 月在线上方，星在线下方 | moon | star | The moon is above the line. | below |
| prepBelow01 | below | 静态 | lineA | 星在线上方，月在线下方 | moon | star | The moon is below the line. | above |
| prepBelow02 | below | 静态 | lineB | 月在线上方，星在线下方 | star | moon | The star is below the line. | above |
| prepBetween01 | between | 静态 | boxesA | 鸭在两箱之间，蛙紧靠箱后 | duck | frog | The duck is between the boxes. | behind |
| prepBetween02 | between | 静态 | boxesB | 蛙在两箱之间，鸭紧靠箱后 | frog | duck | The frog is between the boxes. | behind |
| prepAmong01 | among | 静态 | flowersA | 兔在花丛中，猫在花丛旁 | rabbit | cat | The rabbit is among the flowers. | beside |
| prepAmong02 | among | 静态 | flowersB | 猫在花丛中，兔在花丛旁 | cat | rabbit | The cat is among the flowers. | beside |
| prepAround01 | around | 静态 | starsA | 星星围月成圈 | Yes | No | Yes, they are around the moon. | on one side of |
| prepAround02 | around | 静态 | starsB | 星星排在月亮上方 | No | Yes | No, they are on one side of the moon. | on one side of |
| prepInto01 | into | 动作 | ballEnter | 球滚进盒内 | Yes | No | Yes, it rolls into the box. | out of |
| prepInto02 | into | 动作 | ballExit | 球滚出盒子 | No | Yes | No, it rolls out of the box. | out of |
| prepOutOf01 | out of | 动作 | ballEnter | 球滚进盒内 | No | Yes | No, it rolls into the box. | into |
| prepOutOf02 | out of | 动作 | ballExit | 球滚出盒子 | Yes | No | Yes, it rolls out of the box. | into |
| prepTowards01 | towards | 动作 | far | 球滚离盒子 | No | Yes | No, it rolls away from the box. | away from |
| prepTowards02 | towards | 动作 | near | 球滚向盒子 | Yes | No | Yes, it rolls towards the box. | away from |
| prepAwayFrom01 | away from | 动作 | far | 球滚离盒子 | Yes | No | Yes, it rolls away from the box. | towards |
| prepAwayFrom02 | away from | 动作 | near | 球滚向盒子 | No | Yes | No, it rolls towards the box. | towards |
| prepOver01 | over | 动作 | gateIn | 鸟穿过门洞 | No | Yes | No, it flies through the gate. | through |
| prepOver02 | over | 动作 | gateOver | 鸟越过门顶 | Yes | No | Yes, it flies over the gate. | through |
| prepThrough01 | through | 动作 | gateIn | 鸟穿过门洞 | Yes | No | Yes, it flies through the gate. | over |
| prepThrough02 | through | 动作 | gateOver | 鸟越过门顶 | No | Yes | No, it flies over the gate. | over |
| prepAcross01 | across | 动作 | along | 鸭沿岸游 | No | Yes | No, it swims along the river. | along |
| prepAcross02 | across | 动作 | across | 鸭横渡到对岸 | Yes | No | Yes, it swims across the river. | along |

**音频盘点**　按第 3 节问句和本表答句精确去重，17 句问句、34 句答句，与基线重合 0 句，新增 51 条整句音频。已更新页面入口 108 → 142 和测试抽样 324 → 426、54 → 71。

**绘图细则**　篮口画前后两道边缘，树后对象遮住约三分之一并标清地面。两个箱子留一个半动物宽，后方动物位于两箱整体后方，脚底在两箱后沿以远，横向偏向外侧，不得落在箱间空隙。花丛至少五朵，外围动物紧邻花丛但轮廓完全在花丛外，与花瓣留可见间隙。六颗等大星围月成圈或在月亮正上方排直线。侧开口盒采用剖视，球全程可追踪，靠近时至少距盒一个球径。

**动作对照**　同视角、同物体、同时间，能等长则等长。入盒和出盒、靠近和远离用同一路线反向播放。穿门与越门保持相同起终点，门柱遮挡证明穿过，越门必须飞到另一侧。鸭子沿岸和横渡均在水中，等距等时，两岸可见。方向题不强求相同起终点，所有路线均做镜像复查。

**频率**　完整英语综合周期中本批占 34/426，约 8%。先记录两局实际出现次数、错题复习占比，再评估是否需要专项入口。


## 两轮评审记录

- 第一轮由群内 Pi 助手对照方案和代码评审，建议修改后实施。已将遮词测试改为同图双问，补齐题表、窄屏布局和演示时序。
- 第二轮由 Pi 助手复核修订稿，四项主要问题总体关闭，无新增阻断。随后按意见修正环绕对照问，明确全部原型覆盖、布局溢出检查和静音计时。末次文字修订未另送第三轮。
- 文档编写方已按参考图核对 17 项，并用基线题库及音频清单核对计数。评审结论只适用于设计，不能代替教学盲审、浏览器测试、试听和真机验收。

## 首版开发验证记录

- 已按附录接入 34 张题卡、24 个场景、51 条新增录音。根据用户反馈改为战场内对侧悬浮图。页面测试核对战场边界不变，在六种画幅下对左右轨道、两种图示比例各取 101 个进度点，检查飞碟与题图无重叠。
- 题库抽取、复习、整句音频校验、全页回归和发布包构建均通过。新增 51 条录音经本地语音识别比对，忽略大小写、标点及 toward/towards 拼写差异后与文本相符。仍需人工逐句试听。
- 桌面 Chrome 模拟 320×568、390×844、568×320、844×390、700×540、820×1180、1280×720，逐一核对 142 题问答文本无溢出。通过本地文件和 HTTP 子目录打开，验证首读、暂停恢复、重听、答错重试、结算及切题。模拟浏览器标识仅覆盖媒体和 Web Audio 两条代码路径。
- 尚待验证的是 vivo 原生浏览器和安卓 Chrome 真机、双人灰度辨图与英语盲审、实际两局出题和错题复习频率。站点未上传。
