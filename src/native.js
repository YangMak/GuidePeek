// Windows 專用：被動讀取「已綁定的鍵」是否按下，作為 RegisterHotKey 收不到時的備援。
// 只讀按鍵狀態，不攔截、不模擬輸入，也不碰遊戲程序。
const path = require('path');
const { spawn } = require('child_process');

let api = null;
if (process.platform === 'win32') {
  try {
    const koffi = require('koffi');
    api = {
      key: koffi.load('user32.dll').func('__stdcall', 'GetAsyncKeyState', 'short', ['int']),
      admin: koffi.load('shell32.dll').func('__stdcall', 'IsUserAnAdmin', 'int', []),
    };
  } catch (e) { console.error('備援按鍵偵測無法使用：', e.message); }
}

const isDown = vk => !!api && (api.key(vk) & 0x8000) !== 0;
const isAdmin = () => api ? api.admin() !== 0 : null;

const MODS = [['Ctrl', 0x11], ['Alt', 0x12], ['Shift', 0x10]];
class Poller {
  constructor(onPress, down = isDown) { this.onPress = onPress; this.down = down; this.keys = []; }
  set(list) { // [{ id, vk, mods }]
    this.keys = list.map(k => ({ ...k, was: this.down(k.vk) })); // 已經按著的不算新的一下
    clearInterval(this.timer); this.timer = null;
    if (list.length && (api || this.down !== isDown)) this.timer = setInterval(() => this.tick(), 20);
  }
  tick() {
    for (const k of this.keys) {
      const now = this.down(k.vk);
      if (now && !k.was && MODS.every(([m, vk]) => this.down(vk) === k.mods.includes(m))) this.onPress(k.id);
      k.was = now;
    }
  }
}

// 以管理員身分開一個新的程式；使用者在 UAC 按「否」時回傳 false。
// appPath：開發時 exe 是 electron.exe，要告訴它開哪個專案；打包版不需要。
function startElevated(exe, appPath = '') {
  const args = `${appPath ? `"${appPath}" ` : ''}--elevated-relaunch`; // 路徑可能有空格，要加引號
  return new Promise(resolve => {
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const p = spawn(ps, ['-NoProfile', '-NonInteractive', '-Command',
      "try { Start-Process -FilePath $env:GUIDEPEEK_EXE -ArgumentList $env:GUIDEPEEK_ARGS -Verb RunAs -ErrorAction Stop; exit 0 } catch { exit 1 }"],
    { env: { ...process.env, GUIDEPEEK_EXE: exe, GUIDEPEEK_ARGS: args }, windowsHide: true, stdio: 'ignore' });
    p.on('error', () => resolve(false));
    p.on('exit', code => resolve(code === 0));
  });
}

module.exports = { Poller, isAdmin, startElevated, available: () => !!api };
