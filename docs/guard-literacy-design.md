# 两款保卫战的汉字题库与策略接口

适用星球保卫战、恐龙蛋保卫战的汉字专项和混合模式中的汉字题。普通 JavaScript 脚本，按需加载，无网页录入功能。仓库和发布包都包含生成文件，可以断网双击 main.html，也可以从静态网站的子目录打开。

## 1　维护题库

唯一内容源为 [zh.json](../data/literacy/zh.json)。首版的「羊」如下。

```json
{
  "id": "zh000062",
  "text": "羊",
  "kind": "character",
  "topicId": "t005",
  "difficulty": 1,
  "pictures": ["emoji:🐑", "svg:羊"],
  "example": "绵羊"
}
```

- 题目 ID 和主题 ID 只分配一次，不能复用。调整分类、评级和图片时保持 ID。schemaVersion 表示格式，revision 表示内容版本。主题名称可变，ID 不能依赖数组位置。
- text 全库唯一。character 为一个汉字，例词必须恰好两个字且包含目标字。word 为双字词，禁止填写 example。例词本身不会自动生成题目。「绵羊」作为独立考题使用 zh000069。
- difficulty 仅为 0～3，分别对应基础单字、进阶单字、常用词、复杂词。starter 仅标在评级 0 的起步候选字上。−1 只属于全主题学习档位。单主题按实际有题的档位前进，身体专项 t003 的单字合并为 1 档。
- 可选字段 choiceGroup 将同类选项限制在组内。quantity 用于数量字，direction 用于方位字。组内每个目标在所属内部主题中必须至少有一个同类、等长、无图片冲突的选项。不能与 contrastId 并用。
- 可选字段 contrastId 指向配对单字的稳定 ID。双方必须互指、在同一内部主题、图片无冲突。两款游戏均只在该组内二选一，普通题不使用组内字作干扰项。
- pictures 必须至少有一个图标，首图和备图都可以使用 emoji 或已在 shared/guard-illustrations.js 登记的同名 SVG。首图形如 `svg:桥` 时，两端正向直接渲染插图，反向优先取备图。构建时合并显式 conflicts 与共用图片的无序 ID 对。「羊」和「绵羊」不互作选项。首次遍历时相邻同图尽量错开，无法避开时可用同图的另一目标，仍须遵守 ID 间隔。看字选图按实际渲染图片去重，正确项和干扰项都优先使用第二张图，没有时使用首图。四个选项不足退到两个，不能组成二选一的条目阻止发布。
- [manifest.json](../data/literacy/manifest.json) 记录实际题量、主题分布、起步池数量 starters、起步题列表 starterIds 和全部 ID 清单。更新后审查差异，避免误删。历史映射 [legacy-v1.json](../data/literacy/legacy-v1.json) 只用于兼容旧题和旧档，不要按新版主题重新生成。

**维护流程**

1. 编辑题库并递增 revision。单字按[录音说明](star-guard-speech.md)准备组词录音，用稳定 ID 在 [example-audio.json](../data/literacy/example-audio.json) 登记 spoken、ms 和 sha256。
2. 需要先制作字词录音时运行 `python3 -B scripts/build_literacy.py --prepare`。此命令生成离线 JS 和语音需求 CSV，允许字词音频待补，仍检查单字例词录音。按既有语音流程准备素材并更新语音构建清单。
3. 运行 `python3 -B scripts/build_literacy.py`，把题库、生成脚本产物、清单与素材一起交付。勿直接编辑 shared/generated/zh-bank.js。发布检查会拒绝未同步的题库、缺失音频、错误摘要或不可用选项。
4. 运行本文末尾验收命令。游戏只加载本地脚本，无需在使用设备执行构建。新增题在所属主题、难度和去重条件满足时出现。

## 2　策略接口

[策略模块](../shared/literacy-policy.js) 提供 default 与 reviewFocus。两款游戏默认使用 default。reviewFocus 每完成两道常规题开放一次复习机会，默认每三道一次。只改 [policy-config.json](../data/literacy/policy-config.json) 就能调整两款保卫战的场景策略。例如下面的配置让语文专项强化复习，混合模式维持默认频率。

```json
{
  "configVersion": 1,
  "subjects": {
    "zh": {
      "default": "default",
      "scenarios": {"topic": "reviewFocus", "mixed": "default"}
    },
    "en": {
      "default": "default",
      "scenarios": {"meaning": "default", "english": "default", "mixed": "default"}
    }
  }
}
```

仓库发布配置中两个场景均为 default。topic 表示语文专项。星球和恐龙蛋均直接使用全库 zh.all，不显示分类选择。保留原主题标签和单主题接口，供干扰项筛选、旧档兼容和回归测试使用，mixed 只统计混合模式中的汉字常规题。两款游戏在新一局入口明确指定场景，暂停恢复沿用原策略。按学科查询时省略场景参数可取学科默认值。两个汉字场景和三个[英语词义场景](star-guard-english.md)均需明确填写。数学、拼写和问答不查询此配置。

编辑后运行 `python3 -B scripts/build_literacy.py` 生成 shared/generated/policy-config.js。构建和发布检查使用 Node.js 运行与浏览器相同的校验器，游戏设备仍只需浏览器。重复键、未知版本、缺少场景、未知学科或策略会阻止构建。场景只允许两种内置静态策略，除复习间隔外规则必须一致。运行时配置对象缺失或无效时每页只告警一次，回退到 default。脚本文件缺失或过期由发布检查拦截。

**复习与存档**

- 同一游戏的专项全主题和混合共用 zh.all 的档位、常规窗口、星标、挑战、待办和轮换。单主题各有独立能力记录。逐字熟练度和看字选图节奏仍按游戏保留。两种内置策略的 reverseEvery 均为 2，新目标依次交替分配首题方向，同一目标以后逐次反向，方向与熟练度无关。答对选图题也播放题干字词录音。游戏之间只共享错题。
- 方向状态 firstSkip 只控制首次出现的目标。byId 用稳定 ID 记录每个字词下次选图前要跳过的次数。展示时推进，预订和订正不推进。旧档 skip / recent 无法还原逐字方向，加载时重置方向，首题看图选字词，保留旧版进度、错题和去重历史。
- 汉字技能的 reviewByPolicy 按策略记录 count 和 slot，策略自定义的 policyState 不得覆盖它。旧 reviewCount 和 reviewSlot 只在新字段不存在时迁入 default，下一次保存只写新字段。非法计数或复习位清零。其他学科沿用旧格式。
- 每局首次取该能力的题时，有错题且任何策略都没留位才为当前策略补一次。每个能力合计最多留一次，当前策略正常到期时接替其他策略未使用的机会，不累加。预订和取消归还跟随原任务的 policyId。优先处理待办，去重后才可复习，错题暂时不合格时继续正常练习。
- [浏览器用例](../tests/literacy_scenarios.js) 在临时发布包切换两种策略并模拟无效配置。用语文、混合、语文的顺序验证暂停恢复、计数隔离和近期不重。旧档副本分别用正式、强化和异常配置验证。

**引擎扩展**

以下自定义策略仅供独立引擎调用，不可配置到上述共用学习进度的两个场景。

```js
const engine = GuardLiteracy.create({
  policyId: 'practice',
  policies: {
    practice: {
      extends: 'reviewFocus',
      reverseEvery: 4,
      plan: ctx => ({ challengeAt: 4 }),
      rank: (ctx, ids) => ids,
      update: (state, event) => ({ attempts: (state.attempts || 0) + 1 })
    }
  },
  strict: true
});
```

| 接口 | 输入与边界 |
|---|---|
| plan(ctx) | ctx 包含 skill、level、regular、stars、privateState。返回本题的阈值覆盖。由公共调度器结合待办与错题生成最终意图，策略不能直接指定越级题 |
| rank(ctx, ids) | 只给通过硬约束的候选 ID 排序，返回完整排列。引擎取第一项。开发与测试传 strict=true，非法排序报错，生产回退到默认顺序并告警 |
| update(state, event) | event 含 itemId、independent、level。仅返回当前策略的可序列化私有对象，按技能和 policyId 保存。公共熟练度、档位和近期窗口由引擎维护，不随切换清零 |

可调参数见源码里的 base 和 limits。禁止循环继承、未知参数与越界数值。常规窗口 5、挑战窗口 3、小池上限 6 是公共规则，具体门槛见[升降档与低重复率验收](adaptive-learning-games.md#识字低重复率验收)。复习、挑战和策略排序均不能绕过去重。先排近期题，再优先未见目标。通关后继续轮换，倒换方向或更换选项不算新题。

## 3　题次状态和游戏事件

两端用 GuardLiteracy.open 绑定 gameId、profile、skill、engine 和 save。星球使用四选一能力，熟练前仍为二选一。恐龙蛋固定二选一。游戏与选项能力不匹配时拒绝打开。战斗动画和判定时钟留在游戏侧。汉字题使用独立 attemptId，optionId 只对该题次有效。

| 状态 | 调用 | 结果 |
|---|---|---|
| 空闲 | next() | 预订题目，返回题卡与 attemptId，不写入展示历史 |
| 已预订 | shown(id) | 记录最近目标并保存，重复调用无效 |
| 已预订 | cancel(id) | 释放预订与复习机会，不计展示或错误 |
| 已展示 | hint(id) | 首次求助记困难，返回提示与录音引用，继续作答，不抽题、不消耗随机数 |
| 已展示 | submit(id, {type:'choose', optionId}) | 错选保留订正机会，只记一次困难。首答正确记独立完成，求助或错选后答对记订正，并返回答后录音引用 |
| 已展示 | submit(id, {type:'timeout', at}) | 仅接受游戏提供的非负有限时间戳，记困难并结束。不能根据关页或挂钟推断超时 |
| 订正中 | explain(id) | 结束并记录讲解，不增加错误次数 |
| 已展示 | cancel(id) / close() | 展示历史保留，未答不记错，已有首次判定保留。close 关闭会话 |
| 刷新、崩溃或关页 | 下次加载 | 作废在途题次，解除待办占用，保留上次已保存的展示和首次判定。未提交不算困难 |
| 过期、重复或未展示 | 提交 | 不更新进度。严格模式报告错误，生产返回 ignored |

只有星球有单题倒计时。目标落地未答时，按本题累计有效毫秒数提交 timeout，记一次困难。恐龙蛋的倒计时属于整场战斗，胜负结算或中途退出时关闭题次，未答按取消处理，已提示或答错则保留首次判定。时间戳晚于战斗终点的点击不提交，也不改变熟练度。

同一题只结算一次。星球通过原有答题报告写共享错题，恐龙蛋复用其首次事件回调，避免双写。

## 4　存档与恢复

[GuardProgress](../shared/guard-progress.js) 将各逻辑区编码为一份 guard-progress-v2 快照。starMeaning 保存星球词义进度。star 和 egg 各自保存逐字熟练度、分主题档位、历史、待办、策略私有字段和复习顺序。review 只共享题目 ID、权重和原有拼写错位。同步只更新本端错题候选，不复制对方通过记录。另一端未学过的错字不直接作为挑战。两端题序对照须使用相同初始进度、共享错题变更、随机序列和作答事件。

首次打开任一保卫战时执行以下步骤：

1. 读取 star-guard-chinese-v1、egg-guard-progress-v1、guard-shared-review-v1 原值，原键保留作回退副本。用随离线脚本发布的历史映射转换旧字面、主题、错题键与待办。保留非汉字记录，未识别的旧键保留原档并告警。无法映射的星球字面熟练度隔离在 records.star.quarantine，以后新增同名字词也不会继承。无法识别的错题保留在 records.review，不参与选题，其他题增删时仍保留。
2. 在内存组装新版快照，写入新键并逐字节回读。成功后才写 guard-progress-active 为 2。未写标记的副本不会作为有效进度读取，重启可重新迁移。刷新后已启用的快照不重复导入旧档。
3. 空间不足、存储不可用、未知版本或读回失败时不覆盖旧键。本次退回旧档和页面内存，两款游戏通过存档提示显示首次失败原因。本页新增进度只保存在内存中，刷新会丢失。浏览器无法保证准确预判剩余空间。
4. 仅保证同一浏览器配置、同一可用存储区域、单标签页使用。双击文件与网站通常不共享存档，file 协议下路径变化也可能影响存档。写入前检测其他标签页修改，冲突时停止覆盖，不提供并发合并。首次启用后旧副本不再跟随新进度更新。

## 5　发布验收

```sh
python3 -B scripts/build_literacy.py --check
python3 -B tests/test_literacy.py
node tests/guard_rotation.js
node tests/egg_guard.js
node tests/check_guard_cards.js
node tests/star_guard_math.js
python3 -B tests/test_star_guard_audio.py
python3 -B tests/test_pages.py
python3 -B scripts/build_release.py --check
```

两端都用 default、reviewFocus 跑全部主题和 12 个单主题，检查复习机会、低重复间隔、跨游戏错题和进度隔离。浏览器测试覆盖星球单题超时、恐龙蛋战斗结束后迟到点击以及存储冲突提示。题库扩充在内存加入「灯」，验证两个游戏首轮可抽取且正式包拒绝缺音。旧档测试只使用合成副本或空白 Chrome 配置目录，覆盖跨游戏消错、进度隔离、旧键保留、空间不足、回读损坏与重复迁移。发布前还需分别在本地文件及网站子目录验证刷新恢复。
