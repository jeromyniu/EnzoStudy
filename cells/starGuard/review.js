// 题目按题面去重。仅保留本局的作答明细，跨局只保存待复习题面与优先级。
function createGuardReview(win, root) {
  const key = 'star-guard-review-v1';
  const get = id => root.getElementById(id);
  let queue = new Map();
  try {
    const saved = JSON.parse(win.localStorage.getItem(key) || '[]');
    queue = new Map(saved.filter(row => Array.isArray(row) && typeof row[0] === 'string' &&
      Number.isSafeInteger(row[1]) && row[1] > 0));
  } catch {}
  const rows = new Map();
  const mastered = new Set();
  let errors, attempts, recovered, missed, ambiguous;
  function reset() {
    errors = new Set();
    ambiguous = false;
    attempts = 0;
  }
  function start() {
    rows.clear();
    mastered.clear();
    reset();
    recovered = missed = 0;
    get('report').hidden = true;
    get('reportRows').replaceChildren();
    return [...queue].sort((a,b) => b[1] - a[1]).map(([prompt]) => prompt);
  }
  function retry(input, twoVisible) {
    attempts++;
    errors.add(input);
    ambiguous ||= twoVisible;
  }
  function record(item, hit) {
    if (hit && !attempts) {
      if (!item.holes || item.holes.length === item.solution.length) mastered.add(item.prompt);
    } else {
      if (item.holes) mastered.delete(item.prompt);
      const row = rows.get(item.prompt) || {
        spelling: !!item.holes, prompt: item.prompt, display:item.reportPrompt, kind:item.kind || '数学', answer: item.solution, inputs: new Set(),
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
    for (const prompt of mastered) queue.delete(prompt);
    const ordered = [...rows.values()];
    for (const row of ordered) {
      if (!row.spelling || !mastered.has(row.prompt)) queue.set(row.prompt, (queue.get(row.prompt) || 0) + row.tries + 2 * row.missed);
    }
    try { win.localStorage.setItem(key, JSON.stringify([...queue])); } catch {}
    ordered.sort((a,b) => queue.get(b.prompt) - queue.get(a.prompt));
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
  return {start, retry, record, finish};
}
