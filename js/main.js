import { inferColumns } from './core/infer.js';
import { computePivot, toAOA } from './core/pivot.js';
import { generateCandidates } from './core/suggest.js';
import { buildGoalOptions, buildMetricOptions, resolveCfg } from './core/wizard.js';
import { fileToSheet, csvTextToSheet, exportAOA } from './io/xlsx.js';

const $ = id => document.getElementById(id);
const AGG_LABEL = { sum: '加總', avg: '平均', count: '計數', min: '最小', max: '最大' };

const state = { headers: [], rows: [], columns: [], candidates: [], cfg: null, lastAOA: null, goal: null };

function show(step) {
  for (const s of ['step-upload', 'step-ask', 'step-pick', 'step-result']) $(s).hidden = s !== step;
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
  const goals = buildGoalOptions(state.columns, rows.length);
  if (goals.length > 0) {
    renderGoalStep(goals);
    show('step-ask');
  } else {
    show('step-pick');
  }
}

// —— 智慧精靈：主動提問 ——
function renderAskButtons(options, onPick) {
  const box = $('ask-options');
  box.innerHTML = '';
  for (const opt of options) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'ask-btn';
    el.textContent = opt.label;
    el.addEventListener('click', () => onPick(opt));
    box.appendChild(el);
  }
}

function renderGoalStep(goals) {
  state.goal = null;
  $('ask-title').textContent = '你想了解什麼？';
  renderAskButtons(goals, goal => {
    state.goal = goal;
    const metrics = buildMetricOptions(state.columns);
    if (metrics.length === 1) {
      finishWizard(metrics[0]); // 沒有數字欄可統計，只剩筆數，不用再問
    } else {
      renderMetricStep(metrics);
    }
  });
}

function renderMetricStep(metrics) {
  $('ask-title').textContent = '你想統計哪個數字？';
  renderAskButtons(metrics, finishWizard);
}

function finishWizard(metric) {
  state.cfg = resolveCfg(state.columns, state.goal, metric);
  renderResult();
  show('step-result');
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
  $('btn-skip-ask').addEventListener('click', () => show('step-pick'));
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
