# EnzoStudy 工程上下文

EnzoStudy 是面向 6 岁儿童的数学学习中心，包含分步讲解、口算练习和益智游戏。

## 运行与发布

- 直接打开 `main.html` 即可使用。本项目使用原生 HTML、CSS 和 JavaScript，无需安装依赖或构建。
- 公共节点发布时运行 `python3 scripts/build_release.py`。命令将两份入口和 `config/`、`cells/`、`shared/` 打包到 `dist/enzostudy-<内容哈希>/`。上传整个版本目录并保持目录名，分享命令打印的 `index.html` 对应的公开地址。任一 Cell 内容或资源变化都会生成新目录，入口、脚本和动态样式随之获得新 URL。
- 公共节点的所有 JS 和 CSS（包括版本目录、Bootstrap 和 Shadow DOM 内动态加载的页卡样式）统一返回 `Cache-Control: public, max-age=10`。若 CDN 单独配置 Edge TTL，将其设为 10 秒或设为遵守源站响应头，并移除覆盖该期限的旧规则（如更长的 `s-maxage`）。发布后通过公开 URL 抽查入口脚本和动态页卡样式的响应头。
- 已上传的版本目录保持原样。若需要固定入口，托管端将该入口配置为可重新验证的 `Cache-Control: no-cache`，并在新版上传完成后更新它的跳转目标。直接发布版本目录时，以新版 URL 访问；旧版本链接仍对应旧快照。
- `main.html` 按顺序加载普通脚本。配置、注册表、模板和共享脚本应先于依赖它们的页卡加载，`shared/app.js` 最后初始化导航。

## Bootstrap

- 本地样式固定为 [Bootstrap 5.3.9](https://github.com/twbs/bootstrap/releases/tag/v5.3.9)，发行文件来自 `https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/css/`。许可证在 `shared/vendor/bootstrap/LICENSE`。`bootstrap.min.css` 的 SHA-256 为 `9caac977a0af0c2229abd397eee3345899c4020da2a1a0b711c1cc543fe3719d`。
- 主页面和页卡都按 Bootstrap CSS、项目样式、公共按钮反馈的顺序加载。页卡只在各自的 Shadow DOM 内加载本地 CSS。统一操作按钮使用 `btn ui-button`，品牌配色通过公共按钮变量映射。项目自定义类使用语义名称，Bootstrap 类仅用于实际采用的控件和工具类。
- 当前控件使用 CSS 与已有交互脚本。以后需要 Bootstrap 插件时，按需接入同版本的本地 JS，并在 Shadow DOM 内对实际元素显式初始化。

## 目录与修改约定

- `config/sections.js` 管理左侧分组及页卡顺序。移动已有页卡时，在分组的 `cellIds` 数组间移动其 ID。
- `config/cells.js` 管理页卡的名称、图标和描述。页卡 ID 对应 `cells/` 子目录和运行时注册键。
- `cells/<id>/` 存放页卡独有的交互、模板、样式或题库。新增页卡时，在独立目录里实现并注册，再更新配置和 `main.html` 的脚本引用。
- 练习输入键盘由 `shared/exercise-keypad.js` 与 `shared/exercise-keypad.css` 共用。页卡通过 `mountExerciseKeypad(root, options)` 配置从 0 开始的数字范围、符号、提示和清除键。`maxNumber` 在 10 以内时按配置显示，超过 10 时统一显示 0～20。组件返回 `setTitle` 供限时练习切换阶段。
- `shared/` 存放导航、页卡挂载、公共样式和讲台共用的分步播放等逻辑。新增讲台页卡时复用 `shared/lecture-template.js` 的 `lectureTemplate(title, {content, actions})` 和 `shared/lecture.css`。图示组用 `lecture-diagram` 做响应式排版；使用分步播放的页卡可直接调用 `registerSlides`，它已接入同一模板。
- **优先复用现有交互组件**。新增或修改页卡交互前，先查看同类页卡和 `shared/` 的实现，优先通过现有配置和回调适配。需要补充通用行为时，在共享组件中实现，并验证已有调用页卡。
- 用户主动拖放优先复用 `shared/drag-move.js` 的 `mountDragMove(root, options)` 和 `shared/drag-move.css`。共享组件处理指针手势、拖影、落点检测、回退和切页清理。页卡通过 `data-drag`、`data-drop` 标记物件与目标，以 `canDrop`、`onDrop` 提供放置规则和题目状态更新。拖放、点选和键盘共用页卡的放置逻辑，判题由页卡负责。换题或重置前可调用返回的 `cancel()`。
- 页卡挂载到各自的 Shadow DOM。页卡内查询以传入的 `shadowRoot` 为范围，沿用现有交互和样式约定。讲台页卡使用大按钮和分步呈现。
- 讲台的课名显示在左侧目录，右侧直接呈现讲解内容。讲台模板使用课名作为区域的无障碍名称。

## 练习题卡

- 在整道题的容器上标记 `data-exercise-question`。多空题使用 `data-exercise-question="multiple"`，答案输入框使用 `.ans-input`。页卡加载 `shared/exercise-answer.css`，并在题目区域或页卡的 Shadow DOM 上调用一次 `mountExerciseAnswers(root)`。
- 点题卡时按 DOM 顺序聚焦本题第一个未填写的空格。整题已填时回到第一格。点具体答案格或用 Tab 聚焦时，以该格为输入目标。背景点选使用 `preventScroll`，保持题卡位置稳定。
- 题卡默认只标出当前答案格。原有整题底色的题卡加上 `data-exercise-question-background`，选中时切换整题底色并加描边。无整题底色的题目保留原有图形和数格底色。
- 答案格紧贴相邻格边线时，在题目容器上标记 `data-exercise-static-selection`，用静态选中样式保持边线稳定。
- 网页键盘通过组件的 `active` 读取当前答案格。批量练习用 `selectNext()` 跳到后续未填空格，换题时用 `select(null)` 清除选中或用 `select(input)` 指定起始格。只接受网页键盘的答题框使用 `readonly inputmode="none"`。出题、判分和计时由各页卡负责。

## 验证

- 页面同时面向桌面和移动端。改动布局或交互时，检查手机竖屏、平板横竖屏和桌面宽屏，确认内容不横向溢出，按钮可换行，触屏可完成操作。兼容验证应区分桌面模拟和 Android / iPad 真机。

- 修改 JavaScript 后可用 `node --check 路径.js` 做语法检查，再打开 `main.html` 验证受影响的页卡与往返导航。
- 修改导航配置后，检查分组、顺序和页卡入口。修改交互后，按改动验证换题、重置、重播或答题流程。
- 修改练习题卡时，检查整题背景点选、直点答案格、Tab 切换、首个未填和全部已填的选格结果，以及网页键盘填答和换题后的选中态。
- 修改资源路径或脚本加载顺序后，在浏览器中检查本地文件及静态站点子路径下的加载情况。
- 新增页卡或改动配色、动效时，完成下方「新页卡验收」。

## 配色

新增控件逐部分按下列四问推导颜色。运行时角色令牌以 [`shared/theme.css`](shared/theme.css) 为准，更多推导示例见 [`docs/color-system.md`](docs/color-system.md) 第 7 节，验收见第 8 节。

1. **这一部分做什么？** 将控件拆成底面、文字、边线、操作、状态和图形。大面积优先用浅色，外壳底用 `--surface-canvas`，卡片用 `--surface-card`，凹槽用 `--surface-inset`。正文用 `--text-body`，辅助说明用 `--text-muted`。分隔线用 `--border-subtle`，可点击、可输入或可放置的边界用 `--border-control`，棋盘格和教学图示外框用 `--border-strong`。较深的填充留给需要识别的图形和主操作。
2. **它属于哪个栏目，还是在传达状态？** 栏目强调用 `--section-*`，讲台绿、口算橙、游戏蓝。跨栏主操作用 `--brand-*`，普通内容以灰阶分层。正确、警告、错误、信息优先用对应的语义角色。提示面配同族浅底和深字，例如 `--warning-soft` 配 `--warning-text`。黄色留给强调图形。一个界面同一时刻只突出一个主操作，优先用位置、字号、字重和留白表达重要性。每屏最多 3 个色相，需要区分更多项时用文字、图标或线型。
3. **它处于什么状态？** 常态、悬停、按下、选中、键盘聚焦和禁用各有明确的反馈。讲台和口算的主操作用栏目浅底与深色文字、描边，悬停和按下时加深文字和描边。选中用 `--section-soft` 浅底时，配至少 3:1 的描边或竖条。键盘聚焦保留共享焦点环，禁用沿用共享禁用角色。重要状态同时用文字、图标或形状传达。答对用双线框，答错用虚线框，两者都配文字。红色留给错误和危险操作。
4. **上面有字吗，和哪一层相邻？** 普通文字对实际底色至少 4.5:1。大字（至少 24px，或至少 18.66px 且加粗）、承载信息的图形和控件边界至少 3:1。填充上有文字时先配对前景和底色，例如口算橙 400 / 500 底配深字。纯图形先比较填充与相邻底色。控件或图形边缘不足 3:1 时，加达标的描边或选更深的同族填充。逐一检查会变色的状态，描边要检查其两侧的实际颜色。

**推导示例**

- 新增游戏难度选项。常态用 `--action-secondary-fill`、`--border-control` 和 `--text-body`，选中用 `--section-soft` 和 `--section-text`，用同色描边和勾号提示已选。游戏栏这组蓝字对浅蓝底为 7.30:1。键盘聚焦沿用 `--focus-ring`，并保留与选中态的区别。
- 新增口算进度条。轨道是凹槽，用 `--surface-inset`。填充是有信息的图形，橙 400 对轨道只有 2.20:1，橙 600 达到 3.68:1。可在共享主题把橙 600 映射给进度填充角色。进度数字放在轨道外，用 `--text-muted` 并核对实际底色。

页面 CSS、内联样式、模板 SVG 和脚本生成的颜色都通过角色令牌引用。禁止在控件里直接写 HEX、颜色函数、颜色名或引用原始色阶、旧 `--study-*` 别名。`transparent`、`currentColor`、`inherit` 和 SVG 的 `none` 按其语义使用。缺少角色时，在 `shared/theme.css` 用现有色阶补充语义令牌，记录用途、配对和对比度。

新增栏目先在 `config/sections.js` 注册，再在 `shared/theme.css` 映射现有色系。栏目需要切换外壳时，同步更新 `shared/app.css` 的栏目选择器。游戏外壳暂用旧样式，新游戏页卡仍按蓝色角色令牌开发。

## 按钮规范

- 使用原生 `<button>`。普通操作用 `btn ui-button`，开始和下一步加 `ui-button--primary`，提交加 `ui-button--submit`。按钮类型按表单语义使用 `button` 或 `submit`。
- 讲台和口算练习的主操作共用 `--section-soft` 浅底、`--section-text` 文字和 `--section-action-border` 描边。悬停和按下分别用 `--section-action-hover-text`、`--section-action-active-text` 加深字和边。换题和重播等次要操作用白底灰边。
- 口算练习给页卡容器添加 `exercise-buttons`。开始、下一题用 `ui-button--primary`，提交用 `ui-button--submit`。数字键与运算符键复用 `--key-fill`（白底）、`--key-border`（灰边）和 `--text-body`，按下复用悬停的浅灰底。
- 填空框 `.ans-input` 复用 `shared/exercise-answer.css` 的白底、灰边和深色数字。标记了 `data-exercise-question-background` 的题卡选中时使用 `--section-action-border` 描边和 `--section-soft` 浅底。无整题底色或多空的题目用 `--section-text` 标出当前答案格。未选中的格子通过键盘聚焦时沿用 `--focus-ring`，答对和答错分别用双线框和虚线框。
- 普通 `ui-button--primary` 默认取品牌绿。新游戏页卡需要蓝色主按钮时，在 `shared/button-feedback.css` 为游戏容器接上 `--section-*` 的底色、文字、边框和交互状态。
- 保留键盘焦点提示。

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

## 新页卡验收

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
