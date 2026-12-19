// Lưu toàn bộ dữ liệu trên điện thoại (localStorage) + sao lưu/khôi phục file JSON.
import { seedDb } from './data.js';

const KEY = 'baogiaford.db.v1';
const UI_KEY = 'baogiaford.ui.v1';

export const store = {
  db: null,
  ui: {},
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
    } catch (e) {
      alert('Không lưu được dữ liệu (bộ nhớ đầy?). Anh xoá bớt ảnh xe hoặc lịch sử báo giá cũ.');
    }
  },
  saveUi() {
    localStorage.setItem(UI_KEY, JSON.stringify(this.ui));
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
