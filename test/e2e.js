// 端對端測試：用假的 YouTube / B 站頁面，加上 xdotool 的真實按鍵。執行：xvfb-run … electron test/e2e.js
const { app, session, protocol, BrowserWindow } = require('electron');
const fs = require('fs'), os = require('os'), path = require('path'), { execSync } = require('child_process');
const dir = process.env.PIP_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'pip-'));
const shots = process.env.PIP_SHOTS || dir;
app.setPath('userData', dir);
const vid = fs.readFileSync('/tmp/v.webm');
const nav = `<button id=next onclick="history.pushState({},'','/watch?v=BBBBBBBBBBB');document.title='第二部 - YouTube';document.querySelector('video').src='/v.webm?2'">next</button>`;
const yt = `<!doctype html><meta charset=utf-8><title>(3) 測試攻略 - YouTube</title><body style="margin:0;background:#fff"><div id=masthead style="position:fixed;z-index:9;height:56px;width:100%;background:red">bar</div>
<div style="transform:translateY(60px);contain:layout paint;overflow:hidden"><div><div id=movie_player style="position:relative;width:300px;height:170px"><div class=html5-video-container style="position:relative"><video src="/v.webm" autoplay style="position:absolute;width:300px;height:170px;left:5px;top:3px"></video></div></div><div id=side>側欄</div></div></div>
<input id=q><p style="height:2000px">說明</p>${nav}<ytd-popup-container>popup</ytd-popup-container></body>`;
const bili = `<!doctype html><meta charset=utf-8><title>測試_哔哩哔哩_bilibili</title><body><div id=app><div id=bilibili-player style="width:300px;height:200px"><div class=bpx-player-container><div class=bpx-player-primary-area><div class=bpx-player-video-area><video src="/v.webm" autoplay style="width:100%;height:100%"></video></div><div class=bpx-player-sending-area>send</div></div></div></div><p>留言</p></div></body>`;
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, x); if (!c) fails++; };
const key = async (k, ms = 450) => { await new Promise(r => require('child_process').exec('xdotool key ' + k, { timeout: 5000 }, r)); await wait(ms); };
app.whenReady().then(async () => {
  session.fromPartition('persist:player').protocol.handle('https', req => {
    const u = new URL(req.url);
    if (u.pathname === '/v.webm') {
      const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || 'bytes=0-'), a = +m[1], b = m[2] ? +m[2] : vid.length - 1;
      return new Response(vid.subarray(a, b + 1), { status: 206, headers: { 'content-type': 'video/webm', 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${vid.length}` } });
    }
    return new Response(u.hostname.endsWith('bilibili.com') ? bili : yt, { headers: { 'content-type': 'text/html' } });
  });
  const m = require('../src/main.js');
  await wait(2500);
  const js = c => m.site.webContents.executeJavaScript(c, true);
  const v = () => js(`(()=>{const v=document.querySelector('video'),r=v.getBoundingClientRect();return {t:v.currentTime,p:v.paused,rate:v.playbackRate,x:r.x,y:r.y,w:r.width,h:r.height,iw:innerWidth,ih:innerHeight}})()`);
  const shot = n => { try { execSync(`import -window root ${shots}/${n}.png`); } catch { /* 沒有截圖工具 */ } };
  const game = new BrowserWindow({ x: 0, y: 0, width: 1280, height: 720, backgroundColor: '#24506b' });
  await game.loadURL('data:text/html,<body style="background:%2324506b"><input id=i autofocus>');
  const focusGame = async () => { game.focus(); await wait(300); };
  shot('home');
  if (process.env.PIP_DIR && m.store.data.history.length) {
    const h = m.store.data.history[0];
    m.open(h.url); await wait(2500);
    const s = await v(); ok('重開程式後接續進度', s.t >= h.pos - 1, `${h.pos} -> ${s.t.toFixed(1)}`);
    ok('保留自訂按鍵', m.store.data.keys.seekBack === 'F8'); return app.exit(fails);
  }
  m.open('https://www.youtube.com/watch?v=AAAAAAAAAAA'); await wait(2500); await focusGame();
  ok('遊戲在前景', game.isFocused());
  let s = await v();
  ok('自動播放', !s.p && s.t > 0.5);
  ok('只看影片：填滿', s.x === 0 && s.y === 0 && s.w === s.iw && s.h === s.ih, JSON.stringify(s));
  const tight = (q, r) => Math.abs(q.iw - q.ih * r) <= r + 1;
  ok('自動貼合 16:9', tight(s, 16 / 9), `${s.iw}x${s.ih}`);
  ok('旁邊內容隱藏', await js(`getComputedStyle(side).visibility==='hidden'&&getComputedStyle(masthead).visibility==='hidden'&&getComputedStyle(document.querySelector('ytd-popup-container')).visibility==='visible'`));
  ok('快捷鍵全部註冊', m.st.failed.length === 0, m.st.failed.join());
  await key('KP_5'); ok('Num5 暫停', (await v()).p); shot('video');
  let t = (await v()).t; await key('KP_6'); ok('Num6 +5', Math.abs((await v()).t - t - 5) < .3);
  await key('KP_4'); ok('Num4 -5', Math.abs((await v()).t - t) < .3);
  await key('KP_9'); ok('Num9 加速', (await v()).rate === 1.25); await key('KP_7'); ok('Num7 減速', (await v()).rate === 1);
  await key('KP_2'); await key('KP_2'); ok('Num2 透明度', Math.abs(m.win.getOpacity() - .8) < .01 || m.store.data.opacity === .8, m.store.data.opacity); await key('KP_8'); ok('Num8', m.store.data.opacity === .9);
  ok('遊戲仍在前景', game.isFocused());
  await key('KP_5'); await key('KP_1'); const a = (await v()).t; await wait(1200); await key('KP_1'); await wait(3500); s = await v();
  ok('A-B 循環', s.t < a + 2.2 && s.t >= a - .6, `${a.toFixed(1)} ${s.t.toFixed(1)}`); await key('KP_1'); await wait(2500); ok('取消循環', (await v()).t > a + 1.8);
  await key('KP_3'); ok('Num3 穿透', m.st.passThrough); s = await v(); ok('穿透時填滿視窗', s.iw === m.win.getContentSize()[0], s.iw); ok('穿透時也貼合', tight(s, 16 / 9), `${s.iw}x${s.ih}`); shot('pass'); await key('KP_3'); ok('穿透關', !m.st.passThrough);
  await key('KP_0'); ok('Num0 隱藏並暫停', !m.win.isVisible() && (await v()).p); await key('KP_5'); ok('隱藏時不會播出聲音', (await v()).p);
  await key('KP_0', 800); ok('恢復並續播', m.win.isVisible() && !(await v()).p); ok('恢復不搶焦點', game.isFocused());
  await key('ctrl+alt+k'); await key('KP_5'); ok('暫停快捷鍵後按鍵還給其他程式', !(await v()).p && await game.webContents.executeJavaScript('i.value') === '5', await game.webContents.executeJavaScript('i.value')); await key('ctrl+alt+k');
  await key('KP_5'); ok('恢復快捷鍵', (await v()).p); await key('KP_5');
  // 廣告
  await js(`movie_player.classList.add('ad-showing')`); await wait(150); t = (await v()).t; await key('KP_6'); ok('廣告時不快轉', (await v()).t - t < 2); await js(`movie_player.classList.remove('ad-showing')`);
  // 手動改大小、直式影片、關閉功能
  m.win.setSize(700, 600); await wait(300); m.fitWindow('width'); await wait(300); s = await v(); ok('改大小後重新貼合', tight(s, 16 / 9) && m.win.getSize()[0] === 700, `${s.iw}x${s.ih}`);
  m.st.ratio = 9 / 16; m.fitWindow(); await wait(300); s = await v(); ok('直式影片', tight(s, 9 / 16), `${s.iw}x${s.ih}`);
  await wait(1300); s = await v(); ok('換回橫式', tight(s, 16 / 9), `${s.iw}x${s.ih}`);
  m.store.data.autoFit = false; m.win.setSize(600, 600); await wait(200); m.fitWindow(); await wait(200); ok('關閉後不調整', m.win.getSize()[1] === 600); m.store.data.autoFit = true; m.fitWindow('width');
  // 站內換片
  await js('next.click()'); await wait(1800); s = await v(); ok('換片從頭開始', s.t < 3, s.t);
  ok('兩部各自記錄', m.store.data.history.map(x => x.key).join() === 'yt:BBBBBBBBBBB,yt:AAAAAAAAAAA', JSON.stringify(m.store.data.history.map(x => [x.title, x.pos])));
  ok('標題乾淨', m.store.data.history[1].title === '測試攻略');
  // 打字
  await m.win.focus(); m.site.webContents.focus(); await js(`movie_player.removeAttribute('data-gp-player');q.style.visibility='visible';q.focus()`); await wait(300);
  await m.site.webContents.send('player:cmd', 'focus', false); await wait(200); await js('q.blur();q.focus()'); await wait(400);
  await key('KP_5'); ok('在網頁搜尋框可打數字', await js('q.value') === '5', await js('q.value')); await focusGame(); ok('離開後快捷鍵恢復', m.st.failed.length === 0); await key('KP_5'); ok('遊戲中 Num5 有效', (await v()).p);
  m.site.webContents.send('player:cmd', 'focus', true);
  // 限制網站
  await js(`location.href='https://example.com/'`).catch(() => {}); await wait(500); ok('擋下其他網站', m.site.webContents.getURL().includes('youtube.com'));
  ok('頁面拿不到 Node', await js(`typeof require==='undefined'&&typeof process==='undefined'&&typeof pip==='undefined'`));
  // B 站
  m.open('https://www.bilibili.com/video/BV1KZ4y1Z7tJ/?p=2'); await wait(2200); s = await v();
  ok('B 站填滿', s.w === s.iw && s.h === s.ih, JSON.stringify(s)); ok('B 站分P記錄', m.store.data.history[0].key === 'bili:BV1KZ4y1Z7tJ:2' && m.store.data.history[0].title === '測試', m.store.data.history[0].title);
  await focusGame(); await key('KP_6'); await key('KP_6'); await key('KP_6'); await wait(1200);
  // 設定
  m.openSettings(); await wait(1200); m.settingsWin.focus(); await wait(400);
  await m.settingsWin.webContents.executeJavaScript(`document.querySelectorAll('.key')[1].click()`); await key('KP_5'); 
  ok('重複的鍵會拒絕', /同一個鍵/.test(await m.settingsWin.webContents.executeJavaScript(`msg.textContent`)));
  await m.settingsWin.webContents.executeJavaScript(`document.querySelectorAll('.key')[1].click()`); await key('w'); ok('單獨 W 會拒絕', /Ctrl/.test(await m.settingsWin.webContents.executeJavaScript(`msg.textContent`)));
  await m.settingsWin.webContents.executeJavaScript(`document.querySelectorAll('.key')[1].click()`); await key('F8'); ok('改成 F8', m.store.data.keys.seekBack === 'F8'); shot('settings');
  m.settingsWin.close(); await focusGame(); t = (await v()).t; await key('F8'); ok('新按鍵有效', (await v()).t < t);
  await wait(1200);
  console.log('FAILS', fails, dir); m.store.flush(); app.exit(fails);
}).catch(e => { console.error(e); app.exit(99); });
