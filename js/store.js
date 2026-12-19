// Lưu toàn bộ dữ liệu trên điện thoại (localStorage) + sao lưu/khôi phục file JSON.
import { seedDb } from './data.js';

const KEY = 'baogiaford.db.v1';
const UI_KEY = 'baogiaford.ui.v1';
const META_KEY = 'baogiaford.meta.v1';
const SNAP_KEY = 'baogiaford.snaps.v1';
const SNAP_MAX = 7;

export const store = {
  db: null,
  ui: {},
  meta: {}, // { lastBackup, lastChange } (thời điểm, ms)
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      this.db = raw ? JSON.parse(raw) : seedDb();
    } catch {
      this.db = seedDb();
    }
    this.fillMissing();
    try {
      this.ui = JSON.parse(localStorage.getItem(UI_KEY) || '{}');
    } catch {
      this.ui = {};
    }
    try {
      this.meta = JSON.parse(localStorage.getItem(META_KEY) || '{}');
    } catch {
      this.meta = {};
    }
    this.autoSnapshot();
    // Xin iPhone giữ dữ liệu lâu dài, không tự xoá khi máy đầy bộ nhớ
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return this.db;
  },
  // Bản cập nhật app thêm trường mới: bổ sung từ dữ liệu mặc định, không ghi đè dữ liệu của anh
  fillMissing() {
    const seed = seedDb();
    for (const k of Object.keys(seed)) if (this.db[k] === undefined) this.db[k] = seed[k];
    for (const k of Object.keys(seed.fees)) if (this.db.fees[k] === undefined) this.db.fees[k] = seed.fees[k];
  },
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.db));
      this.meta.lastChange = Date.now();
      localStorage.setItem(META_KEY, JSON.stringify(this.meta));
    } catch (e) {
      alert('Không lưu được dữ liệu (bộ nhớ đầy?). Anh xoá bớt ảnh xe hoặc lịch sử báo giá cũ.');
    }
  },
  saveUi() {
    localStorage.setItem(UI_KEY, JSON.stringify(this.ui));
  },
  markBackup() {
    this.meta.lastBackup = Date.now();
    localStorage.setItem(META_KEY, JSON.stringify(this.meta));
  },
  // Cần nhắc sao lưu: có thay đổi sau lần sao lưu cuối và đã quá 7 ngày (hoặc chưa sao lưu lần nào)
  backupDue() {
    const { lastBackup, lastChange } = this.meta;
    if (!lastChange) return false;
    if (!lastBackup) return true;
    return lastChange > lastBackup && Date.now() - lastBackup > 7 * 864e5;
  },
  // Bản lưu tự động trong máy: mỗi ngày mở app giữ 1 bản, tối đa 7 bản gần nhất
  snapshots() {
    try {
      return JSON.parse(localStorage.getItem(SNAP_KEY) || '[]');
    } catch {
      return [];
    }
  },
  autoSnapshot() {
    const snaps = this.snapshots();
    const today = new Date().toDateString();
    if (snaps[0] && new Date(snaps[0].at).toDateString() === today) return;
    const json = JSON.stringify(this.db);
    if (snaps[0] && snaps[0].json === json) return;
    snaps.unshift({ at: Date.now(), json });
    snaps.length = Math.min(snaps.length, SNAP_MAX);
    try {
      localStorage.setItem(SNAP_KEY, JSON.stringify(snaps));
    } catch {
      // bộ nhớ đầy: bỏ bớt bản cũ
      try {
        localStorage.setItem(SNAP_KEY, JSON.stringify(snaps.slice(0, 2)));
      } catch {}
    }
  },
  restoreSnapshot(at) {
    const snap = this.snapshots().find((x) => x.at === at);
    if (!snap) throw new Error('Không tìm thấy bản lưu');
    this.importJson(snap.json);
  },
  exportJson() {
    return JSON.stringify({ app: 'bao-gia-ford', exportedAt: new Date().toISOString(), db: this.db }, null, 1);
  },
  importJson(text) {
    const obj = JSON.parse(text);
    const db = obj.db || obj;
    if (!db.versions || !db.lines) throw new Error('File không đúng định dạng sao lưu của app');
    this.db = db;
    this.fillMissing();
    this.save();
  },
  reset() {
    this.db = seedDb();
    this.save();
  },
  // Số báo giá BG-YYMMDD-NN, đếm lại mỗi ngày
  nextNumber(dateISO) {
    const k = dateISO.replace(/-/g, '').slice(2);
    const n = (this.db.counters[k] || 0) + 1;
    return { key: k, n, text: `BG-${k}-${String(n).padStart(2, '0')}` };
  },
  commitNumber(key, n) {
    this.db.counters = { [key]: n }; // chỉ giữ ngày hiện tại
    this.save();
  },
};
