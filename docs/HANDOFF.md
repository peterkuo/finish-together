# finish-together 專案交接

## 目標與使用情境
- **產品名稱**：同步廚房計時器（Finish Together），W2-A #23。
- **核心價值**：輸入多道菜與烹調分鐘數，保留實體圓形廚房計時器視覺，按下「一起完成」或指定目標上桌時刻，自動倒推下鍋順序與發聲／高亮提醒，讓多道菜同時熱騰騰上桌。
- **裝置策略**：一般全裝置工具（行動裝置單手直向優先，桌面 860px 以上採左計時盤＋右清單／時間軸雙欄）。

## 使用者已確認的偏好、專案例外及原因
- 使用者已一次性授權自主設計規格、實作、驗收、單檔離線版、`git & gh` 建立公開儲存庫 `peterkuo/finish-together`、啟用 Pages（標記 `v001 · Beta`）、公開目錄走投遞箱 `--queue` 同步與標準收尾。
- **R053 分享歸類**：屬「可分享設定型工具」，主頁菜單標題列提供「分享菜單」按鈕，將 `[菜名, 分鐘數]` 編碼至 `#menu=` 片段。
- **版本顯示**：`version.js` 嚴格保持 `const RELEASE = 'v002';`，頁首顯示層加註低調 `v002 · Beta by TaiOne`。

## 檔案分工、資料保存、版本與快取機制
- 核心檔案：`index.html`、`style.css`、`app.js`、`locales.js`（18 語系）、`version.js`、`site.js`、`sw.js`、`download.js`、`versions.js`、`manifest.webmanifest`、`offline.html`。
- 儲存鍵（全數只用 `getItem`/`setItem`/`removeItem` 並包 `try/catch`）：
  - `finish-together.language`：手動選擇的語系
  - `finish-together.prefs`：提示音開關、音色、震動偏好（`schemaVersion: 1`）
  - `finish-together.state`：菜色清單、模式、倒數目標絕對時間戳 `targetEndMs`、`ackMap`、`alertedMap`（`schemaVersion: 1`）
- 快取隔離：沿用 `webapp-kit` 範本雙快取（瀏覽器自動查版、獨立安裝版問號手動更新）；倒數進行／暫停中 `canApplyUpdate()` 回傳 `false` 絕不強制重載。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/offline.mjs` 產生完全自包含的 `offline.html`（含內嵌 CSS、JS 與完整 MIT `LICENSE`；排除 `site.js`／`download.js`／`versions.js` 與歷史版本區塊；僅保留白名單內的 `#feedback` 與 `#otherApps` 連結）。
- 圖示由 `tools/icons.mjs` 原創抗鋸齒繪製（180/192/512 PNG），提示音由 Web Audio API 數學合成，零外部素材與 CDN。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25：新建自 `webapp-kit` 最新範本（含 `.webapp-kit` 與 `docs/WEBAPP-RULES.md` 基準），對齊 `TASTE.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md`。
- `tools/publish.mjs` 新增 `if (process.env.WEBAPP_DIRECTORY_QUEUE === '1') return;` 以相容 `publish-app.mjs --publish --queue` 投遞箱模式。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
從 `webapp-kit` 執行靜態與無頭瀏覽器驗收：
```sh
node tools/stability-lint.mjs finish-together
node tools/stability-smoke.mjs finish-together
```
從 `webapp-kit` 發布並排入公開目錄投遞箱：
```sh
node tools/publish-app.mjs finish-together --publish --queue
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/finish-together`（公開，`main` 分支根目錄發布）
- 正式網址：`https://peterkuo.github.io/finish-together/`
- 狀態：發布中／見最新回覆與 GitHub Pages 狀態。

## 共用測試清單與公開目錄狀態
- 依規範走投遞箱 `directory_queue` 同步公開目錄 `webApps`，不搶佔 `webApps` 鎖。

## 已測項目與結果、實機待測項目
- **2026-12-26（v002 · 依 `docs/REVIEW.md` 完成 Top 3 與關鍵 Bug 修繕）**：
  - 待機態隱藏 `#timelineSection` 消除雙清單重複，將 `.background-note` 收進 `#helpDialog`，`#wakeBadge` 改為僅運行態顯示，並微調手機端錶盤尺寸與長時程 `.dial-primary.is-long` 字級。
  - 修復 `0.5` 分鐘按 `−` 反向跳增回 `1` 的 Bug，`.dish-mins` 同步監聽 `input` 即時更新錶盤；多菜同時下鍋橫幅直接列出到期菜名；預設菜單切換接上 Undo Toast（並升級為 Top Layer `popover="manual"` 與 44px 熱區）；結束態 `#resetBtn` 文案改為「編輯菜單」（18 語系補齊 `editMenuBtn` 與 `presetLoaded`）。
  - 強化 `#shareMenuBtn`：分享／複製連結時一併附帶純文字下鍋順序摘要。
  - 已重建 `offline.html`，驗證結果：`node --test tools/verify.mjs` 19/19 PASS、`stability-lint.mjs` 0 error / 0 warn、`stability-smoke.mjs` 5/5 gates PASS。
- `node --test tools/verify.mjs`：19/19 通過（含 18 語系、`offline.html` 自包含、離線白名單、Service Worker 雙快取、GoatCounter 隱私隔離、歷史版隔離、`directory-names.json`、零孤兒控件）。
- `node tools/stability-lint.mjs finish-together --strict`：PASS（0 error(s), 0 warn(s)）。
- `node tools/stability-smoke.mjs finish-together`：PASS（5/5 gates）。
- 無頭 Edge E2E 核心互動檢查（29/29 PASS，0 console.error、0 pageerror）：含 `v001 · Beta by TaiOne`、早餐/家常菜/義大利麵預設切換、新增/刪除/Undo 復原、指定時刻模式、按下「一起完成」倒推排序與編輯區隱藏、下鍋高亮與確認、重整後 `Date.now()` 還原倒數、暫停/二次點擊停止、`#menu=` 分享匯入、`390×844` 手機（zh-TW/en/de/ar RTL）無水平溢位、`1280×800` 桌面無水平溢位、`?` 說明彈窗與 `file://` 開啟 `offline.html`。
- 實機待測：iOS Safari / Android Chrome 的 Wake Lock 實際耗電與保持常亮表現、鎖屏後返回補發音效行為、加入主畫面獨立視窗安裝與 `Ctrl/⌘+S` 下載實測、Beta 轉正前須通過 Persona QA。

## 已知限制與下一步
- 瀏覽器背景分頁與手機鎖屏會限制 Web Audio 發聲與定時器頻率；回到前景時已透過 `Date.now()` 絕對時間戳精準校時與合併補發提醒。
- 下一步：收集實際做菜試用回饋，補齊實機驗收與 5 角色黑盒假人驗貨（Persona QA）後移除 `Beta` 標記。
