import test from 'node:test';
import assert from 'node:assert/strict';
import { detectType, inferColumns } from '../js/core/infer.js';

test('detectType：純數字為 number', () => {
  assert.equal(detectType([1, 2, 3.5]), 'number');
});

test('detectType：千分位字串數字為 number', () => {
  assert.equal(detectType(['1,980', '2500', '300']), 'number');
});

test('detectType：Date 物件為 date', () => {
  assert.equal(detectType([new Date(2026, 0, 5), new Date(2026, 1, 6)]), 'date');
});

test('detectType：日期字串為 date', () => {
  assert.equal(detectType(['2026-01-05', '2026/2/6', '2026-03-15']), 'date');
});

test('detectType：文字為 text', () => {
  assert.equal(detectType(['北區', '南區', '中區']), 'text');
});

test('detectType：全空欄為 text', () => {
  assert.equal(detectType([null, '', undefined]), 'text');
});

test('detectType：少量例外不影響多數判定（8成門檻）', () => {
  assert.equal(detectType([1, 2, 3, 4, 5, 6, 7, 8, 9, '備註']), 'number');
});

test('inferColumns：回傳名稱/索引/型別/相異值數', () => {
  const headers = ['地區', '金額'];
  const rows = [['北區', 100], ['南區', 200], ['北區', 300]];
  const cols = inferColumns(headers, rows);
  assert.deepEqual(cols[0], { name: '地區', index: 0, type: 'text', distinct: 2 });
  assert.equal(cols[1].type, 'number');
  assert.equal(cols[1].distinct, 3);
});

test('inferColumns：空值不計入相異值', () => {
  const cols = inferColumns(['a'], [['x'], [null], [''], ['x']]);
  assert.equal(cols[0].distinct, 1);
});
