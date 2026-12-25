const $ = id => document.getElementById(id);
let state, rec = null;
const NUM = { Decimal: 'dec', Add: 'add', Subtract: 'sub', Multiply: 'mult', Divide: 'div' };
const CODE = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`' };
const SAME = ['Home', 'End', 'PageUp', 'PageDown', 'Insert', 'Delete', 'Space', 'Tab', 'MediaPlayPause', 'MediaStop'];
function accel(e) {
  const c = e.code; let k;
  if (/^Key[A-Z]$/.test(c)) k = c[3];
  else if (/^Digit\d$/.test(c)) k = c[5];
  else if (/^Numpad\d$/.test(c)) k = 'num' + c[6];
  else if (/^Numpad/.test(c) && NUM[c.slice(6)]) k = 'num' + NUM[c.slice(6)];
  else if (/^F\d+$/.test(c)) k = c;
  else k = CODE[c] || (SAME.includes(c) ? c : null);
  if (!k) return null;
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+');
}
const SIGN = { numdec: 'Num .', numadd: 'Num +', numsub: 'Num -', nummult: 'Num *', numdiv: 'Num /' };
const show = a => a ? a.split('+').map(p => SIGN[p] || p.replace(/^num(\d)$/, 'Num $1')).join(' + ') : '未設定';

function render(s) {
  if (!s) return;
  state = s;
  $('fit').checked = s.autoFit;
  $('always').checked = s.alwaysAdmin; $('adminrow').hidden = s.admin === null;
  $('last').textContent = `最後收到的快捷鍵：${s.lastKey || '還沒有'}　｜　管理員身分：${s.admin === null ? '不適用' : s.admin ? '是' : '否'}`;
  if (document.activeElement !== $('seek')) $('seek').value = s.seekSeconds;
  $('keys').replaceChildren(...s.actions.map(({ id, label }) => {
    const row = document.createElement('div'), name = document.createElement('span'), key = document.createElement('button'), clr = document.createElement('button');
    row.className = 'row'; name.textContent = label;
    key.className = 'key' + (rec === id ? ' rec' : '') + (s.failed.includes(id) ? ' bad' : '');
    key.textContent = rec === id ? '請按新的鍵…' : show(s.keys[id]);
    key.title = s.failed.includes(id) ? '被其他程式占用' : '';
    key.setAttribute('aria-label', `${label}：${key.textContent}`);
    key.onclick = () => { rec = id; $('msg').textContent = ''; render(state); };
    clr.className = 'clr'; clr.textContent = '×'; clr.title = '清除'; clr.setAttribute('aria-label', `清除${label}`);
    clr.onclick = () => save({ ...state.keys, [id]: '' });
    row.append(name, key, clr); return row;
  }));
}
async function save(keys) {
  const err = await pip.setKeys(keys);
  rec = null;
  $('msg').textContent = err || '已儲存';
  render(await pip.get());
}
addEventListener('keydown', e => {
  if (!rec) return;
  e.preventDefault();
  if (e.code === 'Escape') { rec = null; return render(state); }
  if (/^(Control|Alt|Shift|Meta)/.test(e.code)) return;
  if (/^Numpad\d$/.test(e.code) && !/^\d$/.test(e.key)) { $('msg').textContent = '請先開啟 NumLock'; return; }
  const a = accel(e);
  if (!a) { $('msg').textContent = '不支援這個鍵，請換一個'; return; }
  save({ ...state.keys, [rec]: a });
}, true);
$('seek').onchange = () => { pip.do('seekSeconds', $('seek').value); $('msg').textContent = '已儲存'; };
$('fit').onchange = () => { pip.do('autoFit', $('fit').checked); $('msg').textContent = '已儲存'; };
$('always').onchange = () => { pip.do('alwaysAdmin', $('always').checked); $('msg').textContent = '下次開啟時生效'; };
$('reset').onclick = () => save(null);
pip.onState(render);
pip.get().then(render);
