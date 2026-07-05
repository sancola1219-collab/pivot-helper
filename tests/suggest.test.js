import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCandidates } from '../js/core/suggest.js';

const COLUMNS = [
  { name: '日期', index: 0, type: 'date', distinct: 20 },
  { name: '業務員', index: 1, type: 'text', distinct: 4 },
  { name: '地區', index: 2, type: 'text', distinct: 3 },
  { name: '訂單編號', index: 3, type: 'text', distinct: 100 },
  { name: '金額', index: 4, type: 'number', distinct: 90 },
];

test('候選數量上限 8，且每個候選欄位齊全', () => {
  const cands = generateCandidates(COLUMNS, 100);
  assert.ok(cands.length > 0 && cands.length <= 8);
  for (const c of cands) {
    assert.ok(c.title && c.kind && c.agg && c.row && typeof c.score === 'number');
  }
});

test('高相異值文字欄（訂單編號）不會當分組欄', () => {
  const cands = generateCandidates(COLUMNS, 100);
  assert.ok(cands.every(c => c.row.index !== 3 && (c.col === null || c.col.index !== 3)));
});

test('排第一的是分組加總（group-sum）', () => {
  const cands = generateCandidates(COLUMNS, 100);
  assert.equal(cands[0].kind, 'group-sum');
  assert.equal(cands[0].agg, 'sum');
});

test('有日期欄與數字欄時包含每月加總', () => {
  const cands = generateCandidates(COLUMNS, 100);
  const monthly = cands.find(c => c.kind === 'month-sum');
  assert.ok(monthly);
  assert.equal(monthly.row.bucket, 'month');
});

test('包含兩個分類欄的交叉表', () => {
  const cands = generateCandidates(COLUMNS, 100);
  assert.ok(cands.some(c => c.kind === 'cross-sum' && c.col !== null));
});

test('沒有分類欄與日期欄時回傳空陣列', () => {
  const cands = generateCandidates([{ name: '金額', index: 0, type: 'number', distinct: 50 }], 50);
  assert.deepEqual(cands, []);
});
