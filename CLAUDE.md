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
- 自動驗證：頁面暴露 `window.__ph = { state, handleRows, computeAOA }`，瀏覽器隱藏時用 `preview_eval` 直接餵資料斷言 DOM，不靠截圖
- 發佈：git push（Pages 自動部署）。**每次發佈 bump `index.html` 的 `?v=` 與 `#buildtag`**（CDN 快取 10 分鐘）
- commit：繁中訊息
