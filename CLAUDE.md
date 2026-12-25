# GuidePeek 開發說明

原名 GuidePiP，`migrate()` 會帶入舊設定，所以程式裡保留了舊名稱的路徑。

目標：玩原神（Windows、無邊框視窗）時，用置頂小視窗看 YouTube／B 站攻略，靠全域快捷鍵控制。

- `src/main.js`：視窗、全域快捷鍵、系統匣、IPC、狀態
- `src/site-preload.js`：在影片網站內執行；影片控制、只看影片模式、A-B 循環、進度
- `src/address.js`：網址解析與允許的網站；`src/keys.js`：按鍵定義與檢查；`src/store.js`：設定檔；`src/fit.js`：貼合影片比例的計算
- `src/native.js`：管理員身分檢查與切換、讀取按鍵狀態；`src/keywatch.js`：備援按鍵偵測的獨立程序
- `src/ui.*`：工具列與首頁；`src/settings.*`：設定視窗

`npm run test:win` 在 Windows 上實測快捷鍵（會送出真的按鍵，CI 用）。推送 `v*` 標籤後，`.github/workflows/release.yml` 會測試、打包並建立 Release。

指令：`npm i`、`npm start`、`npm test`、`npm run pack`。
`npm run e2e` 只能在 Linux 跑（xvfb、openbox、xdotool、ImageMagick，以及 `/tmp/v.webm` 測試影片），用的是假網頁。

## 原則
- 不注入遊戲、不讀遊戲記憶體、不模擬按鍵。
- 不擋、不跳過廣告；廣告播放時停用前進、倍速、循環。
- 不偽裝瀏覽器來繞過 Google 登入限制。
- 不可在 globalShortcut 回呼裡同步解除註冊（會卡死），用 setImmediate。
- 按鍵有兩條路徑：globalShortcut 與 keywatch 備援，`trigger()` 負責去除重複。
- 管理員模式下不可開啟外部瀏覽器連結（瀏覽器會繼承權限）。
- 恢復視窗用 showInactive，不能搶走遊戲焦點。

## 尚未驗證
- 0.1.1 的管理員重新啟動與 keywatch 備援（Wine 跑不動 Electron 45 的視窗，只驗證過函式庫能載入）。
- 使用者回報：0.1.0 曾在原神前景時快捷鍵無效，重新開啟後恢復。原因未確認；可能是打字後快捷鍵沒恢復（0.1.1 已改用自己的 focused 旗標），也可能是權限等級不同。
- Windows 實機：遊戲以管理員身分執行時的快捷鍵、透明度、滑鼠穿透、邊緣調整大小。
- 真實 YouTube／B 站頁面的「只看影片」版面（選擇器在 `site-preload.js`）。

## 之後可做
時間點書籤、上一P／下一P、滑鼠側鍵。
