# GuidePeek 瞄攻略

玩遊戲時看 YouTube／B 站攻略影片的置頂小視窗。焦點留在遊戲，也能用快捷鍵暫停、前進和後退。

**[下載最新版](https://github.com/YangMak/GuidePeek/releases/latest)**（64 位元 Windows 10／11）

## 畫面

**首頁**：貼網址、搜尋，或從最近看過的影片繼續

![GuidePeek 首頁，有 YouTube 與 B 站按鈕和最近看過的影片](docs/home.png)

**看B站地圖攻略**：小視窗固定在遊戲左下角，對照寶箱路線

![在原神中，左下角的小視窗播放 B 站的地圖寶箱攻略](docs/in-game-map.jpg)

**看Youtube打王攻略**：一邊看影片，一邊操作角色

![在原神中，左下角的小視窗播放首領戰攻略影片](docs/in-game-boss.jpg)

<sub>截圖中的遊戲畫面與影片，權利屬於各自的權利人與影片作者，僅用來展示小視窗的使用情境。</sub>

## 功能

- 支援 YouTube 和 B 站，可貼網址、BV 號，或直接搜尋
- 全域快捷鍵，按鍵可以自訂
- 自動隱藏網頁其他內容，只看影片
- 調整透明度、倍速，滑鼠可穿透到遊戲
- A-B 循環，重複播放某一段
- 記住每部影片的進度

## 安裝

1. 到 [Releases](https://github.com/YangMak/GuidePeek/releases/latest) 下載 `GuidePeek-版本-Windows.zip`。
2. **整個解壓縮**，執行 `GuidePeek.exe`。
3. 遊戲使用無邊框或視窗模式，並確認 NumLock 亮著。

程式沒有數位簽章，Windows 可能會顯示警告。確認檔案是從這裡下載的，再選「其他資訊」→「仍要執行」。想核對檔案，可在 PowerShell 執行 `Get-FileHash 檔名`，和 `.sha256` 檔的內容比對。

## 預設按鍵

| 按鍵 | 功能 |
|---|---|
| Num5 | 播放／暫停 |
| Num4 / Num6 | 後退／前進 5 秒 |
| Num7 / Num9 | 減速／加速 |
| Num8 / Num2 | 調高／調低不透明度 |
| Num0 | 隱藏並暫停／恢復 |
| Num1 | A 點 → B 點 → 取消循環 |
| Num3 | 開關滑鼠穿透 |
| Ctrl+Alt+K | 暫停／恢復所有快捷鍵 |

程式執行時，綁定的鍵會被它收走。要用數字鍵盤打字時，先按 Ctrl+Alt+K。

## 常見問題

- **進遊戲後按鍵沒反應**：先檢查 NumLock，再按 Ctrl+Alt+K 看快捷鍵是否被暫停。還是不行，就在首頁按「以系統管理員身分重新啟動」。
- **滑鼠點不到小視窗**：按 Num3，或在系統匣圖示的選單取消「滑鼠穿透」。
- **找不到小視窗**：在系統匣圖示的選單選「重設視窗位置」。
- **影片版面不正常**：按工具列的方框圖示，切回完整網頁。
- **YouTube 無法登入**：Google 可能會擋下內嵌視窗的登入，不登入也能看一般影片。

## 限制與安全

- 不注入遊戲、不讀遊戲記憶體，也不模擬按鍵。但無法保證任何反作弊系統都不會誤判，請自行評估。
- 不擋廣告；廣告播放時不能快轉或變速。
- 設定與觀看紀錄只存在你的電腦：`%APPDATA%\GuidePeek`。

## 從 GuidePiP 升級

這個工具原本叫 GuidePiP。第一次開啟 GuidePeek 時，會自動帶入舊的按鍵設定和觀看紀錄；網站登入需要重新登入一次。確認正常後，就可以刪除舊的資料夾。

## 開發

需要 Node.js 22.12 以上。

```sh
npm install
npm start
npm test
npm run pack   # 輸出到 dist/
```

架構與開發原則見 [CLAUDE.md](CLAUDE.md)。推送 `v*` 標籤後，GitHub Actions 會測試、打包並發布。

## 相關專案

只看 B 站、需要彈幕投影或小地圖方位標記的話，可以看看 [GIFA](https://github.com/FinalLawer/GIFA)。GuidePeek 是另外寫的，沒有使用它的程式碼。

## 授權

Copyright (C) 2026 YangMak

本程式以 [GPL-3.0](LICENSE) 授權（GPL-3.0-only），不提供任何擔保。使用的 [Electron](https://www.electronjs.org/) 與 [Koffi](https://koffi.dev/) 採 MIT 授權。

本專案與米哈遊、YouTube、哔哩哔哩沒有關聯。
