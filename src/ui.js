const $ = id => document.getElementById(id);
const fmt = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
let listSig = '';

function render(s) {
  if (!s) return;
  if (document.activeElement !== $('addr')) $('addr').value = s.url;
  $('msg').textContent = s.message ||
    (s.failed.length ? `有 ${s.failed.length} 個快捷鍵被其他程式占用，請到設定更換。` : '') ||
    (s.hotkeysOn ? '' : '快捷鍵已暫停');
  $('focus').setAttribute('aria-pressed', s.focus);
  $('focus').disabled = s.home;
  $('admin').hidden = s.admin !== false;
  const sig = JSON.stringify(s.history);
  if (sig === listSig) return;
  listSig = sig;
  $('recent').hidden = !s.history.length; $('empty').hidden = !!s.history.length;
  $('list').replaceChildren(...s.history.map(x => {
    const li = document.createElement('li'), go = document.createElement('button'), del = document.createElement('button');
    const t = document.createElement('span'), i = document.createElement('small');
    go.className = 'go'; t.className = 't'; t.textContent = x.title;
    i.textContent = `${x.key.startsWith('yt:') ? 'YouTube' : 'B 站'}　${fmt(x.pos)} / ${fmt(x.dur)}`;
    go.append(t, i); go.onclick = () => pip.do('open', x.url);
    del.className = 'x'; del.textContent = '×'; del.title = '從清單移除'; del.setAttribute('aria-label', '從清單移除');
    del.onclick = () => pip.do('forget', x.key);
    li.append(go, del); return li;
  }));
}
$('form').onsubmit = e => { e.preventDefault(); pip.do('open', $('addr').value); $('addr').blur(); };
$('addr').onfocus = () => { $('addr').select(); pip.do('typing', true); };
$('addr').onblur = () => pip.do('typing', false);
$('back').onclick = () => pip.do('back');
$('home').onclick = () => pip.do('home');
$('focus').onclick = () => pip.do('focus');
$('pass').onclick = () => pip.do('act', 'togglePassThrough');
$('hide').onclick = () => pip.do('act', 'toggleVisible');
$('set').onclick = () => pip.do('settings');
$('goadmin').onclick = () => pip.do('admin');
$('quit').onclick = () => pip.do('quit');
document.querySelectorAll('[data-site]').forEach(b => { b.onclick = () => pip.do('site', b.dataset.site); });
pip.onState(render);
pip.get().then(render);
