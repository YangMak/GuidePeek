// 只在 Windows 執行：另一個視窗在前景時，送出真的按鍵，確認兩條按鍵路徑都有效。
const { app, BrowserWindow, globalShortcut } = require('electron');
const fs = require('fs'), os = require('os'), path = require('path');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pip-')));
const koffi = require('koffi');
const send = koffi.load('user32.dll').func('__stdcall', 'keybd_event', 'void', ['uint8', 'uint8', 'uint32', 'uintptr']);
const wait = ms => new Promise(r => setTimeout(r, ms));
const press = async vk => { send(vk, 0, 0, 0); await wait(80); send(vk, 0, 2, 0); await wait(700); };
let fails = 0;
const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, x); if (!c) fails++; };
setTimeout(() => { console.log('FAIL 逾時'); app.exit(98); }, 60000);
app.whenReady().then(async () => {
  const m = require('../src/main.js');
  await wait(5000);
  const native = require('../src/native');
  console.log('管理員身分', native.isAdmin());
  ok('Windows API 可用', native.available());
  ok('視窗出現且置頂', m.win.isVisible() && m.win.isAlwaysOnTop());
  const game = new BrowserWindow({ width: 600, height: 400 });
  await game.loadURL('data:text/html,game'); game.focus(); await wait(800);
  ok('另一個視窗在前景', game.isFocused());
  ok('快捷鍵都有註冊', m.st.failed.length === 0, m.st.failed.join());
  const op = () => m.store.data.opacity;
  await press(0x62); ok('一般路徑：Num2 只執行一次', op() === 0.9, `${op()} ${m.st.lastKey}`);
  globalShortcut.unregisterAll();
  await press(0x62); ok('備援路徑：Num2', op() === 0.8, `${op()} ${m.st.lastKey}`);
  await press(0x63); ok('滑鼠穿透開', m.st.passThrough); ok('穿透後焦點還在', game.isFocused()); await press(0x63); ok('滑鼠穿透關', !m.st.passThrough);
  // 模擬正在看 16:9 影片：確認 Windows 實際視窗大小，而且調整時不搶焦點
  m.st.home = false; m.st.key = 'test'; m.st.ratio = 16 / 9; m.fitWindow(); await wait(400);
  const tight = () => { const r = m.site.getBounds(); return Math.abs(r.width - r.height * 16 / 9) <= 3; };
  const size = () => JSON.stringify([m.win.getBounds(), m.site.getBounds()]);
  ok('貼合影片比例', tight(), size()); const before = m.win.getBounds();
  await press(0x63); ok('穿透時也貼合', m.st.passThrough && tight(), size()); await press(0x63);
  ok('切換穿透後回到原本大小', Math.abs(m.win.getBounds().width - before.width) <= 1 && Math.abs(m.win.getBounds().height - before.height) <= 1, size());
  ok('貼合後焦點還在', game.isFocused());
  await press(0x60); ok('Num0 隱藏', !m.win.isVisible()); ok('隱藏後焦點還在', game.isFocused()); await press(0x60); ok('Num0 恢復', m.win.isVisible()); ok('恢復後焦點還在', game.isFocused());
  console.log('FAILS', fails); app.exit(fails);
}).catch(e => { console.error(e); app.exit(99); });
