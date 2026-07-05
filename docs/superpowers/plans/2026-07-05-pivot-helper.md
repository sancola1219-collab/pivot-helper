# 樞紐助手（Pivot Helper）實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 做一個純前端網頁工具：使用者把 Excel/CSV 拖進來，工具自動產生多種常見樞紐彙總的「結果範例卡片」，使用者挑一張最接近想要的，微調後下載算好的結果表（新 Excel 檔）。

**Architecture:** 零建置、ES modules 直接跑（與使用者其他專案同模式）。核心邏輯（欄位型別推斷、樞紐彙總、候選建議）是不碰 DOM 的純 JS 模組，用 `node --test` 測試；瀏覽器層只負責讀寫 xlsx（SheetJS 全域腳本）與 DOM 接線。三步驟 UI：上傳 → 挑範例 → 結果/微調/下載。

**Tech Stack:** 原生 HTML/CSS/JS（ES modules）、SheetJS（CDN 全域腳本，僅瀏覽器層使用）、node:test。

**專案位置：** `C:\Users\凱凱\Desktop\樞紐助手`（新資料夾、新 git repo，發佈到 `https://sancola1219-collab.github.io/pivot-helper/`）

**鐵律（沿用使用者既有專案約定）：**
- `js/core/*` 不碰 DOM/window/XLSX——這是測試能在 node 跑的前提。SheetJS 只准出現在 `js/io/xlsx.js` 與 `index.html`。
- 開發機瀏覽器常隱藏（截圖逾時、rAF 停擺）：驗證一律走 `window.__ph` 掛鉤 + `preview_eval` 同步斷言，不靠截圖。
- 每次發佈 bump `index.html` 的 `?v=` 與 `#buildtag`（GitHub Pages CDN 快取 10 分鐘）。
- 測試全綠才 commit；繁中 commit 訊息。

## 檔案結構

```
樞紐助手/
  index.html            三步驟 UI 骨架、SheetJS CDN 腳本、buildtag
  css/style.css         深色高級質感主題（使用者美學偏好：不要可愛風）
  js/core/infer.js      欄位型別偵測（number/date/text）＋相異值統計
  js/core/pivot.js      樞紐彙總引擎：toNumber、monthKey、computePivot、toAOA
  js/core/suggest.js    候選樞紐產生與排序（範例卡片的來源）
  js/io/xlsx.js         SheetJS 包裝：讀 xlsx/csv → {headers, rows}、匯出 AOA → xlsx
  js/main.js            DOM 接線、三步驟流程、__ph 驗證掛鉤
  sample/範例銷售資料.csv  展示與自動驗證用
  tests/infer.test.js
  tests/pivot.test.js
  tests/suggest.test.js
  package.json          {"type":"module"} — 沒有這個 node 測試會把 ESM 當 CJS 而全掛
  .claude/launch.json   preview 用（port 8124）
  CLAUDE.md             專案約定（本檔精華版）
```

**共用資料形狀（所有任務一致，勿改名）：**
- 欄位（column）：`{ name: string, index: number, type: 'number'|'date'|'text', distinct: number }`
- 樞紐設定（cfg）：`{ row: {index, name, bucket?: 'month'}, col: {index, name}|null, value: {index, name}|null, agg: 'sum'|'count'|'avg'|'min'|'max' }`
- 候選（candidate）：cfg 再加 `{ kind, title, score }`
- 彙總結果：`{ rowKeys: string[], colKeys: string[], cells: {[rk+'\u0000'+ck]: number|null}, rowTotals: {}, colTotals: {}, grandTotal }`

---

### Task 1: 專案骨架

**Files:**
- Create: `package.json`、`.gitignore`、`.claude/launch.json`、`CLAUDE.md`、`sample/範例銷售資料.csv`、`index.html`（占位版）、`css/style.css`（空檔占位）

- [ ] **Step 1: 建資料夾與 git init**

```powershell
New-Item -ItemType Directory -Force "C:\Users\凱凱\Desktop\樞紐助手"
Set-Location "C:\Users\凱凱\Desktop\樞紐助手"
git init -b main
```

- [ ] **Step 2: 寫 `package.json`**

```json
{
  "name": "pivot-helper",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
```

- [ ] **Step 3: 寫 `.gitignore`**

```
node_modules/
*.log
```

- [ ] **Step 4: 寫 `.claude/launch.json`**

```json
{
  "version": "0.0.1",
  "configurations": [
    {
      "name": "pivot",
      "runtimeExecutable": "npx",
      "runtimeArgs": ["http-server", "-p", "8124", "-c-1", "."],
      "port": 8124
    }
  ]
}
```

- [ ] **Step 5: 寫 `CLAUDE.md`**

```markdown
# 樞紐助手 — 開發指南

不會 Excel 樞紐的人用的網頁工具：拖入 xlsx/csv → 挑一張自動產生的彙總範例卡片 → 微調 → 下載算好的結果表。

- 純前端零建置，ES modules 直接跑；唯一外部依賴是 index.html 引入的 SheetJS CDN 全域腳本
- 線上網址：https://sancola1219-collab.github.io/pivot-helper/（repo：sancola1219-collab/pivot-helper，main 根目錄發佈）

## 鐵律
1. `js/core/*` 不碰 DOM/window/XLSX——node 測試的前提。SheetJS 只准出現在 `js/io/xlsx.js` 與 `index.html`。
2. DOM 接線集中在 `js/main.js`。
3. 資料形狀勿改：column `{name,index,type,distinct}`；cfg `{row:{index,name,bucket?},col,value,agg}`。

## 工作流程
- 測試：`node --test`（全綠才 commit）
- 本地執行：`.claude/launch.json` 的 preview（port 8124）
- 自動驗證：頁面暴露 `window.__ph = { state, handleRows }`，瀏覽器隱藏時用 `preview_eval` 直接餵資料斷言 DOM，不靠截圖
- 發佈：git push（Pages 自動部署）。**每次發佈 bump `index.html` 的 `?v=` 與 `#buildtag`**（CDN 快取 10 分鐘）
- commit：繁中訊息
```

- [ ] **Step 6: 寫 `sample/範例銷售資料.csv`**（UTF-8 編碼）

```csv
日期,業務員,地區,產品,數量,金額
2026-01-05,小明,北區,鍵盤,2,1980
2026-01-12,小華,南區,滑鼠,5,1500
2026-01-20,小明,北區,螢幕,1,4500
2026-02-03,小美,中區,鍵盤,3,2970
2026-02-11,小華,南區,螢幕,2,9000
2026-02-18,小明,北區,滑鼠,4,1200
2026-02-25,小美,中區,鍵盤,1,990
2026-03-04,小華,南區,鍵盤,2,1980
2026-03-09,小明,北區,螢幕,1,4500
2026-03-15,小美,中區,滑鼠,3,900
2026-03-22,小華,南區,滑鼠,2,600
2026-03-30,小明,北區,鍵盤,5,4950
```

- [ ] **Step 7: 寫占位 `index.html`（Task 6 會整檔換掉）與空的 `css/style.css`**

```html
<!DOCTYPE html>
<html lang="zh-Hant">
<head><meta charset="UTF-8"><title>樞紐助手</title></head>
<body><h1>樞紐助手（建置中）</h1></body>
</html>
```

- [ ] **Step 8: Commit**

```powershell
git add -A
git commit -m "chore: 專案骨架——package.json/launch.json/CLAUDE.md/範例資料"
```

---

### Task 2: 欄位型別偵測 `js/core/infer.js`

**Files:**
- Create: `js/core/infer.js`
- Test: `tests/infer.test.js`

- [ ] **Step 1: 寫失敗測試 `tests/infer.test.js`**

```js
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
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `node --test tests/infer.test.js`
Expected: FAIL，`ERR_MODULE_NOT_FOUND`（infer.js 還不存在）

- [ ] **Step 3: 寫 `js/core/infer.js`**

```js
// 欄位型別偵測：number / date / text（純邏輯，不碰 DOM）

const DATE_RE = /^\d{4}[-/年]\d{1,2}([-/月]\d{1,2}日?)?$/;

function isNumericString(v) {
  if (typeof v !== 'string' || v.trim() === '') return false;
  return Number.isFinite(Number(v.replace(/,/g, '')));
}

export function detectType(values) {
  const vs = values.filter(v => v !== null && v !== undefined && v !== '');
  if (vs.length === 0) return 'text';
  let num = 0, date = 0;
  for (const v of vs) {
    if (v instanceof Date) date++;
    else if (typeof v === 'string' && DATE_RE.test(v.trim())) date++;
    else if (typeof v === 'number' && Number.isFinite(v)) num++;
    else if (isNumericString(v)) num++;
  }
  if (date / vs.length >= 0.8) return 'date';
  if (num / vs.length >= 0.8) return 'number';
  return 'text';
}

export function inferColumns(headers, rows) {
  return headers.map((name, i) => {
    const values = rows.map(r => r[i]);
    const nonEmpty = values.filter(v => v !== null && v !== undefined && v !== '');
    const distinct = new Set(nonEmpty.map(v => (v instanceof Date ? v.getTime() : v))).size;
    return { name, index: i, type: detectType(values), distinct };
  });
}
```

- [ ] **Step 4: 跑測試確認通過**

Run: `node --test tests/infer.test.js`
Expected: PASS，9 個測試全綠

- [ ] **Step 5: Commit**

```powershell
git add js/core/infer.js tests/infer.test.js
git commit -m "feat: 欄位型別偵測——number/date/text 與相異值統計"
```

---

### Task 3: 樞紐引擎（單維）`js/core/pivot.js`

**Files:**
- Create: `js/core/pivot.js`
- Test: `tests/pivot.test.js`

- [ ] **Step 1: 寫失敗測試 `tests/pivot.test.js`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { toNumber, monthKey, keyLabel, computePivot } from '../js/core/pivot.js';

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
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `node --test tests/pivot.test.js`
Expected: FAIL，`ERR_MODULE_NOT_FOUND`

- [ ] **Step 3: 寫 `js/core/pivot.js`**

```js
// 樞紐彙總引擎（純邏輯，不碰 DOM）

const SEP = '\u0000';
const p2 = n => String(n).padStart(2, '0');

export function toNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function monthKey(v) {
  if (v instanceof Date) return `${v.getFullYear()}-${p2(v.getMonth() + 1)}`;
  const m = String(v).match(/^(\d{4})[-/年](\d{1,2})/);
  return m ? `${m[1]}-${p2(m[2])}` : null;
}

export function keyLabel(v, bucket) {
  if (v === null || v === undefined || v === '') return '(空白)';
  if (bucket === 'month') return monthKey(v) ?? '(空白)';
  if (v instanceof Date) return `${v.getFullYear()}-${p2(v.getMonth() + 1)}-${p2(v.getDate())}`;
  return String(v);
}

const AGGS = {
  sum:   { init: () => ({ s: 0, n: 0 }), add: (a, v) => { a.s += v; a.n++; }, out: a => (a.n ? a.s : null) },
  count: { init: () => ({ n: 0 }),       add: a => { a.n++; },               out: a => a.n },
  avg:   { init: () => ({ s: 0, n: 0 }), add: (a, v) => { a.s += v; a.n++; }, out: a => (a.n ? a.s / a.n : null) },
  min:   { init: () => ({ m: null }),    add: (a, v) => { if (a.m === null || v < a.m) a.m = v; }, out: a => a.m },
  max:   { init: () => ({ m: null }),    add: (a, v) => { if (a.m === null || v > a.m) a.m = v; }, out: a => a.m },
};

function sortKeys(keys) {
  const numeric = keys.length > 0 && keys.every(k => /^-?\d+(\.\d+)?$/.test(k));
  if (numeric) return keys.sort((a, b) => Number(a) - Number(b));
  return keys.sort((a, b) => a.localeCompare(b, 'zh-Hant'));
}

export function computePivot(rows, cfg) {
  const agg = AGGS[cfg.agg];
  const cells = new Map(), rowAcc = new Map(), colAcc = new Map();
  const grand = agg.init();
  const bump = (map, key, v) => {
    let a = map.get(key);
    if (!a) { a = agg.init(); map.set(key, a); }
    agg.add(a, v);
  };
  for (const r of rows) {
    const rk = keyLabel(r[cfg.row.index], cfg.row.bucket);
    const ck = cfg.col ? keyLabel(r[cfg.col.index], cfg.col.bucket) : '值';
    let v = null;
    if (cfg.agg !== 'count') {
      v = toNumber(r[cfg.value.index]);
      if (v === null) continue; // 非數值/空值列不納入彙總
    }
    bump(cells, rk + SEP + ck, v);
    bump(rowAcc, rk, v);
    bump(colAcc, ck, v);
    agg.add(grand, v);
  }
  const rowKeys = sortKeys([...rowAcc.keys()]);
  const colKeys = cfg.col ? sortKeys([...colAcc.keys()]) : ['值'];
  const out = { rowKeys, colKeys, cells: {}, rowTotals: {}, colTotals: {}, grandTotal: agg.out(grand) };
  for (const rk of rowKeys) {
    out.rowTotals[rk] = agg.out(rowAcc.get(rk));
    for (const ck of colKeys) {
      const a = cells.get(rk + SEP + ck);
      out.cells[rk + SEP + ck] = a ? agg.out(a) : null;
    }
  }
  for (const ck of colKeys) out.colTotals[ck] = agg.out(colAcc.get(ck));
  return out;
}

export function getCell(result, rk, ck) {
  return result.cells[rk + SEP + ck] ?? null;
}
```

- [ ] **Step 4: 跑測試確認通過**

Run: `node --test tests/pivot.test.js`
Expected: PASS，8 個測試全綠

- [ ] **Step 5: Commit**

```powershell
git add js/core/pivot.js tests/pivot.test.js
git commit -m "feat: 樞紐引擎——單維彙總 sum/count/avg/min/max 與月分組"
```

---

### Task 4: 交叉表與輸出表格 `toAOA`

**Files:**
- Modify: `js/core/pivot.js`（只新增 `toAOA`，不改既有程式）
- Test: `tests/pivot.test.js`（追加測試）

- [ ] **Step 1: 在 `tests/pivot.test.js` 末尾追加失敗測試**

```js
// ——以下為 Task 4 追加——
import { toAOA, getCell } from '../js/core/pivot.js';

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
```

- [ ] **Step 2: 跑測試確認新測試失敗**

Run: `node --test tests/pivot.test.js`
Expected: FAIL，`toAOA` 未匯出（SyntaxError: does not provide an export named 'toAOA'）

- [ ] **Step 3: 在 `js/core/pivot.js` 末尾加入 `toAOA`**

```js
// 彙總結果 → array-of-arrays（給表格渲染與 xlsx 匯出）
export function toAOA(result, { rowName, valueName }) {
  const single = result.colKeys.length === 1 && result.colKeys[0] === '值';
  if (single) {
    return [
      [rowName, valueName],
      ...result.rowKeys.map(rk => [rk, result.rowTotals[rk]]),
      ['總計', result.grandTotal],
    ];
  }
  return [
    [rowName, ...result.colKeys, '總計'],
    ...result.rowKeys.map(rk => [rk, ...result.colKeys.map(ck => getCell(result, rk, ck)), result.rowTotals[rk]]),
    ['總計', ...result.colKeys.map(ck => result.colTotals[ck]), result.grandTotal],
  ];
}
```

- [ ] **Step 4: 跑全部測試確認通過**

Run: `node --test`
Expected: PASS，全部測試綠（infer 9 + pivot 11）

- [ ] **Step 5: Commit**

```powershell
git add js/core/pivot.js tests/pivot.test.js
git commit -m "feat: 交叉表與 toAOA 輸出——含列/欄/總計"
```

---

### Task 5: 候選樞紐建議 `js/core/suggest.js`

**Files:**
- Create: `js/core/suggest.js`
- Test: `tests/suggest.test.js`

- [ ] **Step 1: 寫失敗測試 `tests/suggest.test.js`**

```js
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
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `node --test tests/suggest.test.js`
Expected: FAIL，`ERR_MODULE_NOT_FOUND`

- [ ] **Step 3: 寫 `js/core/suggest.js`**

```js
// 依欄位型別自動產生「你可能想要的樞紐」候選清單（純邏輯，不碰 DOM）

function ref(c, bucket) {
  const o = { index: c.index, name: c.name };
  if (bucket) o.bucket = bucket;
  return o;
}

export function generateCandidates(columns, rowCount) {
  // 分類欄：文字、相異值 2~50、且不像流水號（相異值 < 8 成列數）
  const cats = columns.filter(c => c.type === 'text' && c.distinct >= 2 && c.distinct <= 50 && c.distinct <= rowCount * 0.8);
  const nums = columns.filter(c => c.type === 'number');
  const dates = columns.filter(c => c.type === 'date');
  const out = [];

  for (const c of cats) {
    for (const v of nums) {
      out.push({
        kind: 'group-sum', agg: 'sum',
        title: `各「${c.name}」的「${v.name}」加總`,
        row: ref(c), col: null, value: ref(v),
        score: 30 - Math.abs(c.distinct - 8),
      });
    }
  }
  for (const d of dates) {
    for (const v of nums) {
      out.push({
        kind: 'month-sum', agg: 'sum',
        title: `每月「${v.name}」加總（依「${d.name}」）`,
        row: ref(d, 'month'), col: null, value: ref(v),
        score: 24, // 低於 group-sum 常見得分（30-|distinct-8|），讓分組加總排前面
      });
    }
  }
  if (nums.length > 0) {
    for (let i = 0; i < cats.length; i++) {
      for (let j = i + 1; j < cats.length; j++) {
        // 相異值多的當列、少的當欄，表格才不會太寬
        const [a, b] = cats[i].distinct >= cats[j].distinct ? [cats[i], cats[j]] : [cats[j], cats[i]];
        if (a.distinct > 15 || b.distinct > 12) continue;
        out.push({
          kind: 'cross-sum', agg: 'sum',
          title: `「${a.name}」×「${b.name}」的「${nums[0].name}」加總`,
          row: ref(a), col: ref(b), value: ref(nums[0]),
          score: 24 - Math.abs(a.distinct - 8) - Math.abs(b.distinct - 5),
        });
      }
    }
  }
  for (const c of cats) {
    out.push({
      kind: 'group-count', agg: 'count',
      title: `各「${c.name}」的筆數`,
      row: ref(c), col: null, value: null,
      score: 18 - Math.abs(c.distinct - 8),
    });
  }

  out.sort((x, y) => y.score - x.score);
  return out.slice(0, 8);
}
```

- [ ] **Step 4: 跑全部測試確認通過**

Run: `node --test`
Expected: PASS，全部測試綠

- [ ] **Step 5: Commit**

```powershell
git add js/core/suggest.js tests/suggest.test.js
git commit -m "feat: 候選樞紐建議——分組加總/每月/交叉表/計數，依欄位特徵排序"
```

---

### Task 6: 讀寫層 `js/io/xlsx.js` ＋ 完整 UI 骨架

**Files:**
- Create: `js/io/xlsx.js`
- Modify: `index.html`（整檔替換）
- Modify: `css/style.css`（整檔替換）

此任務無 node 測試（SheetJS 與 DOM 只在瀏覽器），驗證在 Task 7 末尾與 Task 8 一起做。

- [ ] **Step 1: 寫 `js/io/xlsx.js`**

```js
// SheetJS 包裝——全案唯一可以碰 XLSX 全域的模組（index.html 以 <script> 載入）
/* global XLSX */

function wbToSheet(wb) {
  const name = wb.SheetNames[0];
  const ws = wb.Sheets[name];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
  while (aoa.length && aoa[aoa.length - 1].every(v => v === null || v === '')) aoa.pop();
  if (aoa.length < 2) throw new Error('資料至少要有標題列與一列資料');
  const headers = aoa[0].map((h, i) => (h === null || h === '' ? `欄${i + 1}` : String(h)));
  const rows = aoa.slice(1).map(r => Array.from({ length: headers.length }, (_, i) => r[i] ?? null));
  return { sheetName: name, headers, rows };
}

export async function fileToSheet(file) {
  if (/\.csv$/i.test(file.name)) {
    const buf = await file.arrayBuffer();
    let text = new TextDecoder('utf-8').decode(buf);
    if (text.includes('�')) text = new TextDecoder('big5').decode(buf); // 台灣舊 CSV 常是 Big5
    return csvTextToSheet(text);
  }
  return wbToSheet(XLSX.read(await file.arrayBuffer(), { cellDates: true }));
}

export function csvTextToSheet(text) {
  return wbToSheet(XLSX.read(text, { type: 'string', cellDates: true }));
}

export function exportAOA(aoa, filename) {
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '樞紐結果');
  XLSX.writeFile(wb, filename);
}
```

- [ ] **Step 2: 整檔替換 `index.html`**

```html
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>樞紐助手</title>
<link rel="stylesheet" href="css/style.css?v=1">
<script src="https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js"></script>
</head>
<body>
<header>
  <h1>樞紐助手</h1>
  <p class="tagline">不會設定樞紐分析表？把 Excel 丟進來，挑一張像你要的結果就好。</p>
</header>
<main>
  <section id="step-upload">
    <div id="dropzone" tabindex="0">把 Excel（.xlsx）或 CSV 檔拖到這裡<br><span class="sub">或點一下選擇檔案</span></div>
    <input type="file" id="file-input" accept=".xlsx,.xls,.csv" hidden>
    <button id="btn-sample" type="button" class="ghost">沒有檔案？用範例資料試試</button>
  </section>
  <section id="step-pick" hidden>
    <h2>挑一個像你要的結果</h2>
    <p class="hint">以下是根據你的資料自動做出的常見彙總，點選最接近你想要的那張。</p>
    <div id="cards"></div>
    <button id="btn-restart2" type="button" class="ghost">← 重新選檔</button>
  </section>
  <section id="step-result" hidden>
    <h2>結果</h2>
    <div id="controls">
      <label>列（分組依據）<select id="sel-row"></select></label>
      <label>欄（可選）<select id="sel-col"></select></label>
      <label>統計欄位<select id="sel-val"></select></label>
      <label>彙總方式<select id="sel-agg"></select></label>
    </div>
    <div id="result-table"></div>
    <div class="actions">
      <button id="btn-download" type="button" class="primary">下載 Excel</button>
      <button id="btn-back" type="button" class="ghost">← 回範例</button>
      <button id="btn-restart" type="button" class="ghost">重新開始</button>
    </div>
  </section>
</main>
<footer><span id="buildtag">v1.0.0</span></footer>
<script type="module" src="js/main.js?v=1"></script>
</body>
</html>
```

- [ ] **Step 3: 整檔替換 `css/style.css`**（深色高級質感，使用者美學：不要可愛風）

```css
* { box-sizing: border-box; margin: 0; }
:root {
  --bg: #14161a; --panel: #1d2026; --line: #2c3038;
  --fg: #e6e4de; --dim: #9a978f; --accent: #c8a24a;
}
body {
  background: var(--bg); color: var(--fg); min-height: 100vh;
  font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
  display: flex; flex-direction: column;
}
header { padding: 40px 24px 8px; text-align: center; }
h1 { font-size: 1.9rem; letter-spacing: .35em; text-indent: .35em; font-weight: 600; }
.tagline { color: var(--dim); margin-top: 10px; }
main { flex: 1; width: min(960px, 100%); margin: 0 auto; padding: 24px; }
h2 { font-size: 1.15rem; margin-bottom: 8px; letter-spacing: .1em; }
.hint, .sub { color: var(--dim); font-size: .9rem; }

#dropzone {
  border: 1px dashed var(--line); border-radius: 10px; background: var(--panel);
  padding: 64px 24px; text-align: center; cursor: pointer; line-height: 2;
  transition: border-color .15s, background .15s;
}
#dropzone.over, #dropzone:hover { border-color: var(--accent); background: #22252c; }
#btn-sample { margin-top: 16px; }

#cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; margin: 16px 0; }
.card {
  background: var(--panel); border: 1px solid var(--line); border-radius: 10px;
  padding: 14px; text-align: left; color: var(--fg); cursor: pointer; font: inherit;
  transition: border-color .15s, transform .15s;
}
.card:hover { border-color: var(--accent); transform: translateY(-2px); }
.card h3 { font-size: .95rem; margin-bottom: 10px; color: var(--accent); font-weight: 600; }

table { border-collapse: collapse; width: 100%; font-size: .85rem; }
th, td { border: 1px solid var(--line); padding: 5px 10px; text-align: left; }
th { background: #23262d; color: var(--dim); font-weight: 600; }
td.num { text-align: right; font-variant-numeric: tabular-nums; }
tr:last-child td { border-top: 2px solid var(--accent); font-weight: 600; }
.more { color: var(--dim); font-size: .8rem; margin-top: 6px; }

#controls { display: flex; flex-wrap: wrap; gap: 14px; margin: 14px 0 18px; }
#controls label { display: flex; flex-direction: column; gap: 6px; font-size: .85rem; color: var(--dim); }
select {
  background: var(--panel); color: var(--fg); border: 1px solid var(--line);
  border-radius: 6px; padding: 7px 10px; font: inherit; min-width: 150px;
}
select:disabled { opacity: .4; }

#result-table { overflow-x: auto; background: var(--panel); border-radius: 10px; padding: 12px; }
.actions { display: flex; gap: 12px; margin-top: 18px; }
button {
  font: inherit; border-radius: 8px; padding: 10px 22px; cursor: pointer;
  border: 1px solid var(--line); background: var(--panel); color: var(--fg);
}
button.primary { background: var(--accent); border-color: var(--accent); color: #14161a; font-weight: 700; }
button.ghost { background: transparent; color: var(--dim); }
button:hover { filter: brightness(1.15); }

footer { text-align: center; padding: 16px; color: #55524b; font-size: .75rem; }
```

- [ ] **Step 4: Commit**

```powershell
git add js/io/xlsx.js index.html css/style.css
git commit -m "feat: SheetJS 讀寫層與三步驟 UI 骨架——深色主題"
```

---

### Task 7: 主流程 `js/main.js`（上傳→卡片→結果→下載）

**Files:**
- Create: `js/main.js`

- [ ] **Step 1: 寫 `js/main.js`**

```js
import { inferColumns } from './core/infer.js';
import { computePivot, toAOA } from './core/pivot.js';
import { generateCandidates } from './core/suggest.js';
import { fileToSheet, csvTextToSheet, exportAOA } from './io/xlsx.js';

const $ = id => document.getElementById(id);
const AGG_LABEL = { sum: '加總', avg: '平均', count: '計數', min: '最小', max: '最大' };

const state = { headers: [], rows: [], columns: [], candidates: [], cfg: null, lastAOA: null };

function show(step) {
  for (const s of ['step-upload', 'step-pick', 'step-result']) $(s).hidden = s !== step;
}

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const fmt = v => (typeof v === 'number' ? v.toLocaleString('zh-Hant', { maximumFractionDigits: 2 }) : (v ?? ''));

function renderTable(aoa, limit = Infinity) {
  const body = aoa.slice(1, 1 + limit);
  let html = '<table><thead><tr>' + aoa[0].map(h => `<th>${esc(h)}</th>`).join('') + '</tr></thead><tbody>';
  for (const r of body) {
    html += '<tr>' + r.map((v, i) => `<td${i > 0 && typeof v === 'number' ? ' class="num"' : ''}>${esc(fmt(v))}</td>`).join('') + '</tr>';
  }
  html += '</tbody></table>';
  if (aoa.length - 1 > body.length) html += `<p class="more">（預覽前 ${body.length} 列，共 ${aoa.length - 1} 列）</p>`;
  return html;
}

function rowLabel(cfg) { return cfg.row.bucket === 'month' ? `${cfg.row.name}（月）` : cfg.row.name; }
function valueLabel(cfg) { return cfg.agg === 'count' ? '筆數' : `${cfg.value.name} ${AGG_LABEL[cfg.agg]}`; }

function computeAOA(cfg) {
  const result = computePivot(state.rows, cfg);
  return toAOA(result, { rowName: rowLabel(cfg), valueName: valueLabel(cfg) });
}

// —— 步驟 1：載入資料 ——
function handleRows(headers, rows) {
  state.headers = headers;
  state.rows = rows;
  state.columns = inferColumns(headers, rows);
  state.candidates = generateCandidates(state.columns, rows.length);
  if (state.candidates.length === 0) {
    alert('找不到適合分組的欄位（需要至少一個文字分類欄或日期欄）。');
    return;
  }
  renderCards();
  show('step-pick');
}

async function handleFile(file) {
  try {
    const { headers, rows } = await fileToSheet(file);
    handleRows(headers, rows);
  } catch (e) {
    alert('讀檔失敗：' + e.message);
  }
}

async function loadSample() {
  const res = await fetch('sample/範例銷售資料.csv?v=1');
  const { headers, rows } = csvTextToSheet(await res.text());
  handleRows(headers, rows);
}

// —— 步驟 2：範例卡片 ——
function renderCards() {
  const box = $('cards');
  box.innerHTML = '';
  for (const cand of state.candidates) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'card';
    el.innerHTML = `<h3>${esc(cand.title)}</h3>` + renderTable(computeAOA(cand), 5);
    el.addEventListener('click', () => {
      state.cfg = structuredClone(cand);
      renderResult();
      show('step-result');
    });
    box.appendChild(el);
  }
}

// —— 步驟 3：結果與微調 ——
function fillSelect(sel, options, value) {
  sel.innerHTML = options.map(o => `<option value="${o.value}">${esc(o.label)}</option>`).join('');
  sel.value = value;
}

function syncControls() {
  const cfg = state.cfg, cols = state.columns;
  const rowOpts = [];
  for (const c of cols) {
    rowOpts.push({ value: String(c.index), label: c.name });
    if (c.type === 'date') rowOpts.push({ value: `${c.index}:month`, label: `${c.name}（依月）` });
  }
  fillSelect($('sel-row'), rowOpts, cfg.row.bucket ? `${cfg.row.index}:month` : String(cfg.row.index));

  const colOpts = [{ value: '', label: '（無）' },
    ...cols.filter(c => c.index !== cfg.row.index).map(c => ({ value: String(c.index), label: c.name }))];
  fillSelect($('sel-col'), colOpts, cfg.col ? String(cfg.col.index) : '');

  const nums = cols.filter(c => c.type === 'number');
  fillSelect($('sel-val'), nums.map(c => ({ value: String(c.index), label: c.name })),
    cfg.value ? String(cfg.value.index) : (nums[0] ? String(nums[0].index) : ''));
  $('sel-val').disabled = cfg.agg === 'count' || nums.length === 0;

  fillSelect($('sel-agg'), Object.entries(AGG_LABEL).map(([v, l]) => ({ value: v, label: l })), cfg.agg);
}

function readControls() {
  const [ri, bucket] = $('sel-row').value.split(':');
  const rc = state.columns[Number(ri)];
  const cfg = { row: { index: rc.index, name: rc.name }, col: null, value: null, agg: $('sel-agg').value };
  if (bucket) cfg.row.bucket = 'month';
  if ($('sel-col').value !== '') {
    const cc = state.columns[Number($('sel-col').value)];
    cfg.col = { index: cc.index, name: cc.name };
  }
  if (cfg.agg !== 'count') {
    const vc = state.columns[Number($('sel-val').value)];
    if (vc) cfg.value = { index: vc.index, name: vc.name };
    else cfg.agg = 'count'; // 沒有數字欄可統計時退回計數
  }
  state.cfg = cfg;
}

function renderResult() {
  syncControls();
  state.lastAOA = computeAOA(state.cfg);
  $('result-table').innerHTML = renderTable(state.lastAOA);
}

// —— DOM 接線（集中在此） ——
function attach() {
  const drop = $('dropzone'), fileInput = $('file-input');
  drop.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    if (fileInput.files[0]) handleFile(fileInput.files[0]);
    fileInput.value = '';
  });
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => {
    e.preventDefault();
    drop.classList.remove('over');
    if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  });
  $('btn-sample').addEventListener('click', loadSample);
  for (const id of ['sel-row', 'sel-col', 'sel-val', 'sel-agg']) {
    $(id).addEventListener('change', () => { readControls(); renderResult(); });
  }
  $('btn-download').addEventListener('click', () => exportAOA(state.lastAOA, '樞紐結果.xlsx'));
  $('btn-back').addEventListener('click', () => show('step-pick'));
  $('btn-restart').addEventListener('click', () => show('step-upload'));
  $('btn-restart2').addEventListener('click', () => show('step-upload'));

  // 自動驗證掛鉤：瀏覽器隱藏時可用 preview_eval 直接餵資料
  window.__ph = { state, handleRows, computeAOA };
}
attach();
```

- [ ] **Step 2: 用 preview 驗證整個流程（不靠截圖）**

啟動 preview（`preview_start` name=`pivot`），然後用 `preview_eval` 依序斷言：

```js
// 1. 用範例資料走完載入（合成流程，不經過檔案對話框）
(async () => {
  const res = await fetch('sample/範例銷售資料.csv');
  const text = await res.text();
  const wb = XLSX.read(text, { type: 'string' });
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: null });
  window.__ph.handleRows(aoa[0].map(String), aoa.slice(1));
  return {
    cards: document.querySelectorAll('#cards .card').length,
    pickVisible: !document.getElementById('step-pick').hidden,
  };
})()
```
Expected: `cards` 介於 1~8、`pickVisible: true`

```js
// 2. 點第一張卡片 → 結果頁出現表格與總計列
(() => {
  document.querySelector('#cards .card').click();
  const cells = [...document.querySelectorAll('#result-table tr:last-child td')].map(td => td.textContent);
  return {
    resultVisible: !document.getElementById('step-result').hidden,
    lastRow: cells,
    aoa: window.__ph.state.lastAOA,
  };
})()
```
Expected: `resultVisible: true`、`lastRow[0]` 為「總計」。依排序，第一張卡片是「各『業務員』的『數量』加總」，`aoa` 總計值 = 31（範例資料數量全部加總）。若想再驗金額：把「統計欄位」下拉改成金額，總計應為 35070。

```js
// 3. 改彙總方式為計數 → 表格重算
(() => {
  const sel = document.getElementById('sel-agg');
  sel.value = 'count';
  sel.dispatchEvent(new Event('change'));
  return window.__ph.state.lastAOA.at(-1);
})()
```
Expected: 總計列最後一格 = 12（範例資料共 12 列）

再用 `preview_console_logs`（level=error）確認無錯誤。

- [ ] **Step 3: Commit**

```powershell
git add js/main.js
git commit -m "feat: 主流程——上傳/範例卡片/結果微調/下載與 __ph 驗證掛鉤"
```

---

### Task 8: 整體驗證與首次發佈

**Files:**
- Modify: `index.html`（bump 版本字樣，如有需要）

- [ ] **Step 1: 全套測試最後確認**

Run: `node --test`
Expected: 全綠（infer 9 + pivot 11 + suggest 6 = 26 個測試）

- [ ] **Step 2: preview 跑一次 Task 7 Step 2 的三段驗證**（若剛做完 Task 7 可略過）

- [ ] **Step 3: 建 GitHub repo（gh CLI 不可用，走 REST API；PAT 在 Windows 認證管理員）**

PowerShell 5.1 讀憑證必須用 cmd 重導向，不可用 PS 管線餵 secret：

```powershell
Set-Location "C:\Users\凱凱\Desktop\樞紐助手"
Set-Content -Path cred-in.txt -Value "protocol=https`nhost=github.com`n" -Encoding ascii
$cred = cmd /c "git credential fill < cred-in.txt"
Remove-Item cred-in.txt -Confirm:$false
$pat = ($cred | Where-Object { $_ -like 'password=*' }) -replace '^password=', ''
$headers = @{ Authorization = "token $pat"; 'User-Agent' = 'pivot-helper'; Accept = 'application/vnd.github+json' }
Invoke-RestMethod -Method Post -Uri 'https://api.github.com/user/repos' -Headers $headers -ContentType 'application/json' -Body '{"name":"pivot-helper","description":"不會樞紐也能做樞紐——拖入 Excel、挑範例、下載結果","auto_init":false}'
```

Expected: 回傳 JSON 含 `"full_name": "sancola1219-collab/pivot-helper"`

- [ ] **Step 4: push 並開啟 GitHub Pages**

```powershell
git remote add origin https://github.com/sancola1219-collab/pivot-helper.git
git push -u origin main
Invoke-RestMethod -Method Post -Uri 'https://api.github.com/repos/sancola1219-collab/pivot-helper/pages' -Headers $headers -ContentType 'application/json' -Body '{"source":{"branch":"main","path":"/"}}'
```

Expected: push 成功；Pages API 回傳 201（若回 409 表示已存在，也算成功）

- [ ] **Step 5: 驗證線上網址**

等 1~2 分鐘後用 WebFetch 或 preview 開 `https://sancola1219-collab.github.io/pivot-helper/`，確認標題「樞紐助手」與 buildtag `v1.0.0` 出現。CDN 快取 10 分鐘，若沒出現先等再試。

- [ ] **Step 6: 更新記憶**

在使用者記憶 `project-*` 中補一筆：樞紐助手已上線 `…/pivot-helper/`，repo 內 CLAUDE.md 為接手入口。

---

## 後續擴充（本次不做，YAGNI）

- 多工作表選擇（目前固定讀第一張）
- 自由描述→樞紐設定的關鍵字比對
- 產出「在 Excel 裡自己做樞紐」的步驟教學
- 真正的 PivotTable 物件寫入 xlsx
