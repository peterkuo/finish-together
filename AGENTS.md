# finish-together 專案規則

此為獨立的 GitHub Pages Web App（同步廚房計時器 / Finish Together）。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節，再讀本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、`docs/RIGHTS.md` 與 Git 狀態。

## 本專案特有需求與例外

- **產品定位（W2-A #23）**：多道菜「一起上桌」倒推廚房計時器，保留實體圓形發條計時器直覺視覺與等寬穩定數字。
- **工程護欄**：
  - 一律以 `Date.now()` 絕對時間戳推導每道菜剩餘時間與下鍋狀態，嚴禁以 `setInterval` 累減秒數。
  - 倒數進行中申請 `navigator.wakeLock.request('screen')`，並在 `visibilitychange`／`pageshow` 回前景時重新申請；嚴禁使用無聲音訊 hack 防休眠。
  - `localStorage` 僅使用 `getItem` / `setItem` / `removeItem`（相容 `tools/history.mjs` 自動隔離封存），所有讀寫包在 `try/catch` 並帶 `schemaVersion: 1`。
  - Web Audio 提示音需在使用者手勢中初始化，並於閒置／`pagehide` 時 `suspend()` / `close()` 回收資源。
- **版本標記**：`version.js` 維持嚴格格式 `const RELEASE = 'v001';`，頁首顯示層加註低調 `v001 · Beta by TaiOne`（轉正前須先通過 Persona QA 畢業考）。
- **分享歸類（R053）**：屬於「帶參數設定型工具」，主頁提供「分享菜單」按鈕，僅編碼 `[菜名, 分鐘數]` 至 `#menu=` 片段。
- **投遞箱同步**：`tools/publish.mjs` 支援 `WEBAPP_DIRECTORY_QUEUE=1`，配合 `webapp-kit/tools/publish-app.mjs finish-together --publish --queue` 使用，避免搶佔 `webApps` 鎖。
