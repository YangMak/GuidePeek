# GuidePeek

[繁體中文](README.md) | English

A small always-on-top window for watching YouTube and Bilibili guides while you play. Your game keeps focus, and global hotkeys let you pause, rewind and skip ahead.

**[Download the latest version](https://github.com/YangMak/GuidePeek/releases/latest)** (64-bit Windows 10/11)

> **The app itself is in Traditional Chinese for now.** The tables below translate the hotkeys, buttons and settings. If you would use an English version, please [open an issue](https://github.com/YangMak/GuidePeek/issues).

## Screenshots

**Home**: paste a link, search, or pick up a recent video

![GuidePeek home screen with YouTube and Bilibili buttons and a list of recent videos](docs/home.png)

**Following a Bilibili map guide**: the window sits in the corner of the game while you follow a chest route

![Genshin Impact with a Bilibili chest route guide playing in a small window at the bottom left](docs/in-game-map.jpg)

**Following a YouTube boss guide**: watch the guide next to the fight

![Genshin Impact with a boss guide playing in a small window at the bottom left](docs/in-game-boss.jpg)

<sub>The game footage and videos shown belong to their respective owners and creators. They appear here only to show how the window is used.</sub>

## Features

- Works with YouTube and Bilibili: paste a link or a Bilibili BV number, or search
- Global hotkeys that you can change
- Hides the rest of the web page so you only see the video
- Resizes the window to match the video, with no black bars (can be turned off)
- Adjustable opacity and playback speed, and mouse click-through to the game
- A-B loop to repeat a section
- Remembers your position in each video

## Install

1. Download `GuidePeek-<version>-Windows.zip` from [Releases](https://github.com/YangMak/GuidePeek/releases/latest).
2. **Extract the whole zip**, then run `GuidePeek.exe`.
3. Run your game in borderless or windowed mode, and make sure NumLock is on.

The app is not code-signed, so Windows may show a warning. Check that you downloaded it from this page, then choose "More info" → "Run anyway". To verify the file, run `Get-FileHash <file>` in PowerShell and compare the result with the `.sha256` file.

## Default hotkeys

"Num" means the numeric keypad.

| Key | Action | Name in the app |
|---|---|---|
| Num5 | Play / pause | 播放／暫停 |
| Num4 / Num6 | Back / forward 5 seconds | 後退 / 前進 |
| Num7 / Num9 | Slower / faster by 0.25x (0.25x–3x) | 減速 / 加速 |
| Num8 / Num2 | Raise / lower opacity by 10% (20%–100%) | 調高不透明度 / 調低不透明度 |
| Num0 | Hide and pause / restore | 隱藏並暫停／恢復 |
| Num1 | Set point A → set point B → cancel loop | A 點 → B 點 → 取消循環 |
| Num3 | Toggle mouse click-through | 開關滑鼠穿透 |
| Ctrl+Alt+K | Pause / resume all hotkeys | 暫停／恢復所有快捷鍵 |

While GuidePeek is running, it captures these keys. Press Ctrl+Alt+K first if you need to type on the numeric keypad.

## Finding your way around

**Toolbar, from left to right**

| Button | What it does |
|---|---|
| 返回 | Back |
| 首頁 | Home and recent videos |
| 貼上網址或輸入關鍵字 | Address box: paste a link or type a search |
| 只看影片 | Switch between video only and the full web page |
| 滑鼠穿透 | Mouse click-through |
| 設定 | Settings |
| 隱藏 | Hide and pause |
| 結束 | Quit |

**Home screen**

| Button | What it does |
|---|---|
| 以系統管理員身分重新啟動 | Restart as administrator |

**Settings (設定)**

| Setting | Meaning |
|---|---|
| 每次前進／後退的秒數 | Seconds to skip back or forward |
| 視窗自動貼合影片比例 | Resize the window to match the video |
| 每次都以系統管理員身分開啟 | Always run as administrator |
| 恢復預設按鍵 | Restore the default hotkeys |
| 管理員身分：是 / 否 | Administrator: Yes / No (status) |

To change a hotkey, click its key in Settings and press the new one. Press Esc to cancel.

**Tray icon menu (right-click)**

| Item | Meaning |
|---|---|
| 顯示小視窗 / 隱藏小視窗 | Show / hide the window |
| 滑鼠穿透 | Mouse click-through |
| 啟用快捷鍵 | Enable hotkeys |
| 重設視窗位置 | Reset the window position |
| 以系統管理員身分重新啟動 | Restart as administrator |
| 快捷鍵設定… | Hotkey settings |
| 結束 | Quit |

## Running as administrator

You normally don't need this. Use it only if the hotkeys **never work inside the game but work fine in other programs**, which can happen when the game itself runs as administrator.

- **Try it once**: click "Restart as administrator" on the home screen.
- **Always do it**: open Settings, tick "Always run as administrator", and restart the app.

It worked if Settings shows "Administrator: Yes". Windows will ask for permission every time you start the app. If you choose "No", it opens normally without administrator rights.

The Chinese names of these items are listed under [Finding your way around](#finding-your-way-around).

Administrator rights give a program more access to your PC, so leave this off if you don't need it. In this mode, external links in video descriptions will not open.

## Troubleshooting

- **Hotkeys do nothing in the game**: check NumLock, then press Ctrl+Alt+K in case hotkeys are paused. If that doesn't help, see [Running as administrator](#running-as-administrator).
- **Can't click the window**: press Num3, or untick 滑鼠穿透 in the tray icon menu.
- **Can't find the window**: choose 重設視窗位置 in the tray icon menu.
- **The video page looks wrong**: click 只看影片 on the toolbar to switch back to the full page.
- **Can't sign in to YouTube**: Google may block sign-in from embedded windows. Most videos play without signing in.

## Limits and safety

- GuidePeek does not inject into the game, read its memory or simulate key presses. Even so, there is no guarantee that an anti-cheat system will never flag it, so use it at your own discretion.
- It does not block ads. You can't skip ahead or change speed while an ad is playing.
- Settings and watch history stay on your PC, in `%APPDATA%\GuidePeek`.

## Development

Requires Node.js 22.12 or later.

```sh
npm install
npm start
npm test
npm run pack   # outputs to dist/
```

The architecture and development notes are in [CLAUDE.md](CLAUDE.md) (in Chinese).

## License

Copyright (C) 2026 YangMak

Licensed under [GPL-3.0](LICENSE) (GPL-3.0-only), with no warranty. [Electron](https://www.electronjs.org/) and [Koffi](https://koffi.dev/) are used under the MIT License.

This project is not affiliated with HoYoverse, YouTube or Bilibili.
