const fs = require('fs');
const path = require('path');

class Store {
  constructor(file, defaults) {
    this.file = file;
    this.data = { ...defaults };
    try {
      const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) Object.assign(this.data, saved);
    } catch (e) {
      // 檔案壞掉時留一份備份，用預設值繼續
      if (e.code !== 'ENOENT') { try { fs.copyFileSync(file, file + '.bad'); } catch { /* 盡力而為 */ } }
    }
  }
  save() { if (!this.timer) this.timer = setTimeout(() => this.flush(), 800); }
  flush() {
    clearTimeout(this.timer); this.timer = null;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.data, null, 1));
      fs.renameSync(this.file + '.tmp', this.file);
    } catch (e) { console.error('無法儲存設定', e.message); }
  }
}
// 改名前叫 GuidePiP：第一次開新版時，帶入舊的設定與觀看紀錄
function migrate(from, to) {
  try {
    if (fs.existsSync(to) || !fs.existsSync(from)) return false;
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    return true;
  } catch { return false; }
}
module.exports = { Store, migrate };
