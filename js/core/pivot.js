// 樞紐彙總引擎（純邏輯，不碰 DOM）

const SEP = String.fromCharCode(0); // 鍵分隔字元——列/欄鍵本身可能含空白，用 NUL 避免碰撞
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
  count: { init: () => ({ n: 0 }),       add: a => { a.n++; },                out: a => a.n },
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
