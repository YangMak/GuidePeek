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
