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
