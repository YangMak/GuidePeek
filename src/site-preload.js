// 在 YouTube / B 站頁面裡執行（隔離環境）：控制影片、只看影片模式、A-B 循環、進度。
const { ipcRenderer, webFrame } = require('electron');

const PLAYER = '#movie_player, #bilibili-player';
const KEEP = 'ytd-popup-container, ytd-consent-bump-v2-lightbox, .bili-mini-mask, #guide-peek-toast'; // 同意、登入等對話框要看得到
let key = null, ready = false, changedAt = 0, saved = 0, focusOn = true, rate = 1, loop = { a: null, b: null }, lastReport = 0;

function videoKey() {
  const q = new URLSearchParams(location.search);
  if (/(^|\.)youtube\.com$/.test(location.hostname)) return location.pathname === '/watch' && q.get('v') ? 'yt:' + q.get('v') : null;
  if (/(^|\.)bilibili\.com$/.test(location.hostname)) {
    // B 站會依語系轉到 /zh-Hant/video/… 這類網址；去掉語系，代號才會一致
    const p = location.pathname.replace(/^\/[a-z]{2,3}(-[a-z0-9]{2,8})*(?=\/(video|bangumi)\/)/i, '');
    const v = p.match(/^\/video\/([\w]+)/);
    if (v) return `bili:${v[1]}:${q.get('p') || 1}`;
    const e = p.match(/^\/bangumi\/play\/(\w+)/);
    if (e) return 'bili:' + e[1];
  }
  return null;
}
function video() {
  const box = document.querySelector(PLAYER);
  const all = [...(box || document).querySelectorAll('video, bwp-video')];
  return all.sort((x, y) => y.clientWidth * y.clientHeight - x.clientWidth * x.clientHeight)[0] || null;
}
const inAd = () => !!document.querySelector('#movie_player.ad-showing, #movie_player.ad-interrupting');
const fmt = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };

// ---------- 提示 ----------
let toastEl, toastTimer;
function toast(text) {
  if (!document.documentElement) return;
  if (!toastEl || !toastEl.isConnected) {
    toastEl = document.createElement('div');
    toastEl.id = 'guide-peek-toast';
    toastEl.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483647;padding:6px 14px;border-radius:8px;background:rgba(12,14,18,.86);color:#fff;font:600 15px/1.4 "Microsoft JhengHei UI",sans-serif;pointer-events:none;white-space:nowrap;transition:opacity .2s';
    document.documentElement.append(toastEl);
  }
  toastEl.textContent = text; toastEl.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 1400);
}

// ---------- 只看影片 ----------
webFrame.insertCSS(`
html[data-gp-focus], html[data-gp-focus] body { overflow: hidden !important; background: #000 !important; }
html[data-gp-focus] [data-gp-up] { transform: none !important; filter: none !important; contain: none !important; perspective: none !important; will-change: auto !important; container-type: normal !important; backdrop-filter: none !important; overflow: visible !important; }
html[data-gp-focus] [data-gp-side], html[data-gp-focus] [data-gp-side] * { visibility: hidden !important; }
html[data-gp-focus] [data-gp-player] { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; max-width: none !important; max-height: none !important; min-width: 0 !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; border-radius: 0 !important; background: #000 !important; }
html[data-gp-focus] #movie_player .html5-video-container { width: 100% !important; height: 100% !important; }
html[data-gp-focus] #movie_player video { width: 100% !important; height: 100% !important; left: 0 !important; top: 0 !important; object-fit: contain !important; }
html[data-gp-focus] #bilibili-player .bpx-player-container, html[data-gp-focus] #bilibili-player .bpx-player-primary-area, html[data-gp-focus] #bilibili-player .bpx-player-video-area { width: 100% !important; height: 100% !important; min-width: 0 !important; min-height: 0 !important; }
html[data-gp-focus] #bilibili-player .bpx-player-sending-area { display: none !important; }
`);
let marked = null;
function applyFocus() {
  const root = document.documentElement;
  if (!root) return;
  const player = focusOn && key ? document.querySelector(PLAYER) : null;
  if (!player) {
    if (root.hasAttribute('data-gp-focus')) { root.removeAttribute('data-gp-focus'); marked = null; window.dispatchEvent(new Event('resize')); }
    return;
  }
  for (const a of ['up', 'side', 'player']) document.querySelectorAll(`[data-gp-${a}]`).forEach(el => {
    if (a === 'player' ? el !== player : a === 'up' ? !el.contains(player) : el.contains(player)) el.removeAttribute('data-gp-' + a);
  });
  player.setAttribute('data-gp-player', '');
  for (let el = player; el && el !== root; el = el.parentElement) {
    if (el !== player) el.setAttribute('data-gp-up', '');
    if (!el.parentElement) break;
    for (const s of el.parentElement.children) if (s !== el && s.tagName !== 'HEAD' && !s.matches(KEEP) && !s.querySelector(KEEP)) s.setAttribute('data-gp-side', '');
  }
  if (!root.hasAttribute('data-gp-focus') || marked !== player) {
    root.setAttribute('data-gp-focus', ''); marked = player; window.scrollTo(0, 0);
    // 播放器要重新計算控制列寬度
    setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
  }
}

// ---------- 影片切換、進度 ----------
async function onKey(next) {
  key = next; ready = false; changedAt = Date.now(); saved = 0; loop = { a: null, b: null };
  const mine = next;
  const r = await ipcRenderer.invoke('player:open', next);
  if (!r || key !== mine) return;
  focusOn = r.focus; applyFocus();
  const hasTime = /[?&](t|start)=/.test(location.search);
  saved = hasTime ? 0 : r.pos;
}
let metaAt = 0, firstKey = true;
document.addEventListener('loadedmetadata', e => { if (e.target instanceof HTMLMediaElement) metaAt = Date.now(); }, true);

function settle(v) { // 新影片真的載入後，才套用上次進度與倍速
  if (ready || !key || !v || inAd() || v.readyState < 1 || !(v.duration > 0)) return;
  if (metaAt < changedAt - 300 && !firstKey && Date.now() - changedAt < 5000) return;
  if (Date.now() - changedAt < 300) return;
  ready = true; firstKey = false;
  if (rate !== 1) v.playbackRate = rate;
  // 網站可能已先跳到自己記的進度：落後我們的紀錄才跳，比較新就保留網站的
  if (saved > 10 && saved < v.duration - 15 && v.currentTime < saved - 3) { v.currentTime = saved; toast(`從 ${fmt(saved)} 繼續`); }
}
function report(v, force) {
  if (!force && Date.now() - lastReport < 1000) return;
  lastReport = Date.now();
  const ok = ready && v && !inAd();
  ipcRenderer.send('player:state', {
    playing: !!v && !v.paused && !v.ended, key: ok ? key : null, pos: ok ? v.currentTime : 0, dur: ok ? v.duration : 0,
    vw: ok ? v.videoWidth || 0 : 0, vh: ok ? v.videoHeight || 0 : 0,
    url: location.href, title: document.title.replace(/^\(\d+\)\s*/, '').replace(/\s*(- YouTube|_哔哩哔哩_bilibili|-哔哩哔哩.*)$/, ''),
  });
}
setInterval(() => {
  const now = videoKey();
  if (now !== key) onKey(now);
  const v = key ? video() : null;
  settle(v);
  if (v && ready && loop.b !== null && !inAd() && (v.currentTime >= loop.b || v.ended)) {
    const ended = v.ended;
    v.currentTime = loop.a;
    if (ended) v.play().catch(() => {});
  }
  if (Date.now() - lastReport > 1000) applyFocus();
  report(v);
}, 100);

// ---------- 指令 ----------
ipcRenderer.on('player:cmd', (_e, cmd, arg) => {
  if (cmd === 'toast') return toast(arg);
  if (cmd === 'focus') { focusOn = arg; return applyFocus(); }
  const v = key ? video() : null;
  if (!v) { if (cmd !== 'pause' && cmd !== 'play') toast('目前沒有影片'); return; }
  switch (cmd) {
    case 'togglePlay': if (v.paused) { v.play().catch(() => {}); toast('▶ 播放'); } else { v.pause(); toast('⏸ 暫停'); } break;
    case 'play': v.play().catch(() => {}); break;
    case 'pause': v.pause(); break;
    default:
      if (inAd() || !ready) { toast(inAd() ? '廣告播放中' : '影片載入中'); return; }
      if (cmd === 'seek') {
        const t = Math.min(Math.max(0, v.currentTime + arg), Math.max(0, v.duration - 0.2));
        v.currentTime = t; toast(`${arg > 0 ? '⏩' : '⏪'} ${fmt(t)} / ${fmt(v.duration)}`);
      } else if (cmd === 'rate') {
        rate = Math.min(3, Math.max(0.25, Math.round((v.playbackRate + arg) * 4) / 4));
        v.playbackRate = rate; toast(`速度 ${rate}×`);
      } else if (cmd === 'loop') {
        if (loop.a === null) { loop.a = v.currentTime; toast(`A 點 ${fmt(loop.a)}`); }
        else if (loop.b === null) {
          if (v.currentTime - loop.a < 0.5) { toast('B 點要在 A 點後面'); break; }
          loop.b = v.currentTime; v.currentTime = loop.a; toast(`循環 ${fmt(loop.a)} – ${fmt(loop.b)}`);
        } else { loop = { a: null, b: null }; toast('已取消循環'); }
      }
  }
  report(v, true);
});

// 在頁面打字時先放開數字鍵
const editable = el => !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|image|file|color)$/i.test(el.type)));
const deep = () => { let el = document.activeElement; while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement; return el; };
for (const ev of ['focusin', 'focusout']) document.addEventListener(ev, () => setTimeout(() => ipcRenderer.send('player:typing', editable(deep())), 0), true);
