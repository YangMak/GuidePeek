// 快捷鍵定義與檢查。加速鍵字串使用 Electron 的格式。
const ACTIONS = [
  ['togglePlay', '播放／暫停', 'num5'],
  ['seekBack', '後退', 'num4'],
  ['seekForward', '前進', 'num6'],
  ['opacityUp', '調高不透明度', 'num8'],
  ['opacityDown', '調低不透明度', 'num2'],
  ['slower', '減速', 'num7'],
  ['faster', '加速', 'num9'],
  ['toggleVisible', '隱藏並暫停／恢復', 'num0'],
  ['loop', 'A 點 → B 點 → 取消循環', 'num1'],
  ['togglePassThrough', '開關滑鼠穿透', 'num3'],
  ['toggleHotkeys', '暫停／恢復所有快捷鍵', 'Ctrl+Alt+K'],
];
const DEFAULTS = Object.fromEntries(ACTIONS.map(([id, , key]) => [id, key]));

const NAMED = new Set(['Up', 'Down', 'Left', 'Right', 'Home', 'End', 'PageUp', 'PageDown', 'Insert', 'Delete',
  'Space', 'Tab', 'Plus', 'numdec', 'numadd', 'numsub', 'nummult', 'numdiv',
  'MediaPlayPause', 'MediaNextTrack', 'MediaPreviousTrack', 'MediaStop',
  '-', '=', '[', ']', '\\', ';', "'", ',', '.', '/', '`']);
// 這些鍵可以單獨使用；其他鍵單獨綁定會搶走遊戲或打字要用的鍵。
const SOLO = /^(num([0-9]|dec|add|sub|mult|div)|F([1-9]|1\d|2[0-4])|Media\w+|Insert|Delete|Home|End|PageUp|PageDown)$/;

function check(acc) {
  if (acc === '') return null; // 不綁定
  if (typeof acc !== 'string') return '格式不正確';
  const parts = acc.split('+');
  const key = parts.pop();
  if (!(/^[A-Z0-9]$/.test(key) || SOLO.test(key) || NAMED.has(key))) return '不支援這個鍵';
  if (parts.some(p => !['Ctrl', 'Alt', 'Shift'].includes(p)) || new Set(parts).size !== parts.length) return '格式不正確';
  const strong = parts.includes('Ctrl') || parts.includes('Alt');
  if (!strong && !SOLO.test(key)) return '這個鍵要搭配 Ctrl 或 Alt';
  return null;
}

// 換成 Windows 虛擬鍵碼，給備援偵測用；不支援的鍵回傳 null
const VK = { numdec: 0x6E, numadd: 0x6B, numsub: 0x6D, nummult: 0x6A, numdiv: 0x6F, Up: 0x26, Down: 0x28, Left: 0x25, Right: 0x27,
  Home: 0x24, End: 0x23, PageUp: 0x21, PageDown: 0x22, Insert: 0x2D, Delete: 0x2E, Space: 0x20, Tab: 0x09 };
function toVk(acc) {
  const mods = acc.split('+'), key = mods.pop();
  let vk = VK[key];
  if (/^num\d$/.test(key)) vk = 0x60 + Number(key[3]);
  else if (/^F\d+$/.test(key)) vk = 0x6F + Number(key.slice(1));
  else if (/^[A-Z0-9]$/.test(key)) vk = key.charCodeAt(0);
  return vk ? { vk, mods } : null;
}

function clean(saved) {
  const out = { ...DEFAULTS };
  const used = new Set();
  for (const [id] of ACTIONS) {
    const v = saved && saved[id];
    if (typeof v === 'string' && !check(v)) out[id] = v;
    if (out[id] && used.has(out[id])) out[id] = '';
    used.add(out[id]);
  }
  return out;
}

module.exports = { ACTIONS, DEFAULTS, check, clean, toVk };
