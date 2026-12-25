# finish-together 素材與授權

起始架構、共用翻譯欄位、離線打包與發布工具來自本機 `webapp-kit`（MIT 授權）。所有圖示、SVG 刻度盤與 Web Audio 合成提示音均為本專案原創產生，零外部素材、零執行期 CDN、零字型下載。

| 內容與來源 | 權利人與授權 | 修改與散布條件 | 聲明位置及查核日期 |
| --- | --- | --- | --- |
| `index.html`, `style.css`, `app.js`, `locales.js`, `sw.js`, `site.js`, `download.js`, `versions.js` | TaiOne · MIT License | 保留著作權與 MIT 聲明即可自由使用、修改與再散布 | `LICENSE`、`offline.html` · 2026-12-25 |
| `icons/app-180.png`, `icons/app-192.png`, `icons/app-512.png`（由 `tools/icons.mjs` 原創繪製） | TaiOne · MIT License | 隨本專案自由散布，無第三方資產 | `tools/icons.mjs` · 2026-12-25 |
| Web Audio 合成提示音（純振盪器數學合成） | TaiOne · MIT License | 無外部音訊檔 | `app.js` · 2026-12-25 |
| 系統字型棧（`system-ui` 等） | 作業系統內建 | 不散布字型檔 | `style.css` · 2026-12-25 |

- 個人筆名 `TaiOne` 商標已查核過，沿用共用庫既有紀錄，不再重複查核。
- 「Finish Together／同步廚房計時器」為一般描述性廚房計時器名稱，無商標攀附或混淆意圖。

## 歷史版本

首版 `v001 · Beta`，`history/index.json` 為空陣列 `[]`。後續發布將由 `tools/publish.mjs` 呼叫 `tools/history.mjs` 自動封存前一正式版。

## 瀏覽統計（2026-12-25）

正式站以 [GoatCounter 計數端點](https://www.goatcounter.com/help/pixel) 統計線上瀏覽，固定路徑 `/finish-together/` 與固定標題，排除網址參數、片段（含 `#menu=`）、操作與輸入；本機預覽、離線與下載檔不計數。
