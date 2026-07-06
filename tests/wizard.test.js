import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGoalOptions, buildMetricOptions, resolveCfg } from '../js/core/wizard.js';

const COLUMNS = [
  { name: '日期', index: 0, type: 'date', distinct: 20 },
  { name: '業務員', index: 1, type: 'text', distinct: 4 },
  { name: '地區', index: 2, type: 'text', distinct: 3 },
  { name: '訂單編號', index: 3, type: 'text', distinct: 100 },
  { name: '金額', index: 4, type: 'number', distinct: 90 },
];

test('buildGoalOptions：每個分類欄一個比較選項，排除流水號欄', () => {
  const opts = buildGoalOptions(COLUMNS, 100);
  const groups = opts.filter(o => o.type === 'group');
  assert.deepEqual(groups.map(o => o.index), [1, 2]);
  assert.ok(groups[0].label.includes('業務員'));
});

test('buildGoalOptions：有日期欄時包含每月趨勢選項', () => {
  const opts = buildGoalOptions(COLUMNS, 100);
  const month = opts.find(o => o.type === 'month');
  assert.ok(month);
  assert.equal(month.index, 0);
});

test('buildGoalOptions：兩個以上分類欄時包含交叉分析（相異值多的當列）', () => {
  const opts = buildGoalOptions(COLUMNS, 100);
  const cross = opts.find(o => o.type === 'cross');
  assert.ok(cross);
  assert.equal(cross.rowIndex, 1); // 業務員 distinct 4 >= 地區 3
  assert.equal(cross.colIndex, 2);
});

test('buildGoalOptions：沒有分類欄與日期欄時回傳空陣列', () => {
  const opts = buildGoalOptions([{ name: '金額', index: 0, type: 'number', distinct: 50 }], 50);
  assert.deepEqual(opts, []);
});

test('buildMetricOptions：每個數字欄一個加總選項，最後附筆數', () => {
  const opts = buildMetricOptions(COLUMNS);
  assert.equal(opts.length, 2); // 金額加總＋筆數
  assert.equal(opts[0].agg, 'sum');
  assert.equal(opts[0].index, 4);
  assert.equal(opts.at(-1).agg, 'count');
  assert.equal(opts.at(-1).index, null);
});

test('resolveCfg：分組＋加總', () => {
  const goal = { type: 'group', index: 1 };
  const metric = { agg: 'sum', index: 4 };
  const cfg = resolveCfg(COLUMNS, goal, metric);
  assert.deepEqual(cfg, {
    row: { index: 1, name: '業務員' }, col: null,
    value: { index: 4, name: '金額' }, agg: 'sum',
  });
});

test('resolveCfg：每月＋筆數', () => {
  const cfg = resolveCfg(COLUMNS, { type: 'month', index: 0 }, { agg: 'count', index: null });
  assert.deepEqual(cfg, {
    row: { index: 0, name: '日期', bucket: 'month' }, col: null,
    value: null, agg: 'count',
  });
});

test('resolveCfg：交叉＋加總', () => {
  const cfg = resolveCfg(COLUMNS, { type: 'cross', rowIndex: 1, colIndex: 2 }, { agg: 'sum', index: 4 });
  assert.deepEqual(cfg, {
    row: { index: 1, name: '業務員' }, col: { index: 2, name: '地區' },
    value: { index: 4, name: '金額' }, agg: 'sum',
  });
});
