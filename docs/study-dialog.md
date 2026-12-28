# 练习提交后的解题思路

综合练习在提交判分后显示「找规律解题思路」。点击可定位到首个答错的数列，没有错题时定位到第一排。每排右侧的「解题思路」打开本排的浮层，包括答对和漏填的题。改答或换题会撤销入口，再次提交后重新显示。

浮层中的自动演示、自己动手和重看仅操作当前题的副本，不更新练习的输入、判分和讲台进度。讲台仍使用独立页卡、独立题组和「下一题」。

## 讲台和解题思路共用同一套讲解

[数列讲解](../shared/pages/sequence.js) 统一提供 `sequenceTemplate({showNext})` 和 `mountSequenceGuide(root, panel)`。比较已知数并搭台阶、大数减小数求差、点起点和箭头拼算式、得数回填，以及自动演示、暂停、手动接管和重看，都在这里实现。调整步骤或动画时只改这一处。

五格按原题顺序等距排列，底边对齐。向左填空时，先按原方向依次点空格、箭头和右边的数，列出「? − 3 = 60」。点「反过来算」后，60 移到算式开头，下方算式中的「−3」变成「＋3」，组成「60 ＋ 3 = ?」。递增数列则从加法反推减法。填空时，顶部箭头始终向右，保留原题的加减号和差值。手动模式通过独立的输入通道和共享数字键盘填得数，自动演示直接展示得数。第二个得数回填后直接结束。

| 入口 | 题目来源 | 容器与控制 |
| --- | --- | --- |
| 讲台 | 独立题组的当前题 | 在右侧整页显示，保留下一题 |
| 综合练习 | 提交时本排的原题 | 在公共浮层显示，传入 `showNext: false`，关闭时调用 `guide.stop()` |

两处各自挂载一次实例，都用 `guide.start(items)` 开始。实例之间不共享题目进度、计时器和临时答案。练习模板只负责选择原题、控制入口和开关浮层，不另写解题步骤。

## 为数列题启用入口

在标准练习页的 `sections` 中配置题型。参考 [综合练习](../cells/comprehensive/index.js)。

```js
{title: '四、找规律填数字', type: 'sequence', questions: makeSequenceBatch, explainAfterSubmit: true}
```

[练习模板](../shared/pages/exercise.js) 只为已启用的数列题加载讲解依赖。每排 5 个数，允许两个空格相邻。只排除第 2、4 格同时留空的组合。同批 6 排从 9 种组合里随机抽取，空位组合不重复，取值 1～100，每次增加或减少 1～3。讲解直接使用出题时保存的那一排，禁止重新随机出题或从孩子填写的值推导规律。

找差值时同时框出相邻的两个已知数，两个框保留到求差结束。大数减小数求出每级的差。连续两个空格从紧邻已知数的一格开始填，往左填时反转增减方向。

## 复用公共浮层

[脚本](../shared/study-dialog.js) 提供 `mountStudyDialog(root, {title, content, onClose})`。[样式](../shared/study-dialog.css) 统一管理遮罩、尺寸、滚动、标题栏和关闭按钮。内容布局、题型操作及动画由调用方负责。不要将弹层挂到练习表单中。

标准页面可在 `pageTypes.<类型>.dependencies(content)` 返回所需的共享脚本路径，加载器按顺序执行并缓存成功的请求。将 `shared/study-dialog.css` 列入页面的 `styles`。在页卡挂载时创建一次浮层，后续每次打开只更新内容。

```js
const content = document.createElement('div');
const explanation = mountStudyDialog(root, {
  title: '解题思路',
  content,
  onClose: () => stopPlayback()
});
button.onclick = () => {
  explanation.show(button);
  showQuestion(content, question);
};
```

- `root` 为页卡的 ShadowRoot，`content` 为调用方提供的 DOM 节点。示例中的 `showQuestion` 和 `stopPlayback` 由题型实现。需要手动测量动画位置时，先打开再测量。
- `show(button)` 使用原生模态对话框。关闭按钮、遮罩、Esc、切页和 `close()` 共用清理逻辑。通过 `onClose` 停止定时器与动画。关闭后焦点回到触发按钮。换题前先调用 `close()`。
- 用 `open` 判断是否打开。在页卡的快捷键入口和 `mountExerciseAnswers` 的 `canInput` 中拦截后台输入，避免数字键、退格或换题键影响原题。
- 可通过 `--study-dialog-width` 调整最大宽度，默认为 620px。检查手机竖屏和平板横屏的底部按钮、滚动、键盘焦点，以及关闭后原题的答案与得分。
