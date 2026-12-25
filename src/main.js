const { app, BrowserWindow, WebContentsView, globalShortcut, ipcMain, Tray, Menu, nativeImage, screen, session, shell, utilityProcess } = require('electron');
const path = require('path');
const { isAllowed, resolveInput } = require('./address');
const { ACTIONS, DEFAULTS, check, clean, toVk } = require('./keys');
const native = require('./native');
const { fitBounds } = require('./fit');
const { Store, migrate } = require('./store');

const BAR = 34, EDGE = 4, HISTORY_MAX = 100, MIN = { w: 340, h: 220 };
// 遊戲全螢幕在下層時，避免 Chromium 以為視窗被遮住而停止畫面
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win, site, settingsWin, tray, store;
const st = {
  home: true, focus: true, passThrough: false, hotkeysOn: true, typing: false, uiTyping: false, recording: false,
  hidden: false, resumeOnShow: false, playing: false, key: null, failed: [], message: '', focused: false, relaunching: false, lastKey: '', ratio: null,
};
const cfg = () => store.data;

// ---------- 視窗 ----------
function startBounds() {
  const b = cfg().bounds;
  if (b && [b.x, b.y, b.width, b.height].every(Number.isFinite)) {
    const a = screen.getDisplayMatching(b).workArea;
    const w = Math.min(b.x + b.width, a.x + a.width) - Math.max(b.x, a.x);
    const h = Math.min(b.y + b.height, a.y + a.height) - Math.max(b.y, a.y);
    if (w > 80 && h > 60) return b;
  }
  const a = screen.getPrimaryDisplay().workArea;
  return { width: 520, height: 330, x: a.x + a.width - 540, y: a.y + 40 };
}

function layout() {
  if (!win || win.isDestroyed()) return;
  const [w, h] = win.getContentSize();
  // 穿透時不需要工具列，整個視窗都給影片；一般狀態留邊框才能用滑鼠調整大小
  site.setBounds(st.passThrough ? { x: 0, y: 0, width: w, height: h }
    : { x: EDGE, y: BAR, width: Math.max(1, w - EDGE * 2), height: Math.max(1, h - BAR - EDGE) });
  site.setVisible(!st.home);
}

// 讓視窗貼合影片比例，消除黑邊。只在「只看影片」時調整。
function fitWindow(by) {
  if (!win || win.isDestroyed() || !cfg().autoFit || !st.ratio || !st.key || st.home || !st.focus) return;
  const b = win.getBounds();
  const bar = st.passThrough ? { w: 0, h: 0 } : { w: EDGE * 2, h: BAR + EDGE };
  // 用整個螢幕而不是工作區：玩遊戲時，視窗常會蓋在工作列的位置
  const n = fitBounds({ b, area: screen.getDisplayMatching(b).bounds, ratio: st.ratio, bar, min: MIN, by });
  if (Math.abs(n.width - b.width) > 1 || Math.abs(n.height - b.height) > 1) win.setBounds(n);
  layout();
}

function createWindow() {
  win = new BrowserWindow({
    ...startBounds(), minWidth: MIN.w, minHeight: MIN.h, frame: false, show: false, title: 'GuidePeek',
    backgroundColor: '#15171c', fullscreenable: false, maximizable: false, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'ui-preload.js'), sandbox: true, contextIsolation: true, backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setOpacity(cfg().opacity);
  win.loadFile(path.join(__dirname, 'ui.html'));
  lockLocal(win.webContents);

  const ses = session.fromPartition('persist:player');
  ses.setPermissionRequestHandler((_wc, _perm, done) => done(false));
  ses.setPermissionCheckHandler(() => false);
  ses.on('will-download', e => e.preventDefault());
  site = new WebContentsView({
    webPreferences: { session: ses, preload: path.join(__dirname, 'site-preload.js'), sandbox: true, contextIsolation: true, backgroundThrottling: false },
  });
  site.setBackgroundColor('#000000');
  win.contentView.addChildView(site);

  const wc = site.webContents;
  const outside = url => { 
    if (!/^https?:\/\//.test(url)) return;
    // 不要讓瀏覽器也變成管理員身分
    if (native.isAdmin()) notify('管理員模式下不開啟外部連結'); else shell.openExternal(url);
  };
  wc.setWindowOpenHandler(({ url }) => {
    if (isAllowed(url)) setImmediate(() => open(url)); else outside(url);
    return { action: 'deny' };
  });
  const guard = e => {
    if (e.isMainFrame === false || isAllowed(e.url)) return;
    e.preventDefault();
    notify('小視窗只支援 YouTube 和 B 站');
  };
  wc.on('will-navigate', guard);
  wc.on('will-redirect', guard);
  wc.on('did-fail-load', (_e, code, desc, _url, main) => {
    if (!main || code === -3) return;
    st.home = true; layout(); notify(`網頁載入失敗：${desc || code}`);
  });
  wc.on('did-start-navigation', e => { if (e.isMainFrame && !e.isSameDocument) { st.key = null; st.playing = false; setTyping('typing', false); } });
  wc.on('did-navigate', () => { // 關鍵字搜尋跟著目前所在的網站
    if (!wc.getURL().startsWith('https://')) return;
    cfg().site = /(^|\.)(bilibili\.com|b23\.tv)$/.test(new URL(wc.getURL()).hostname) ? 'bilibili' : 'youtube';
    store.save(); pushState();
  });
  wc.on('did-navigate-in-page', pushState);
  wc.on('render-process-gone', () => { st.home = true; st.key = null; layout(); notify('影片頁面當掉了，請重新開啟'); });

  win.on('resize', layout);
  let edge = '';
  win.on('will-resize', (_e, _b, d) => { edge = d.edge; });
  win.on('resized', () => fitWindow(edge === 'top' || edge === 'bottom' ? 'height' : 'width')); // 使用者拖完邊緣才調整
  for (const ev of ['resized', 'moved', 'resize', 'move']) win.on(ev, () => { cfg().bounds = win.getBounds(); store.save(); });
  win.on('blur', () => { st.focused = false; win.setAlwaysOnTop(true, 'screen-saver'); applyHotkeys(); });
  win.on('focus', () => { st.focused = true; applyHotkeys(); });
  win.on('minimize', () => { win.restore(); if (!st.hidden) act('toggleVisible'); });
  win.on('closed', () => app.quit());
  win.once('ready-to-show', () => { layout(); win.show(); });
}

function lockLocal(wc) {
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', e => e.preventDefault());
}

function open(url) {
  if (!url || !isAllowed(url)) return notify('小視窗只支援 YouTube 和 B 站');
  st.home = false; st.message = '';
  layout(); pushState();
  site.webContents.loadURL(url).catch(() => { /* did-fail-load 會處理 */ });
}

// ---------- 快捷鍵 ----------
function hotkeysWanted() {
  const typing = st.focused && (st.typing || st.uiTyping);
  return !st.recording && !typing;
}
// 同一下按鍵可能從兩條路徑進來，只執行一次
const lastHit = {};
function trigger(id, src) {
  const now = Date.now(), last = lastHit[id];
  if (last && last.src !== src && now - last.t < 250) return;
  lastHit[id] = { src, t: now };
  const label = ACTIONS.find(a => a[0] === id)[1];
  st.lastKey = `${new Date().toLocaleTimeString('zh-TW', { hour12: false })}　${label}（${src === 'hotkey' ? '一般' : '備援'}${st.focused ? '，小視窗在前景' : '，其他程式在前景'}）`;
  act(id);
}
const poller = {
  child: null, list: [], tries: 0,
  start() {
    if (process.platform !== 'win32' || this.child || this.tries >= 3) return;
    this.tries++;
    const c = this.child = utilityProcess.fork(path.join(__dirname, 'keywatch.js'), [], { serviceName: 'GuidePeek keys' });
    c.on('message', id => { if (this.list.some(k => k.id === id)) trigger(id, 'poll'); });
    c.on('exit', () => { this.child = null; if (!quitting) setTimeout(() => { this.start(); this.push(); }, 1000); });
  },
  push() { if (this.child) this.child.postMessage(this.list); },
  set(list) { this.list = list; this.start(); this.push(); },
};
let quitting = false;
app.on('before-quit', () => { quitting = true; });
let applied = '';
function applyHotkeys(force) {
  if (!win || win.isDestroyed()) return;
  const wanted = hotkeysWanted();
  const plan = Object.entries(cfg().keys).filter(([id, k]) => k && wanted && (st.hotkeysOn || id === 'toggleHotkeys'));
  const sig = JSON.stringify(plan);
  if (sig === applied && force !== true) return;
  applied = sig;
  globalShortcut.unregisterAll();
  const failed = [];
  for (const [id, k] of plan) {
    let ok = false;
    try { ok = globalShortcut.register(k, () => setImmediate(trigger, id, 'hotkey')); /* 不能在回呼裡解除註冊 */ } catch { /* 視為失敗 */ }
    if (!ok) failed.push(id);
  }
  poller.set(plan.map(([id, k]) => ({ id, ...toVk(k) })).filter(k => k.vk));
  if (wanted) st.failed = failed;
  pushState();
}
function setTyping(field, value) { if (st[field] !== value) { st[field] = value; applyHotkeys(); } }

function send(cmd, arg) { site.webContents.send('player:cmd', cmd, arg); }
function notify(text) {
  if (st.home) { st.message = text; pushState(); } else send('toast', text);
}
const pct = v => `${Math.round(v * 100)}%`;

function act(id) {
  if (!win || win.isDestroyed()) return;
  // 藏起來時只接受「恢復」，避免看不見的影片突然播出聲音
  if (st.hidden && !['toggleVisible', 'toggleHotkeys'].includes(id)) return;
  switch (id) {
    case 'togglePlay': send('togglePlay'); break;
    case 'seekBack': send('seek', -cfg().seekSeconds); break;
    case 'seekForward': send('seek', cfg().seekSeconds); break;
    case 'slower': send('rate', -0.25); break;
    case 'faster': send('rate', 0.25); break;
    case 'loop': send('loop'); break;
    case 'opacityUp': case 'opacityDown': {
      const v = Math.min(1, Math.max(0.2, Math.round((cfg().opacity + (id === 'opacityUp' ? 0.1 : -0.1)) * 10) / 10));
      cfg().opacity = v; store.save(); win.setOpacity(v); notify(`不透明度 ${pct(v)}`); break;
    }
    case 'toggleVisible':
      st.hidden = !st.hidden;
      if (st.hidden) { st.resumeOnShow = st.playing; send('pause'); win.hide(); }
      else {
        win.showInactive(); // 不搶走遊戲的焦點
        win.setAlwaysOnTop(true, 'screen-saver');
        if (st.resumeOnShow) send('play');
      }
      break;
    case 'togglePassThrough':
      st.passThrough = !st.passThrough;
      win.setIgnoreMouseEvents(st.passThrough);
      if (st.passThrough && st.focused) win.blur(); // 沒有焦點時呼叫，會讓 Windows 切走遊戲
      layout(); fitWindow('width');
      notify(st.passThrough ? '滑鼠穿透：開' : '滑鼠穿透：關'); break;
    case 'toggleHotkeys':
      st.hotkeysOn = !st.hotkeysOn; applyHotkeys();
      notify(st.hotkeysOn ? '快捷鍵：開' : '快捷鍵：暫停'); break;
  }
  pushState();
}

// ---------- 狀態與系統匣 ----------
function snapshot() {
  const url = site ? site.webContents.getURL() : '';
  return {
    home: st.home, focus: st.focus, inVideo: !!st.key, passThrough: st.passThrough, hotkeysOn: st.hotkeysOn, message: st.message,
    url: st.home ? '' : url, history: cfg().history, keys: cfg().keys, seekSeconds: cfg().seekSeconds,
    actions: ACTIONS.map(([id, label]) => ({ id, label })), failed: st.failed,
    admin: native.isAdmin(), alwaysAdmin: !!cfg().alwaysAdmin, autoFit: cfg().autoFit, lastKey: st.lastKey,
  };
}
let pushTimer;
function pushState() {
  if (pushTimer) return;
  pushTimer = setTimeout(() => {
    pushTimer = null;
    if (!win || win.isDestroyed()) return;
    for (const w of [win, settingsWin]) if (w && !w.isDestroyed()) w.webContents.send('ui:state', snapshot());
    buildTray();
  }, 30);
}
let traySig = '';
function buildTray() {
  const sig = [st.hidden, st.passThrough, st.hotkeysOn].join();
  if (!tray || sig === traySig) return;
  traySig = sig;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: st.hidden ? '顯示小視窗' : '隱藏小視窗', click: () => act('toggleVisible') },
    { label: '滑鼠穿透', type: 'checkbox', checked: st.passThrough, click: () => act('togglePassThrough') },
    { label: '啟用快捷鍵', type: 'checkbox', checked: st.hotkeysOn, click: () => act('toggleHotkeys') },
    { label: '重設視窗位置', click: resetWindow },
    { type: 'separator' },
    ...(native.isAdmin() === false ? [{ label: '以系統管理員身分重新啟動', click: relaunchAdmin }] : []),
    { label: '快捷鍵設定…', click: openSettings },
    { label: '結束', click: () => app.quit() },
  ]));
}
function resetWindow() {
  cfg().bounds = null; cfg().opacity = 1;
  win.setOpacity(1); win.setBounds(startBounds()); fitWindow();
  if (st.passThrough) act('togglePassThrough');
  if (st.hidden) act('toggleVisible');
}
const devPath = () => app.isPackaged ? '' : app.getAppPath();
async function relaunchAdmin() {
  if (native.isAdmin() !== false || st.relaunching) return;
  st.relaunching = true;
  const url = site.webContents.getURL();
  if (await native.startElevated(process.execPath, devPath())) {
    if (!st.home && isAllowed(url)) cfg().reopen = url; // 新的程式會等這個程式結束才讀設定
    app.quit();
  } else { st.relaunching = false; notify('沒有切換成管理員身分'); }
}
function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) return settingsWin.focus();
  settingsWin = new BrowserWindow({
    width: 480, height: 640, title: 'GuidePeek 設定', autoHideMenuBar: true, backgroundColor: '#15171c', icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'ui-preload.js'), sandbox: true, contextIsolation: true },
  });
  settingsWin.setAlwaysOnTop(true, 'screen-saver');
  settingsWin.setMenu(null);
  lockLocal(settingsWin.webContents);
  settingsWin.loadFile(path.join(__dirname, 'settings.html'));
  // 錄製按鍵時要先放開全域快捷鍵，否則設定畫面收不到
  const rec = on => { st.recording = on; applyHotkeys(); };
  settingsWin.on('focus', () => rec(true));
  settingsWin.on('blur', () => rec(false));
  settingsWin.on('closed', () => { settingsWin = null; rec(false); });
}

// ---------- IPC ----------
const fromUi = e => [win, settingsWin].some(w => w && !w.isDestroyed() && e.sender === w.webContents);
const fromSite = e => site && e.sender === site.webContents && e.senderFrame === site.webContents.mainFrame;

ipcMain.handle('ui:get', e => fromUi(e) ? snapshot() : null);
ipcMain.on('ui:do', (e, cmd, arg) => {
  if (!fromUi(e)) return;
  switch (cmd) {
    case 'open': {
      const url = resolveInput(arg, cfg().site);
      if (url) open(url); else notify('小視窗只支援 YouTube 和 B 站');
      break;
    }
    case 'site': {
      const bili = arg === 'bilibili';
      cfg().site = bili ? 'bilibili' : 'youtube'; store.save();
      open(bili ? 'https://www.bilibili.com/' : 'https://www.youtube.com/'); break;
    }
    case 'home': send('pause'); st.home = true; st.message = ''; layout(); pushState(); break;
    case 'back': {
      const h = site.webContents.navigationHistory;
      if (st.home) { if (site.webContents.getURL()) { st.home = false; layout(); fitWindow(); pushState(); } } else if (h.canGoBack()) h.goBack();
      break;
    }
    case 'focus': st.focus = !st.focus; send('focus', st.focus); fitWindow(); pushState(); break;
    case 'forget': cfg().history = cfg().history.filter(x => x.key !== arg); store.save(); pushState(); break;
    case 'settings': openSettings(); break;
    case 'act': if (arg in DEFAULTS) act(arg); break;
    case 'typing': setTyping('uiTyping', !!arg); break;
    case 'seekSeconds': {
      const n = Math.round(Number(arg));
      if (n >= 1 && n <= 60) { cfg().seekSeconds = n; store.save(); pushState(); }
      break;
    }
    case 'admin': relaunchAdmin(); break;
    case 'alwaysAdmin': cfg().alwaysAdmin = !!arg; store.save(); pushState(); break;
    case 'autoFit': cfg().autoFit = !!arg; store.save(); fitWindow(); pushState(); break;
    case 'quit': app.quit(); break;
  }
});
ipcMain.handle('ui:keys', (e, keys) => {
  if (!fromUi(e)) return null;
  if (keys === null) keys = DEFAULTS;
  const used = {};
  for (const [id, label] of ACTIONS) {
    const err = check(keys[id]);
    if (err) return `「${label}」：${err}`;
    if (keys[id] && used[keys[id]]) return `「${label}」和「${used[keys[id]]}」用了同一個鍵`;
    if (keys[id]) used[keys[id]] = label;
  }
  cfg().keys = Object.fromEntries(ACTIONS.map(([id]) => [id, keys[id]]));
  store.save(); applyHotkeys(); pushState();
  return '';
});

ipcMain.handle('player:open', (e, key) => {
  if (!fromSite(e)) return null;
  st.key = typeof key === 'string' ? key.slice(0, 80) : null;
  st.ratio = null; // 等新影片回報自己的比例
  pushState();
  const old = cfg().history.find(x => x.key === st.key);
  return { pos: old ? old.pos : 0, focus: st.focus };
});
ipcMain.on('player:state', (e, s) => {
  if (!fromSite(e) || !s) return;
  st.playing = !!s.playing;
  if (typeof s.key !== 'string' || s.key !== st.key || !(s.dur > 0) || !(s.pos >= 0) || !isAllowed(s.url)) return;
  const ratio = s.vw / s.vh;
  if (ratio > 0.3 && ratio < 4 && !(st.ratio && Math.abs(ratio / st.ratio - 1) < 0.01)) { st.ratio = ratio; fitWindow(); }
  const list = cfg().history;
  const i = list.findIndex(x => x.key === s.key);
  const item = { key: s.key, url: s.url, title: String(s.title || s.key).slice(0, 200), pos: Math.floor(s.pos), dur: Math.floor(s.dur) };
  if (i >= 0) list.splice(i, 1);
  list.unshift(item);
  list.length = Math.min(list.length, HISTORY_MAX);
  store.save();
});
ipcMain.on('player:typing', (e, on) => { if (fromSite(e)) setTyping('typing', !!on); });

// ---------- 啟動 ----------
const RELAUNCH = process.argv.includes('--elevated-relaunch');
async function getLock() {
  for (let i = 0; i < (RELAUNCH ? 40 : 1); i++) { // 切換身分時，等舊的程式關閉
    if (i) await new Promise(r => setTimeout(r, 250));
    if (app.requestSingleInstanceLock()) return true;
  }
  return false;
}
{
  app.on('second-instance', () => { if (!win || st.relaunching) return; if (st.hidden) act('toggleVisible'); if (st.passThrough) act('togglePassThrough'); win.focus(); });
  app.whenReady().then(async () => {
    if (!await getLock()) return app.quit();
    Menu.setApplicationMenu(null);
    const file = path.join(app.getPath('userData'), 'guide-peek.json');
    migrate(path.join(app.getPath('appData'), 'GuidePiP', 'guide-pip.json'), file);
    store = new Store(file,
      { keys: DEFAULTS, seekSeconds: 5, autoFit: true, opacity: 1, bounds: null, site: 'youtube', history: [] });
    const c = store.data;
    c.keys = clean(c.keys);
    c.opacity = c.opacity >= 0.2 && c.opacity <= 1 ? c.opacity : 1;
    c.seekSeconds = c.seekSeconds >= 1 && c.seekSeconds <= 60 ? c.seekSeconds : 5;
    c.autoFit = c.autoFit !== false;
    c.history = Array.isArray(c.history) ? c.history.filter(x => x && typeof x.key === 'string' && isAllowed(x.url)) : [];
    if (c.alwaysAdmin && !RELAUNCH && native.isAdmin() === false && await native.startElevated(process.execPath, devPath())) return app.quit();
    createWindow();
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 }));
    tray.setToolTip('GuidePeek 瞄攻略');
    tray.on('click', () => act('toggleVisible'));
    buildTray(); applyHotkeys(true);
    if (c.reopen) { const url = c.reopen; delete c.reopen; store.save(); open(url); }
  });
  app.on('will-quit', () => { globalShortcut.unregisterAll(); if (store) store.flush(); });
}

module.exports = { act, st, fitWindow, get win() { return win; }, get site() { return site; }, get store() { return store; }, open, openSettings, get settingsWin() { return settingsWin; } };
