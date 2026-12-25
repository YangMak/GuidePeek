# GuidePeek 開發說明

玩遊戲（主要是原神，Windows、無邊框視窗）時，用置頂小視窗看 YouTube／B 站攻略影片，焦點留在遊戲，靠全域快捷鍵控制。
功能與按鍵說明在 `README.md`，這裡只寫開發需要知道的事。

使用者以繁體中文溝通；介面、README、提交訊息和更新說明也用繁體中文。YouTube 的 T 要大寫。

## 架構

Electron + JavaScript，沒有前端框架。Koffi 只用來呼叫 Windows API。

| 檔案 | 用途 |
|---|---|
| `src/main.js` | 視窗、全域快捷鍵、系統匣、IPC、狀態 |
| `src/site-preload.js` | 在影片網站內執行：影片控制、只看影片、A-B 循環、進度。網站改版時最可能要改這裡 |
| `src/address.js` | 網址解析與允許的網站 |
| `src/keys.js` | 按鍵定義、檢查、虛擬鍵碼 |
| `src/fit.js` | 貼合影片比例的計算（純函式） |
| `src/store.js` | 設定檔；`migrate()` 帶入舊名 GuidePiP 的設定，所以保留了舊路徑 |
| `src/native.js` | 管理員身分檢查與切換、讀取按鍵狀態 |
| `src/keywatch.js` | 備援按鍵偵測，跑在獨立程序 |
| `src/ui.*`、`src/settings.*` | 工具列與首頁、設定視窗 |

資料存在 `%APPDATA%\GuidePeek`：`guide-peek.json` 是設定與觀看紀錄，`Partitions` 是網站登入與快取。

## 指令

- `npm install`、`npm start`
- `npm test`：單元測試，任何系統都能跑
- `npm run test:win`：只能在 Windows 跑，會**送出真的按鍵**，執行時不要操作電腦，並先關掉已開啟的 GuidePeek
- `npm run pack`：打包到 `dist/`
- `npm run e2e`：只能在 Linux 跑，使用假的影片網頁。需要 xvfb、openbox、xdotool、ImageMagick，以及測試影片：
  `ffmpeg -f lavfi -i testsrc2=s=640x360:r=15:d=90 -f lavfi -i sine=d=90 -c:v libvpx -b:v 300k -c:a libvorbis -shortest /tmp/v.webm`

## 發布

1. 改 `package.json` 的版本（`npm install` 會同步 lock 檔），並改寫 `docs/release-notes.md`，只寫這一版的變更。
2. 推送 `main`，等 GitHub Actions 的 Windows 測試通過。
3. 推送 `v版本` 標籤，或在 GitHub 網頁建立同名 Release。`release.yml` 會測試、打包，並附上 zip、SHA-256 和更新說明。

- 只改文件時，提交訊息可加 `[skip ci]`。但**標籤指向的提交不能有 `[skip ci]`**，否則不會打包。
- 使用者有時會直接在 GitHub 網頁改 README，動手前先 `git pull`，不要覆蓋。
- 介面或按鍵有變時，README 和 `docs/` 的圖要一起更新。

## 原則

安全與界線：
- 不注入遊戲、不讀遊戲記憶體、不對遊戲模擬按鍵。
- 不擋、不跳過廣告；廣告播放時停用前進、倍速、循環。
- 不偽裝瀏覽器來繞過 Google 登入限制。
- 影片頁面維持 sandbox 與 contextIsolation，主畫面只能前往 `address.js` 允許的網站。
- 管理員模式下不可開啟外部瀏覽器連結，瀏覽器會繼承權限。

不要搶走遊戲焦點：
- 恢復視窗用 `showInactive()`。
- 小視窗沒有焦點時不可呼叫 `win.blur()`，Windows 會把遊戲切走（0.1.2 修過）。

快捷鍵：
- 不可在 `globalShortcut` 回呼裡同步解除註冊，會卡死，要用 `setImmediate`。
- 有兩條路徑：`globalShortcut` 與 keywatch 備援，由 `trigger()` 去除重複。
- 在網址列或網頁打字時會先放開快捷鍵，離開後恢復。焦點用自己的 `st.focused` 判斷，不用 `win.isFocused()`。

## 已決定的事

除非使用者重新提起，不用再建議：
- 授權維持 GPL-3.0-only，暫不改成禁止商用的授權。沒有使用 GIFA 的程式碼。
- 暫不用 Rust（Tauri）重寫：主要好處是檔案變小，播放影片的消耗差不多。要做手把、滿版彈幕這類功能時再考慮。
- 暫不做 Chrome 插件：無法用單鍵，也沒有透明度和滑鼠穿透。
- 暫不購買數位簽章；有需要再申請 SignPath Foundation。

## 驗證狀況

已確認：
- GitHub 的 Windows 主機：兩條按鍵路徑、滑鼠穿透、隱藏與恢復、貼合比例，過程中不搶焦點。
- 使用者的截圖：在原神裡，YouTube 和 B 站影片都能正常填滿小視窗。
- 切換成管理員身分（使用者的電腦，按 UAC「是」）：首頁按鈕和啟動時自動切換，開發模式與打包版都正常；看影片時從系統匣切換，重開後會回到同一部影片。管理員身分下，遊戲中的快捷鍵正常。
- 續播：YouTube 和 B 站重開後都從原進度繼續。B 站會先跳到自己記的進度，落後我們的紀錄超過 3 秒才改用我們的，比較新就保留它的。
- B 站會把新的設定檔轉到 `/zh-Hant/video/…`，代號會去掉語系前綴，進度與續播正常。

還沒確認：
- 0.1.3 的自動貼合：真實影片、用滑鼠拖曳邊緣、多螢幕與非 100% 的顯示縮放。
- B 站番劇（`/bangumi/play/`）與 `/zh-Hans/` 網址：只有單元測試，沒有實際開過。
- 登入 Google 帳號是否會被擋。
- 0.1.0 曾在原神前景時快捷鍵無效，重開後恢復，原因未確認。0.1.2 已改善打字後的恢復判斷，尚未收到再次失靈的回報。再發生時，先看設定裡「最後收到的快捷鍵」。

## 之後可做

都還沒決定要做，先問過使用者：
- 時間點書籤、上一P／下一P、滑鼠側鍵
- 倍速幅度設定、一鍵回到 1 倍
- 加入原神互動地圖等網站
- 定期更新 Electron，取得 Chromium 的安全修正
