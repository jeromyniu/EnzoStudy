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
- 练习输入键盘由 `shared/exercise-keypad.js` 与 `shared/exercise-keypad.css` 共用。页卡通过 `mountExerciseKeypad(root, options)` 配置从 0 开始的数字范围、符号、提示和清除键，回调处理当前输入目标与规则。组件返回 `setTitle` 供限时练习切换阶段。
- `shared/` 存放导航、页卡挂载、公共样式和讲台共用的分步播放等逻辑。新增讲台页卡时复用 `shared/lecture-template.js` 的 `lectureTemplate(title, {content, actions})` 和 `shared/lecture.css`。图示组用 `lecture-diagram` 做响应式排版；使用分步播放的页卡可直接调用 `registerSlides`，它已接入同一模板。
- 页卡挂载到各自的 Shadow DOM。页卡内查询以传入的 `shadowRoot` 为范围，沿用现有交互和样式约定。讲台页卡使用大按钮和分步呈现。

## 验证

- 页面同时面向桌面和移动端。改动布局或交互时，检查手机竖屏、平板横竖屏和桌面宽屏，确认内容不横向溢出，按钮可换行，触屏可完成操作。兼容验证应区分桌面模拟和 Android / iPad 真机。

- 修改 JavaScript 后可用 `node --check 路径.js` 做语法检查，再打开 `main.html` 验证受影响的页卡与往返导航。
- 修改导航配置后，检查分组、顺序和页卡入口。修改交互后，按改动验证换题、重置、重播或答题流程。
- 修改资源路径或脚本加载顺序后，在浏览器中检查本地文件及静态站点子路径下的加载情况。

## 按钮规范

- 使用原生 `<button>`。普通操作用 `btn ui-button`，开始和下一步加 `ui-button--primary`。按钮类型按表单语义使用 `button` 或 `submit`。
- 讲台用深绿主按钮，换一题与重置共用白底淡绿边。
- 口算练习给页卡容器添加 `exercise-buttons`。开始、下一题用暖橙色。提交的填充与边框用 `#66CC00`，文字用白色，换题、再练一组和清除键共用白底红边。数字键和运算符键使用淡橙填充与浅橙边框。
- 益智游戏可按玩法保留独立配色，沿用全站按压和焦点规则。
- 公共样式和按压动效放在 `shared/button-feedback.css`，由入口页面和各页卡的 Shadow DOM 共用。触摸按住、松开和取消由 `shared/app.js` 统一处理。
- 数字键盘、选项组和导航可以有各自的布局和选中状态，沿用公共按压反馈。页卡样式避免用通用 `button:hover` 改写操作按钮的配色，也避免重复定义按压缩放。
- 保留键盘焦点提示。
- 网页内动效使用项目定义的效果与时长。系统“减少动态效果”设置开启或关闭时，教学动画、按压反馈和页面过渡保持一致。
