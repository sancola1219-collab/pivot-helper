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
