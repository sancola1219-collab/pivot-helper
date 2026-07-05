import test from 'node:test';
import assert from 'node:assert/strict';
import { toNumber, monthKey, keyLabel, computePivot, toAOA, getCell } from '../js/core/pivot.js';

// 欄位：0=地區, 1=產品, 2=金額, 3=日期
const ROWS = [
  ['北區', '鍵盤', 100, '2026-01-05'],
  ['北區', '滑鼠', 50, '2026-01-20'],
  ['南區', '鍵盤', 200, '2026-02-03'],
  ['南區', '鍵盤', 300, '2026-02-15'],
  ['南區', '滑鼠', null, '2026-03-01'],
];

test('toNumber：數字/千分位字串/非數值', () => {
  assert.equal(toNumber(42), 42);
  assert.equal(toNumber('1,980'), 1980);
  assert.equal(toNumber('abc'), null);
  assert.equal(toNumber(''), null);
  assert.equal(toNumber(null), null);
});

test('monthKey：Date 與字串日期', () => {
  assert.equal(monthKey(new Date(2026, 0, 15)), '2026-01');
  assert.equal(monthKey('2026-1-15'), '2026-01');
  assert.equal(monthKey('2026/03/02'), '2026-03');
  assert.equal(monthKey('不是日期'), null);
});

test('keyLabel：空值顯示（空白）', () => {
  assert.equal(keyLabel(null), '(空白)');
  assert.equal(keyLabel(''), '(空白)');
  assert.equal(keyLabel('北區'), '北區');
});

test('單維加總：null 值列不納入', () => {
  const r = computePivot(ROWS, { row: { index: 0 }, col: null, value: { index: 2 }, agg: 'sum' });
  assert.equal(r.rowKeys.length, 2);
  assert.equal(r.rowTotals['北區'], 150);
  assert.equal(r.rowTotals['南區'], 500);
  assert.equal(r.grandTotal, 650);
});

test('計數：不需要值欄位，null 值也算一列', () => {
  const r = computePivot(ROWS, { row: { index: 0 }, col: null, value: null, agg: 'count' });
  assert.equal(r.rowTotals['北區'], 2);
  assert.equal(r.rowTotals['南區'], 3);
  assert.equal(r.grandTotal, 5);
});

test('平均與最小/最大', () => {
  const avg = computePivot(ROWS, { row: { index: 0 }, col: null, value: { index: 2 }, agg: 'avg' });
  assert.equal(avg.rowTotals['北區'], 75);
  const min = computePivot(ROWS, { row: { index: 0 }, col: null, value: { index: 2 }, agg: 'min' });
  assert.equal(min.rowTotals['北區'], 50);
  const max = computePivot(ROWS, { row: { index: 0 }, col: null, value: { index: 2 }, agg: 'max' });
  assert.equal(max.rowTotals['南區'], 300);
});

test('依月分組：值為 null 的列在 sum 下不產生月份鍵', () => {
  const r = computePivot(ROWS, { row: { index: 3, bucket: 'month' }, col: null, value: { index: 2 }, agg: 'sum' });
  assert.deepEqual(r.rowKeys, ['2026-01', '2026-02']);
  assert.equal(r.rowTotals['2026-01'], 150);
  assert.equal(r.rowTotals['2026-02'], 500);
});

test('數字鍵依數值排序', () => {
  const rows = [[10, 1], [2, 1], [10, 1]];
  const r = computePivot(rows, { row: { index: 0 }, col: null, value: null, agg: 'count' });
  assert.deepEqual(r.rowKeys, ['2', '10']);
});

test('交叉表：地區×產品加總', () => {
  const r = computePivot(ROWS, { row: { index: 0 }, col: { index: 1 }, value: { index: 2 }, agg: 'sum' });
  assert.equal(getCell(r, '南區', '鍵盤'), 500);
  assert.equal(getCell(r, '北區', '滑鼠'), 50);
  assert.equal(getCell(r, '南區', '滑鼠'), null); // 只有 null 值的格子
  assert.equal(r.colTotals['鍵盤'], 600);
  assert.equal(r.grandTotal, 650);
});

test('toAOA：單維輸出＝標題列＋資料列＋總計列', () => {
  const r = computePivot(ROWS, { row: { index: 0 }, col: null, value: { index: 2 }, agg: 'sum' });
  const aoa = toAOA(r, { rowName: '地區', valueName: '金額 加總' });
  assert.deepEqual(aoa[0], ['地區', '金額 加總']);
  assert.equal(aoa.length, 4); // 標題＋2 資料列＋總計
  assert.deepEqual(aoa[aoa.length - 1], ['總計', 650]);
});

test('toAOA：交叉表輸出含欄總計與列總計', () => {
  const r = computePivot(ROWS, { row: { index: 0 }, col: { index: 1 }, value: { index: 2 }, agg: 'sum' });
  const aoa = toAOA(r, { rowName: '地區', valueName: '金額 加總' });
  assert.deepEqual(aoa[0], ['地區', ...r.colKeys, '總計']);
  const northRow = aoa.find(row => row[0] === '北區');
  assert.equal(northRow[northRow.length - 1], 150);
  const last = aoa[aoa.length - 1];
  assert.equal(last[0], '總計');
  assert.equal(last[last.length - 1], 650);
});
