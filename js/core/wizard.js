// 智慧精靈：分析欄位後主動提問，把白話回答轉成樞紐設定（純邏輯，不碰 DOM）

import { categoricalColumns } from './suggest.js';

// 問題一「你想了解什麼？」的選項
export function buildGoalOptions(columns, rowCount) {
  const cats = categoricalColumns(columns, rowCount);
  const dates = columns.filter(c => c.type === 'date');
  const out = [];
  for (const c of cats) {
    out.push({ id: `group:${c.index}`, type: 'group', index: c.index, label: `比較不同「${c.name}」的表現` });
  }
  for (const d of dates) {
    out.push({ id: `month:${d.index}`, type: 'month', index: d.index, label: `看時間趨勢——每月變化（依「${d.name}」）` });
  }
  if (cats.length >= 2) {
    // 挑相異值最接近理想大小的兩欄；相異值多的當列，表格才不會太寬
    const sorted = [...cats].sort((a, b) => Math.abs(a.distinct - 8) - Math.abs(b.distinct - 8));
    const [a, b] = sorted;
    const [row, col] = a.distinct >= b.distinct ? [a, b] : [b, a];
    out.push({
      id: 'cross', type: 'cross', rowIndex: row.index, colIndex: col.index,
      label: `交叉分析「${row.name}」×「${col.name}」（同時看兩個條件）`,
    });
  }
  return out;
}

// 問題二「你想統計哪個數字？」的選項
export function buildMetricOptions(columns) {
  const out = columns
    .filter(c => c.type === 'number')
    .map(c => ({ id: `sum:${c.index}`, agg: 'sum', index: c.index, label: `「${c.name}」加總` }));
  out.push({ id: 'count', agg: 'count', index: null, label: '筆數（有幾筆資料）' });
  return out;
}

// 兩題答案 → 樞紐設定 cfg
export function resolveCfg(columns, goal, metric) {
  const rowIndex = goal.type === 'cross' ? goal.rowIndex : goal.index;
  const row = { index: rowIndex, name: columns[rowIndex].name };
  if (goal.type === 'month') row.bucket = 'month';
  const cfg = { row, col: null, value: null, agg: metric.agg };
  if (goal.type === 'cross') cfg.col = { index: goal.colIndex, name: columns[goal.colIndex].name };
  if (metric.agg !== 'count') cfg.value = { index: metric.index, name: columns[metric.index].name };
  return cfg;
}
