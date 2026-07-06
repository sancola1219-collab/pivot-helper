// 依欄位型別自動產生「你可能想要的樞紐」候選清單（純邏輯，不碰 DOM）

function ref(c, bucket) {
  const o = { index: c.index, name: c.name };
  if (bucket) o.bucket = bucket;
  return o;
}

// 分類欄：文字、相異值 2~50、且不像流水號（相異值 < 8 成列數）
export function categoricalColumns(columns, rowCount) {
  return columns.filter(c => c.type === 'text' && c.distinct >= 2 && c.distinct <= 50 && c.distinct <= rowCount * 0.8);
}

export function generateCandidates(columns, rowCount) {
  const cats = categoricalColumns(columns, rowCount);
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
