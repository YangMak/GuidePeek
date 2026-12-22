// 網址解析：把使用者輸入變成可以開的網址，並限制小視窗能去的網站。
const HOSTS = ['youtube.com', 'youtu.be', 'youtube-nocookie.com', 'bilibili.com', 'b23.tv'];
const EXACT = ['consent.google.com', 'accounts.google.com']; // YouTube 的同意頁與登入頁

function parse(text) { try { return new URL(text); } catch { return null; } }

function isAllowed(text) {
  const u = parse(text);
  if (!u || u.protocol !== 'https:') return false;
  const h = u.hostname.toLowerCase();
  return EXACT.includes(h) || HOSTS.some(d => h === d || h.endsWith('.' + d));
}

// 回傳網址；無法支援的網站回傳 null；一般文字則變成搜尋。
function resolveInput(raw, site = 'youtube') {
  const text = String(raw || '').trim();
  if (!text) return null;
  const id = text.match(/^(BV[0-9A-Za-z]{10}|av\d+)$/i);
  if (id) return `https://www.bilibili.com/video/${text}/`;

  let u = parse(text);
  if (!u || !/^https?:$/.test(u.protocol)) {
    // 沒有 https:// 的網址，例如 youtu.be/xxxx
    u = /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(text) ? parse('https://' + text) : null;
    if (!u) {
      const q = encodeURIComponent(text);
      return site === 'bilibili'
        ? `https://search.bilibili.com/all?keyword=${q}`
        : `https://www.youtube.com/results?search_query=${q}`;
    }
  }
  u.protocol = 'https:';
  const host = u.hostname.toLowerCase();
  const m = host === 'youtu.be' ? u.pathname.match(/^\/([\w-]{11})/)
    : /(^|\.)youtube(-nocookie)?\.com$/.test(host) ? u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/) : null;
  if (m) {
    const out = new URL('https://www.youtube.com/watch');
    out.searchParams.set('v', m[1]);
    const t = u.searchParams.get('t') || u.searchParams.get('start');
    if (t) out.searchParams.set('t', t);
    const list = u.searchParams.get('list');
    if (list) out.searchParams.set('list', list);
    return out.href;
  }
  if (host === 'm.youtube.com') u.hostname = 'www.youtube.com';
  if (host === 'm.bilibili.com') u.hostname = 'www.bilibili.com';
  return isAllowed(u.href) ? u.href : null;
}

module.exports = { isAllowed, resolveInput };
