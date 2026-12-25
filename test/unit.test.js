const test = require('node:test'), assert = require('node:assert');
const { isAllowed, resolveInput: r } = require('../src/address');
const { Poller } = require('../src/native');
const { check, clean, toVk, DEFAULTS } = require('../src/keys');
test('網址', () => {
  assert.equal(r('https://youtu.be/dQw4w9WgXcQ?t=30'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30');
  assert.equal(r('youtube.com/shorts/dQw4w9WgXcQ'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(r('https://m.youtube.com/watch?v=dQw4w9WgXcQ'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(r('BV1KZ4y1Z7tJ'), 'https://www.bilibili.com/video/BV1KZ4y1Z7tJ/');
  assert.equal(r('https://b23.tv/abc'), 'https://b23.tv/abc');
  assert.match(r('原神 寶箱'), /youtube\.com\/results\?search_query=/);
  assert.match(r('原神 寶箱', 'bilibili'), /search\.bilibili\.com/);
  assert.equal(r('https://example.com/a'), null);
  assert.equal(r('  '), null);
});
test('網站限制', () => {
  for (const u of ['https://www.youtube.com/', 'https://passport.bilibili.com/login']) assert.ok(isAllowed(u));
  for (const u of ['http://www.youtube.com/', 'https://youtube.com.evil.test/', 'https://notyoutube.com/', 'file:///c:/x', 'javascript:1']) assert.ok(!isAllowed(u));
});
test('影片代號', () => {
  // preload 在 sandbox 裡不能 require 其他檔案，所以直接從原始碼取出函式來測
  const src = require('fs').readFileSync(require('path').join(__dirname, '../src/site-preload.js'), 'utf8');
  const key = url => new Function('location', src.match(/^function videoKey\(\) \{[\s\S]*?^\}/m)[0] + '\nreturn videoKey();')(new URL(url));
  for (const lang of ['', '/zh-Hant', '/zh-Hans', '/en', '/zh-Hant-TW']) {
    const b = 'https://www.bilibili.com' + lang;
    assert.equal(key(b + '/video/BV1N64y1r74Q/?p=14'), 'bili:BV1N64y1r74Q:14');
    assert.equal(key(b + '/video/BV1N64y1r74Q'), 'bili:BV1N64y1r74Q:1');
    assert.equal(key(b + '/bangumi/play/ep123?t=1'), 'bili:ep123');
    assert.equal(key(b + '/'), null);
  }
  assert.equal(key('https://www.bilibili.com/read/video/BV1N64y1r74Q'), null);
  assert.equal(key('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3'), 'yt:dQw4w9WgXcQ');
  assert.equal(key('https://www.youtube.com/'), null);
  assert.equal(key('https://www.youtube.com/zh-Hant/video/BV1N64y1r74Q'), null);
});
test('按鍵', () => {
  for (const k of Object.values(DEFAULTS)) assert.equal(check(k), null);
  for (const k of ['W', 'Shift+W', '1', 'Space', 'Ctrl+Ctrl+A', 'Foo']) assert.ok(check(k), k);
  for (const k of ['F8', 'Ctrl+1', 'Alt+W', 'numadd', '']) assert.equal(check(k), null, k);
  assert.equal(clean({ seekBack: 'num5' }).seekBack, '');
  assert.equal(clean({ seekBack: 'W' }).seekBack, 'num4');
});
test('備援偵測', () => {
  assert.deepEqual(toVk('num5'), { vk: 0x65, mods: [] });
  assert.deepEqual(toVk('Ctrl+Alt+K'), { vk: 0x4B, mods: ['Ctrl', 'Alt'] });
  assert.equal(toVk('F8').vk, 0x77);
  const held = new Set([0x64]), hits = [];
  const p = new Poller(id => hits.push(id), vk => held.has(vk));
  p.set([{ id: 'play', ...toVk('num5') }, { id: 'back', ...toVk('num4') }, { id: 'pause', ...toVk('Ctrl+Alt+K') }]);
  p.tick(); assert.deepEqual(hits, []); // 早就按著的不算
  held.add(0x65); p.tick(); p.tick(); assert.deepEqual(hits, ['play']); // 按住只算一次
  held.delete(0x65); p.tick(); held.add(0x65); p.tick(); assert.equal(hits.length, 2);
  held.add(0x4B); p.tick(); held.delete(0x4B); p.tick(); assert.equal(hits.length, 2); // 少了 Ctrl+Alt
  held.add(0x11).add(0x12).add(0x4B); p.tick(); assert.equal(hits[2], 'pause');
  p.set([]);
});
test('帶入舊設定', () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const { migrate } = require('../src/store');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-')), a = path.join(d, 'old.json'), b = path.join(d, 'new', 'x.json');
  assert.equal(migrate(a, b), false);
  fs.writeFileSync(a, '{"seekSeconds":7}');
  assert.equal(migrate(a, b), true);
  fs.writeFileSync(b, '{"seekSeconds":9}');
  assert.equal(migrate(a, b), false); // 不覆蓋新的設定
  assert.equal(JSON.parse(fs.readFileSync(b)).seekSeconds, 9);
});
test('貼合影片比例', () => {
  const { fitBounds } = require('../src/fit');
  const area = { x: 0, y: 0, width: 1920, height: 1080 }, bar = { w: 8, h: 38 }, none = { w: 0, h: 0 }, min = { w: 340, h: 220 };
  const near = (n, ratio, c) => assert.ok(Math.abs((n.width - c.w) - (n.height - c.h) * ratio) <= ratio + 1, JSON.stringify(n));
  // 貼在左下角：左邊和下面不動，寬度不變
  let n = fitBounds({ b: { x: 0, y: 545, width: 923, height: 535 }, area, ratio: 16 / 9, bar: none, min });
  near(n, 16 / 9, none); assert.equal(n.x, 0); assert.equal(n.width, 923); assert.equal(n.y + n.height, 1080);
  // 貼在右上角
  n = fitBounds({ b: { x: 1380, y: 40, width: 520, height: 330 }, area, ratio: 16 / 9, bar, min });
  near(n, 16 / 9, bar); assert.equal(n.x + n.width, 1900); assert.equal(n.y, 40);
  // 直式、超寬、4:3 都不超出螢幕，也不小於下限
  for (const ratio of [9 / 16, 1, 4 / 3, 21 / 9]) for (const width of [340, 900, 1900]) for (const c of [bar, none]) {
    n = fitBounds({ b: { x: 10, y: 10, width, height: 500 }, area, ratio, bar: c, min });
    near(n, ratio, c); assert.ok(n.width <= 1920 && n.height <= 1080 && n.width >= 339 && n.height >= 219, JSON.stringify(n));
    if (width < 1900) assert.ok(n.x >= 0 && n.y >= 0 && n.x + n.width <= 1920 && n.y + n.height <= 1080, JSON.stringify(n));
  }
  // 反覆切換穿透，大小不會越變越小
  let b = { x: 0, y: 500, width: 600, height: 400 };
  for (let i = 0; i < 40; i++) b = fitBounds({ b, area, ratio: 16 / 9, bar: i % 2 ? none : bar, min, by: 'width' });
  assert.equal(b.width, 600); assert.ok(Math.abs(b.y + b.height - 900) <= 1);
  // 拖上下邊緣時，跟著高度走
  n = fitBounds({ b: { x: 0, y: 0, width: 600, height: 638 }, area, ratio: 1.5, bar, min, by: 'height' });
  assert.equal(n.height, 638); assert.equal(n.width, 908);
});
