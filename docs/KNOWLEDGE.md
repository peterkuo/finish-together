# finish-together 專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔為 `finish-together` 專屬知識（壓縮後建議 ≤ 150 行）。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

### 專案願景與「為什麼要做」
- 讓煮多道菜的人不必心算「先下哪一道」，用實體圓形廚房計時器的直覺視覺，倒推所有菜色的下鍋順序並準時一起上桌。

### 🏛️ 不可動憲法原則
- 必須保留實體圓形廚房計時器的直覺視覺，數字一律等寬排版不抖動。
- 強制使用 Wake Lock API 防休眠，且所有計時狀態一律以 `Date.now()` 絕對時間戳計算，嚴禁以 `setInterval` 累減秒數。
- 嚴守零外部 CDN、零上傳隱私、零無聲音訊防休眠 hack。

### 🗣️ 真人關鍵原話摘錄
- `2026-12-25`：「多道菜『一起上桌』倒推計時器：保留實體圓形廚房計時器的直覺視覺，輸入多道菜名稱與烹調分鐘數（內建早餐／家常菜預設範例可一鍵試玩），按下『一起完成』（或指定目標上桌時刻），自動反推每道菜的下鍋順序與倒數時間軸，時間到逐項發聲與高亮提醒下鍋。重要工程護欄：強制 Wake Lock 防休眠並以 Date.now() 絕對時間戳校時防切背景飄移。」

## 💡 第二層：給人看的技術真相與決策依據

- `2026-12-25`｜鎖屏與背景分頁音效限制｜瀏覽器不會在手機鎖屏後保證執行 JS 或播放 Web Audio；因此採用 Screen Wake Lock 維持螢幕常亮，搭配 `Date.now()` 絕對時間戳在切回前景時自動精準校時，並合併補發未確認的下鍋提醒（不連環轟炸）。｜禁止改用無聲音訊 hack（遵守 `design.md`）。
- `2026-12-25`｜`history.mjs` 封存限制｜共用範本的 `tools/history.mjs` 會對 `offline.html` 做字串正則檢查，若出現 `localStorage.clear()`、`localStorage.key()`、或註解裡提到 `sessionStorage`／`indexedDB` 等字眼會拒絕封存。因此所有存取僅用 `localStorage.getItem/setItem/removeItem`。

## ⭐ 第三層：核心決策與踩坑解法

### 關鍵決策
- `2026-12-25`｜`version.js` 與 `Beta` 分離｜`version.js` 嚴格保持 `const RELEASE = 'v001';` 供 `sw.js`、`history.mjs` 與發布腳本解析，只在 UI 顯示層呈現 `v001 · Beta by TaiOne`。
- `2026-12-25`｜投遞箱相容修正｜`tools/publish.mjs` 檢查 `process.env.WEBAPP_DIRECTORY_QUEUE === '1'` 略過內層同步，交由外層 `publish-app.mjs --publish --queue` 原子入列 `directory_queue`。
- `2026-12-25`｜R053 分享歸類｜屬「帶參數設定型工具」，主頁提供「分享菜單」將 `[name, minutes]` 編碼進 `#menu=` 片段。

### 踩坑與解法
- `2026-12-25`｜多道菜同時間下鍋提醒合併｜同時到達下鍋點的菜色只播一次柔和提醒音，並在頂部橫幅合併顯示「請同時下鍋：N 道菜」，每道菜時間軸列仍保有獨立「已下鍋」確認鈕，避免音效重疊刺耳。
- `2026-12-25`｜CSS `display: flex` 覆蓋 HTML `[hidden]`｜倒數進行態 `.dish-list`、`.preset-bar`、`.add-row` 設了 `display: flex` 導致瀏覽器預設 `[hidden]` 失效；已在 `style.css` 加入全域 `[hidden] { display: none !important; }` 並以 `getComputedStyle(...).display === 'none'` 驗證 `[promote:global]`。

### 🚫 故意不做／已否決方案
- 不使用無聲音訊循環防休眠。
- 不在進行中倒數時允許 `site.js` 自動重載頁面（`canApplyUpdate()` 保護）。
- 不把菜色清單上傳至任何伺服器或統計端點。

## 📥 第四層：近期討論收件區（待壓縮）

（目前無）
