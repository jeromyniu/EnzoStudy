// 题目按题面去重。仅保留本局的作答明细，跨局只保存待复习题面与优先级。
function createGuardReview(win, root, storage) {
  const get = id => root.getElementById(id);
  const shared = GuardReviewStore.open(win,storage);
  const rows = new Map();
  let errors, attempts, recovered, missed, ambiguous, recorded;
  function reset() {
    errors = new Set();
    ambiguous = recorded = false;
    attempts = 0;
  }
  function start() {
    rows.clear();
    reset();
    recovered = missed = 0;
    get('report').hidden = true;
    get('reportRows').replaceChildren();
    return shared.starQueue().sort((a,b) => b[1] - a[1]).map(([prompt]) => prompt);
  }
  function retry(input, twoVisible, item) {
    // 双目标误选无法确定指向哪一道，待结算时按实际目标记错。
    if (item && !attempts && !twoVisible) {
      shared.record(GuardReviewStore.keyFor(item.prompt), false, item.holes?.[input.length-1]);
      recorded = true;
    }
    attempts++;
    errors.add(input);
    ambiguous ||= twoVisible;
  }
  function record(item, hit, input = '') {
    if (!recorded)
      shared.record(GuardReviewStore.keyFor(item.prompt), hit && !attempts, item.holes?.[input.length], item.holes);
    if (!hit || attempts) {
      const row = rows.get(item.prompt) || {
        prompt: item.prompt, display:item.reportPrompt, kind:item.kind || '数学', answer: item.solution, inputs: new Set(),
        tries: 0, missed: 0, recovered: 0, ambiguous: false
      };
      for (const input of errors) row.inputs.add(item.describe(input));
      row.tries += attempts;
      row.ambiguous ||= ambiguous;
      if (hit) { row.recovered++; recovered++; }
      else { row.missed++; missed++; }
      rows.set(item.prompt, row);
    }
    reset();
  }
  function finish() {
    const ordered = [...rows.values()].sort((a,b) => (b.tries + 2*b.missed) - (a.tries + 2*a.missed));
    get('reportSummary').textContent = ordered.length
      ? ordered.length + ' 道不同的题 · 补答正确 ' + recovered + ' 次 · 未击落 ' + missed + ' 次'
      : '这次没有错题。';
    const table = get('reportRows');
    table.replaceChildren();
    for (const row of ordered) {
      const tr = win.document.createElement('tr');
      const result = [];
      if (row.missed) result.push('未击落' + (row.missed > 1 ? ' ×' + row.missed : ''));
      if (row.recovered) result.push('已补对' + (row.recovered > 1 ? ' ×' + row.recovered : ''));
      if (row.tries) result.push('错 ' + row.tries + ' 次');
      const inputs = [...row.inputs].join('、') || '未作答';
      for (const text of [row.kind + ' · ' + (row.display || row.prompt), row.ambiguous ? inputs + ' *' : inputs, row.answer, result.join(' · ')]) {
        const cell = win.document.createElement('td');
        cell.textContent = text;
        tr.append(cell);
      }
      table.append(tr);
    }
    get('pairNote').hidden = !ordered.some(row => row.ambiguous);
    get('report').hidden = false;
  }
  return {start, retry, record, finish, spellingErrors:shared.spellingErrors};
}
