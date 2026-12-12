# EnzoStudy 工程上下文

EnzoStudy 是面向 6 岁儿童的数学学习中心，包含分步讲解、口算练习和益智游戏。

## 本地运行与加载

- 保持双击 `main.html` 和静态站点子目录两种运行方式。使用原生 HTML、CSS、普通脚本和相对路径，本地使用无需安装依赖、启动服务器或构建。
- `main.html` 只加载配置和共享脚本，`shared/app.js` 最后初始化导航。页卡脚本、题库和音频按需加载，新增页卡无需改入口。

## 页卡注册与依赖

1. 在 `config/cells.js` 声明页卡名称、图标、描述。独有依赖写入 `dependencies`，路径相对 `cells/<id>/`，按数组顺序执行。
2. 在 `config/sections.js` 的一个分组中将 ID 加入 `cellIds`。调整顺序或移动分组只改这里。两份配置的常量值用严格 JSON，供打包脚本读取。
3. `shared/cells.js` 在依赖之后加载 `template.js` 和 `index.js`。目录名、配置 ID、`cellTemplates.<id>` 和 `cells.<id>` 的注册名保持一致。用 `registerSlides` 生成模板时，在页卡配置中设 `"template": false`，可省略 `template.js`。
4. `styles` 中的 CSS 路径相对 `main.html`。页卡只引用自身目录和 `shared/` 的资源。需要跨页复用的逻辑或样式提取到 `shared/`，不要跨页卡引用私有文件。普通脚本共享全局作用域，页卡内部状态放在 `mount` 闭包里，独立题库与规则脚本的顶层名称要能区分页卡。

## 挂载、切页与存档

- `mount(root, window)` 在隐藏的宿主内同步初始化，成功后实例会复用。查询限定在传入的 ShadowRoot 内。依赖可见尺寸或焦点的操作放在 `root.host` 的 `study-cell-open` 回调中，避免重复绑定。
- 页卡级快捷键由 `mount` 返回 `{onKeyDown}`，外壳只转发给当前页。仅在棋盘或输入框聚焦时生效的按键就近绑定，保留 Tab 和组合键。不要给页卡挂全局键盘监听、把处理函数写到 `window` 或在模板中写内联事件。
- 在 `root.host` 的 `study-cell-hide` 回调中暂停计时、停止音频并取消拖放和演示。切页、换题或重置后，旧异步回调不能再改题目或计分。计时练习返回时保留原题、答案和剩余时间。
- 改动导航时，以最后一次导航请求为准。新页挂载成功后再切换、缓存并记录当前页。失败时清理临时宿主，保留原页和存档，允许重试。
- 有存档的页卡应按需校验题目标识、数据结构和值域，再恢复进度。处理旧格式、损坏数据或存储不可用的情况，只回退受影响的状态，避免用初始化的空数据覆盖有效进度。

## 共享组件

- 修改交互前先查看同类页卡和 `shared/`，优先通过已有配置和回调适配。扩展共享行为时检查其他调用页卡。
- 讲台复用 `shared/lecture-template.js` 的 `lectureTemplate(title, {content, actions})` 和 `shared/lecture.css`，图示组用 `lecture-diagram`。使用大按钮、分步呈现。课名显示在左侧目录，并作为右侧讲解区域的无障碍名称。分步播放可用 `registerSlides`。
- 用户主动拖放优先复用 `shared/drag-move.js` 的 `mountDragMove(root, options)` 和 `shared/drag-move.css`。共享组件处理指针手势、拖影、落点检测、回退和切页清理。页卡通过 `data-drag`、`data-drop` 标记物件与目标，以 `canDrop`、`onDrop` 提供放置规则和题目状态更新。拖放、点选和键盘共用页卡的放置逻辑，判题由页卡负责。换题或重置前可调用返回的 `cancel()`。
- 练习输入键盘由 `shared/exercise-keypad.js` 与 `shared/exercise-keypad.css` 共用。页卡通过 `mountExerciseKeypad(root, options)` 配置从 0 开始的数字范围、符号、提示和清除键。`maxNumber` 在 10 以内时按配置显示，超过 10 时统一显示 0～20。组件返回 `setTitle` 供限时练习切换阶段。

## 练习题卡与判分

- 加减法和综合练习复用 `shared/exercise-batch.js` 的 `mountExerciseBatch`，它已负责选格、键盘、出题和计分。复用口算布局时加载 `shared/exercise-layout.css`。保留各页题量、难度和计分单位，例如综合练习按空计分，交换律练习按题计分。
- 题目规则与显示分开，提示、判题和通关共用同一套约束。区分空白、数字 0 和错误答案。改答或清空时撤销受影响的判定和旧总分，重复提交不重复计分。
- 自行组合填空练习时，加载 `shared/exercise-answer.css`，在题目区域调用一次 `mountExerciseAnswers(root)`。整题容器标记 `data-exercise-question`，多空题使用 `data-exercise-question="multiple"`，答案格使用 `.ans-input`。棋盘等需要精确点选的区域可设 `selectOnBackground: false`。
- 默认点题卡背景时按 DOM 顺序聚焦本题首个未填空格，填完则回到首格。使用 `preventScroll` 保持位置稳定。直接点格或 Tab 聚焦以该格为准。
- 题卡默认只标出当前答案格。原有整题底色的题卡加上 `data-exercise-question-background`，选中时切换整题底色并加描边。无整题底色的题目保留原有图形和数格底色。
- 答案格紧贴相邻格边线时，在题目容器上标记 `data-exercise-static-selection`，用静态选中样式保持边线稳定。
- 网页键盘从选格组件的 `active` 读取目标。需要自动跳格时用 `selectNext()` 跳到后续未填空格，换题时用 `select(null)` 或 `select(input)` 重置选中。禁用系统软键盘的答题框使用 `readonly inputmode="none"`。

## 按改动范围验证

按本次改动选择适用的行。仅改文档时核对相关路径、命令和事实即可。

| 改动范围 | 验证要点 |
| --- | --- |
| 配置、页卡、共享代码或打包逻辑 | 运行 `python3 tests/test_pages.py`。它在临时目录打包并校验配置与资源，用独立 Chrome 配置打开各页卡，检查按键隔离、计时、判题和挂载重试。可用 `CHROME_BIN` 指定浏览器。 |
| JavaScript 或交互 | 可用 `node --check 路径.js` 检查改动脚本的语法。打开实际页卡，验证往返切页、快速操作和适用的换题、重置、重播、提交。修复缺陷时优先在 `tests/pages.js` 补能复现原问题的断言。 |
| 导航、加载或资源路径 | 核对分组、顺序和入口。分别验证本地直开和打包后从 HTTP 子目录打开。改动加载器时模拟资源失败再重试，并检查快速切页和重复进入。 |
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
3. **它处于什么状态？** 常态、悬停、按下、选中、键盘聚焦和禁用各有明确的反馈。讲台和口算的主操作用栏目浅底与深色文字、描边，悬停和按下时加深文字和描边。选中用 `--section-soft` 浅底时，配至少 3:1 的描边或竖条。键盘聚焦保留共享焦点环，禁用沿用共享禁用角色。重要状态同时用文字、图标或形状传达。答对用双线框，答错用虚线框，两者都配文字。红色留给错误和危险操作。
4. **上面有字吗，和哪一层相邻？** 普通文字对实际底色至少 4.5:1。大字（至少 24px，或至少 18.66px 且加粗）、承载信息的图形和控件边界至少 3:1。填充上有文字时先配对前景和底色，例如口算橙 400 / 500 底配深字。纯图形先比较填充与相邻底色。控件或图形边缘不足 3:1 时，加达标的描边或选更深的同族填充。逐一检查会变色的状态，描边要检查其两侧的实际颜色。

页面 CSS、内联样式、模板 SVG 和脚本生成的颜色都通过角色令牌引用。禁止在控件里直接写 HEX、颜色函数、颜色名或引用原始色阶、旧 `--study-*` 别名。`transparent`、`currentColor`、`inherit` 和 SVG 的 `none` 按其语义使用。缺少角色时，在 `shared/theme.css` 用现有色阶补充语义令牌，记录用途、配对和对比度。

新增栏目先在 `config/sections.js` 注册，再在 `shared/theme.css` 映射现有色系。栏目需要切换外壳时，同步更新 `shared/app.css` 的栏目选择器。游戏外壳暂用旧样式，新游戏页卡仍按蓝色角色令牌开发。

## 按钮规范

- 使用原生 `<button>`。普通操作用 `btn ui-button`，开始和下一步加 `ui-button--primary`，提交加 `ui-button--submit`。按钮类型按表单语义使用 `button` 或 `submit`。
- 讲台和口算练习的主操作共用 `--section-soft` 浅底、`--section-text` 文字和 `--section-action-border` 描边。悬停和按下分别用 `--section-action-hover-text`、`--section-action-active-text` 加深字和边。换题和重播等次要操作用白底灰边。
- 口算练习给页卡容器添加 `exercise-buttons`。开始、下一题用 `ui-button--primary`，提交用 `ui-button--submit`。数字键与运算符键复用 `--key-fill`（白底）、`--key-border`（灰边）和 `--text-body`，按下复用悬停的浅灰底。
- 填空框 `.ans-input` 复用 `shared/exercise-answer.css`。保留键盘焦点提示，答对和答错分别用双线框和虚线框。
- 普通 `ui-button--primary` 默认取品牌绿。新游戏需要栏目蓝色主按钮时，给容器添加 `game-buttons`，复用 `shared/button-feedback.css` 中已有的交互状态。

## 动效

先判断动效传达的内容，再复用对应实现。页卡直接调用共享组件或样式，效果、时长和缓动由共享实现统一维护。

| 用途 | 复用入口 | 当前效果 |
| --- | --- | --- |
| 按钮按住、松开、取消 | `shared/button-feedback.css`、`shared/app.js` | 缩放 `.96`，`100ms ease-out`。讲台和口算的主按钮按下时加深文字与描边。其他按钮沿用角色已有的交互样式。新按钮禁用 `filter: brightness()`。 |
| 答错定位 | `shared/button-feedback.css` 的 `data-answer-shake` | 每次新判错时，错误项在 `180ms ease-out` 内轻微左右移动一次并回到原位，保留错误描边。 |
| 选中答案 | `shared/exercise-answer.css` | `answer-select`，`180ms ease-out`。标记 `data-exercise-static-selection` 的题目用静态选中样式。 |
| 切换讲解步骤 | `shared/slides.js` 的 `registerSlides` | `650ms ease-out` 的淡入和轻微上移。 |
| 演示十格圆点搬移 | `shared/ten-frame.js` 的 `moveTenDot` | 保留共享实现的默认 `850ms` 和缓动。 |
| 拖放图形 | `shared/drag-move.js`、`shared/drag-move.css` | 越过 8px 开始拖动。拾取缩放至 1.04，`120ms ease-out`，拖影直接跟随。放下或回退时移到目标中心并淡出，`180ms ease-out`。取消或切页时立即清理拖影和监听。 |
| 移除图形 | `shared/drag-move.css` 的 `study-move-removed` | 移除后原位轮廓在 `180ms ease-out` 内淡至 .35。 |
| 折叠外壳侧栏 | `shared/app.css` 的 `.app`、`shared/app.js` 的 `setCollapsed` | `280ms` 网格列过渡。 |

- 静态状态足以传达信息时，直接用静态反馈。只有教学过程或必要状态反馈无法由共享效果表达时，才在相关共享实现中补充动效。注明触发条件、视觉变化、时长、缓动和完成或取消后的状态，再从页卡调用。
- 页卡禁止自行定义 `@keyframes`、给现有动效覆写时间或缓动、使用 `transition: all`，或新增循环闪烁、摇晃、庆祝粒子等装饰动效。现有游戏效果按存量处理。
- 保持项目既有约定。系统“减少动态效果”设置开启和关闭时，已定义的教学动画、按压反馈和页面过渡都按原定时长和缓动播放。答题、导航、重置和重播应能正确结束，快速操作和离开页卡时应清理临时状态。

## 视觉与交互验收

新增或修改教学图示前，先查看同栏目最接近的现有页卡及其共享实现。相同教学用途的图形复用现有组件、形状和配色，页卡可按布局调整尺寸和间距。只改动效或交互时，沿用原有图形样式。明确要求新样式，或现有样式无法表达新的教学含义时，优先扩展共享实现。

1. 对照共享令牌和动效入口检查新增或修改的 CSS、模板、脚本以及 SVG。以下命令扫描页卡内常见的硬编码色值与动效写法，运行前将 `makeTen` 换成本次页卡 ID。逐条核对命中项，并检查本次改动的共享文件、颜色关键字及脚本生成的样式。

   ```bash
   rg -ni -g '*.{css,html,js,svg}' \
     -e '#[[:xdigit:]]{3,8}\b|\b(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color(?:-mix)?)\s*\(' \
     -e '@keyframes\b|\b(?:transition|animation)(?:-[\w-]+)?\s*:|(?:\.animate|\brequestAnimationFrame)\s*\(' \
     cells/makeTen
   ```

2. 在手机竖屏、平板和桌面查看实际页卡，核对主操作、普通字、焦点、选中和判题状态。用浏览器计算后的前景色和背景色验证对比度，确认灰度下仍能识别关键状态。
3. 改动教学图示时，与同类页卡并排对照，核对形状、填色、描边及白芯等识别细节，同时确认代码引用了共享样式。讲台计数圆点可对照「凑十法」或「加法交换律」，复用 [`shared/lecture.css`](shared/lecture.css) 的实心绿点和白芯蓝点。
4. 用键盘和触摸检查焦点与按压反馈，验证快速重复操作、中途切页和适用的换题、提交、重置或重播。开启和关闭系统“减少动态效果”各检查一次受影响流程。交付时说明用了哪些共享令牌和动效，以及已验证的场景。

## 发布

- 公共节点发布时运行 `python3 scripts/build_release.py`。命令将两份入口和 `config/`、`cells/`、`shared/` 打包到 `dist/enzostudy-<内容哈希>/`。上传整个版本目录并保持目录名，分享命令打印的 `index.html` 对应的公开地址。任一 Cell 内容或资源变化都会生成新目录，入口、脚本和动态样式随之获得新 URL。
- 公共节点的所有 JS 和 CSS（包括版本目录、Bootstrap 和 Shadow DOM 内动态加载的页卡样式）统一返回 `Cache-Control: public, max-age=10`。若 CDN 单独配置 Edge TTL，将其设为 10 秒或设为遵守源站响应头，并移除覆盖该期限的旧规则（如更长的 `s-maxage`）。发布后通过公开 URL 抽查入口脚本和动态页卡样式的响应头。
- 已上传的版本目录保持原样。若需要固定入口，托管端将该入口配置为可重新验证的 `Cache-Control: no-cache`，并在新版上传完成后更新它的跳转目标。直接发布版本目录时，以新版 URL 访问；旧版本链接仍对应旧快照。
