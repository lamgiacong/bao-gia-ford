// Lưu toàn bộ dữ liệu trên điện thoại (localStorage) + sao lưu/khôi phục file JSON.
import { APP_VERSION } from './version.js';
import { seedDb } from './data.js';

const KEY = 'baogiaford.db.v1';
const UI_KEY = 'baogiaford.ui.v1';
const META_KEY = 'baogiaford.meta.v1';
const SNAP_KEY = 'baogiaford.snaps.v1';
export const BACKUP_DAYS = 10;
const SNAP_MAX = 7;
const IMG_KEY = 'baogiaford.img.v1'; // ảnh xe anh tải lên, lưu riêng cho nhẹ bản lưu tự động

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
    for (const [k, d] of Object.entries(seed.dealers)) {
      if (!this.db.dealers[k]) this.db.dealers[k] = d;
      else for (const f of Object.keys(d)) if (this.db.dealers[k][f] === undefined) this.db.dealers[k][f] = d[f];
    }
    // Ảnh, thông số có sẵn của bản cập nhật: bổ sung cho xe chưa có
    for (const sv of seed.versions) {
      const v = this.db.versions.find((x) => x.id === sv.id);
      if (!v) continue;
      if ((!v.specs || !v.specs.length) && sv.specs.length) v.specs = sv.specs;
      if (!v.image && sv.image) v.image = sv.image;
    }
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
  images() {
    if (!this._img) {
      try {
        this._img = JSON.parse(localStorage.getItem(IMG_KEY) || '{}');
      } catch {
        this._img = {};
      }
    }
    return this._img;
  },
  setImage(id, dataUrl) {
    const m = this.images();
    if (dataUrl) m[id] = dataUrl;
    else delete m[id];
    try {
      localStorage.setItem(IMG_KEY, JSON.stringify(m));
    } catch {
      delete m[id];
      alert('Bộ nhớ đầy, không lưu được ảnh. Anh xoá bớt ảnh xe khác.');
      return false;
    }
    this.meta.lastChange = Date.now();
    localStorage.setItem(META_KEY, JSON.stringify(this.meta));
    return true;
  },
  imageOf(v) {
    return this.images()[v.id] || v.image || null;
  },
  // kind: 'auto' (file sao lưu định kỳ, cùng tên, ghi đè) | 'manual' (file thủ công, tên theo giờ)
  markBackup(kind = 'manual') {
    const now = Date.now();
    this.meta.lastBackup = now;
    if (kind === 'auto') this.meta.lastAuto = now;
    else this.meta.lastManual = now;
    this.meta.snoozeUntil = 0;
    this.saveMeta();
  },
  saveMeta() {
    localStorage.setItem(META_KEY, JSON.stringify(this.meta));
  },
  // Đến hạn sao lưu định kỳ: đã quá 10 ngày từ lần sao lưu tự động cuối (hoặc chưa sao lưu lần nào) và dữ liệu có thay đổi
  backupDue() {
    const { lastChange } = this.meta;
    const last = this.lastAutoAt();
    if (!lastChange) return false;
    if (!last) return true;
    return lastChange > last && Date.now() - last >= BACKUP_DAYS * 864e5;
  },
  // Mốc tính chu kỳ 10 ngày: lần sao lưu tự động cuối (bản cũ chưa có thì lấy lần sao lưu cuối)
  lastAutoAt() {
    return this.meta.lastAuto || this.meta.lastBackup || 0;
  },
  // Có nên bật hộp nhắc khi mở app (đến hạn và không bấm "Để mai")
  backupPrompt() {
    return this.backupDue() && Date.now() > (this.meta.snoozeUntil || 0);
  },
  snoozeBackup() {
    const d = new Date();
    d.setHours(24, 0, 0, 0);
    this.meta.snoozeUntil = d.getTime();
    this.saveMeta();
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
    return JSON.stringify({ app: 'bao-gia-ford', version: APP_VERSION, exportedAt: new Date().toISOString(), db: this.db, images: this.images() });
  },
  importJson(text) {
    const obj = JSON.parse(text);
    const db = obj.db || obj;
    if (!db.versions || !db.lines) throw new Error('File không đúng định dạng sao lưu của app');
    this.db = db;
    if (obj.images) {
      this._img = obj.images;
      try {
        localStorage.setItem(IMG_KEY, JSON.stringify(obj.images));
      } catch {}
    }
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
