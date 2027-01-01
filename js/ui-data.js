// Tab Dữ liệu: Giá xe | Tỉnh, phí | Đại lý, sao lưu
import { store } from './store.js';
import { ic, fm, ftr, esc, parseMoney, pct, parsePct, uid, toast, todayISO } from './util.js';
import { taxBase, defaultBodyRate } from './calc.js';
import { seedContent } from './data.js';
import { BACKUP_DAYS } from './store.js';
import { APP_VERSION, APP_DATE } from './version.js';

let app;
const db = () => store.db;
const TYPES = [['pickup', 'Bán tải'], ['car', 'Xe con'], ['van', 'Transit (xe khách)']];
const vnd = (s) => Number(String(s).replace(/\D/g, '')) || 0;

function move(arr, i, dir) {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
}

// ---------- Giá xe ----------
function renderPrices() {
  const d = db();
  let h = '';
  d.lines.forEach((l, li) => {
    const vs = d.versions.filter((v) => v.lineId === l.id);
    h += `<div class="card"><div class="label" style="text-transform:none;font-size:14px;color:#0b2d5b">${ic('car')}
      <input class="num wide" style="flex:1;font-weight:700" data-bind="lineName" data-id="${l.id}" value="${esc(l.name)}">
      <span class="updown" style="flex-direction:row"><button data-act="lineMove" data-i="${li}" data-d="-1">${ic('up')}</button><button data-act="lineMove" data-i="${li}" data-d="1">${ic('down')}</button></span>
      <button class="iconbtn red" data-act="lineDel" data-id="${l.id}">${ic('trash')}</button></div>`;
    for (const v of vs) {
      const ov = !!v.taxOverride;
      h += `<div class="ver"><div class="updown"><button data-act="verMove" data-id="${v.id}" data-d="-1">${ic('up')}</button><button data-act="verMove" data-id="${v.id}" data-d="1">${ic('down')}</button></div>
        <div class="body" data-act="verEdit" data-id="${v.id}"><div class="t">${esc(v.name)}</div><div class="c">${v.colors.map((c) => `${esc(c.name)} ${ftr(c.price)}`).join(' · ')}</div></div>
        <div class="tx ${ov ? 'ov' : ''}" data-act="verEdit" data-id="${v.id}">Tính thuế${ov ? ' (tay)' : ''}<b>${ftr(taxBase(v))}</b></div>
        <button class="iconbtn blue" data-act="verEdit" data-id="${v.id}">${ic('edit')}</button></div>`;
    }
    h += `<button class="add" data-act="verAdd" data-line="${l.id}">${ic('plus')}Thêm phiên bản</button></div>`;
  });
  h += `<button class="btn ghost block" data-act="lineAdd">${ic('plus')}Thêm dòng xe</button>
    <div class="note">Giá tính thuế tự động = giá màu cao nhất. Nhập "Giá tính thuế tay" trong từng phiên bản để ưu tiên (vd: Territory Titanium 750 tr).</div>`;
  return h;
}

function editVersion(id, lineId) {
  const d = db();
  const orig = id ? d.versions.find((v) => v.id === id) : null;
  const line = d.lines.find((l) => l.id === (orig ? orig.lineId : lineId));
  const v = orig
    ? JSON.parse(JSON.stringify(orig))
    : { id: uid(), lineId, name: '', type: line && line.id === 'transit' ? 'van' : 'car', colors: [{ name: 'Màu thường', price: 0 }], roadGroup: d.roadFees[0].id, tndsGroup: d.tndsFees[0].id, taxOverride: null, bodyRate: null, keywords: [], specs: [], image: null };
  const readForm = (host) => {
    v.name = host.querySelector('[data-f=name]').value.trim();
    v.type = host.querySelector('[data-f=type]').value;
    v.roadGroup = host.querySelector('[data-f=road]').value;
    v.tndsGroup = host.querySelector('[data-f=tnds]').value;
    const ov = host.querySelector('[data-f=override]').value.trim();
    v.taxOverride = ov ? parseMoney(ov) : null;
    const br = host.querySelector('[data-f=body]').value.trim();
    v.bodyRate = br ? parsePct(br) : null;
    v.keywords = host.querySelector('[data-f=kw]').value.split(',').map((s) => s.trim()).filter(Boolean);
    v.colors = [...host.querySelectorAll('[data-color]')].map((row) => ({ name: row.querySelector('[data-c=name]').value.trim() || 'Màu thường', price: parseMoney(row.querySelector('[data-c=price]').value) }));
  };
  app.openSheet({
    title: orig ? `${line ? line.name : ''} ${orig.name}` : 'Thêm phiên bản',
    render: () => `<div class="card">
      <label class="field"><span>Tên phiên bản</span><input data-f="name" value="${esc(v.name)}" placeholder="vd: XLS AT 4x2"></label>
      <label class="field"><span>Loại xe (quyết định thuế, biển, thân vỏ)</span><select data-f="type">${TYPES.map(([k, n]) => `<option value="${k}" ${v.type === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      </div><div class="card"><div class="label">${ic('tag')}Màu và giá niêm yết</div>
      ${v.colors.map((c, i) => `<div class="r2" data-color="${i}"><input class="num wide" data-c="name" value="${esc(c.name)}" placeholder="Tên màu"><input class="num w" style="flex:none" data-c="price" inputmode="decimal" data-money value="${fm(c.price)}"><button class="iconbtn red" style="flex:none" data-act="colorDel" data-i="${i}">${ic('trash')}</button></div>`).join('')}
      <button class="add" data-act="colorAdd">${ic('plus')}Thêm màu</button>
      <div class="note">Màu có giá cao hơn màu thấp nhất sẽ in tên màu trên báo giá, còn lại in "Màu thường".</div></div>
      <div class="card"><div class="label">${ic('receipt')}Thuế, phí, bảo hiểm</div>
      <label class="field"><span>Giá tính thuế tay (bỏ trống = tự động theo màu cao nhất ${ftr(Math.max(0, ...v.colors.map((c) => c.price)))})</span><input data-f="override" inputmode="decimal" data-money value="${v.taxOverride ? fm(v.taxOverride) : ''}"></label>
      <label class="field"><span>Tỷ lệ bảo hiểm thân vỏ % (bỏ trống = mặc định loại xe ${pct(db().fees.bodyRate[v.type] || 0.01)})</span><input data-f="body" inputmode="decimal" value="${v.bodyRate != null ? String(Math.round(v.bodyRate * 10000) / 100).replace('.', ',') : ''}"></label>
      <div class="grid2"><label class="field"><span>Nhóm phí đường bộ</span><select data-f="road">${d.roadFees.map((g) => `<option value="${g.id}" ${v.roadGroup === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Nhóm TNDS</span><select data-f="tnds">${d.tndsFees.map((g) => `<option value="${g.id}" ${v.tndsGroup === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label></div>
      <label class="field"><span>Từ khoá nhận diện trong tin nhắn (cách nhau dấu phẩy)</span><input data-f="kw" value="${esc((v.keywords || []).join(', '))}" placeholder="vd: 18"></label>
      </div>`,
    footer: () => `${orig ? `<button class="btn red" data-act="del">${ic('trash')}Xoá</button>` : ''}<button class="btn" data-act="ok">${ic('save')}Lưu</button>`,
    onAct(act, el) {
      const host = document.getElementById('sheet');
      readForm(host);
      if (act === 'colorAdd') {
        v.colors.push({ name: '', price: v.colors[0] ? v.colors[0].price : 0 });
        return app.renderSheet();
      }
      if (act === 'colorDel') {
        if (v.colors.length <= 1) return toast('Cần ít nhất 1 màu');
        v.colors.splice(Number(el.dataset.i), 1);
        return app.renderSheet();
      }
      if (act === 'del') {
        if (!confirm(`Xoá phiên bản ${orig.name}?`)) return;
        d.versions = d.versions.filter((x) => x.id !== orig.id);
        store.save();
        app.closeSheet();
        return app.render();
      }
      if (act === 'ok') {
        if (!v.name) return toast('Anh nhập tên phiên bản');
        if (v.colors.some((c) => !c.price)) return toast('Anh nhập giá cho từng màu');
        if (orig) Object.assign(orig, v);
        else d.versions.push(v);
        store.save();
        app.closeSheet();
        app.render();
        toast('Đã lưu');
      }
    },
  });
}

// ---------- Tỉnh, phí ----------
function renderFees() {
  const d = db();
  const f = d.fees;
  const p100 = (x) => String(Math.round(x * 10000) / 100).replace('.', ',');
  let h = `<div class="card"><div class="label">${ic('pin')}Tỉnh đăng ký</div><div style="overflow-x:auto"><table class="dt">
    <tr><th>Tỉnh</th><th>Thuế xe con %</th><th>Thuế bán tải %</th><th>Biển xe con</th><th>Biển bán tải, Transit</th><th></th></tr>
    ${d.provinces.map((p) => `<tr><td><input data-bind="prov" data-id="${p.id}" data-k="name" value="${esc(p.name)}" style="min-width:76px"></td>
      <td><input data-bind="prov" data-id="${p.id}" data-k="rateCar" inputmode="decimal" value="${p100(p.rateCar)}" style="width:48px"></td>
      <td><input data-bind="prov" data-id="${p.id}" data-k="ratePickup" inputmode="decimal" value="${p100(p.ratePickup)}" style="width:48px"></td>
      <td><input data-bind="prov" data-id="${p.id}" data-k="plateCar" inputmode="numeric" value="${fm(p.plateCar)}" style="width:86px"></td>
      <td><input data-bind="prov" data-id="${p.id}" data-k="plateOther" inputmode="numeric" value="${fm(p.plateOther)}" style="width:80px"></td>
      <td style="white-space:nowrap"><button class="iconbtn blue" data-act="provDup" data-id="${p.id}" title="Nhân bản">${ic('copy')}</button><button class="iconbtn red" data-act="provDel" data-id="${p.id}">${ic('trash')}</button></td></tr>`).join('')}
    </table></div><div class="note">Nhân bản một tỉnh để tạo tỉnh mới rồi sửa lại tên, mức thuế.</div></div>`;

  h += `<div class="card"><div class="label">${ic('receipt')}Phí chung</div>
    <div class="row"><span>Thuế trước bạ Transit (toàn quốc)</span><span><input class="num" inputmode="decimal" data-bind="fee" data-k="vanTaxRate" data-pct="1" value="${p100(f.vanTaxRate)}"> %</span></div>
    <div class="row"><span>Phí đăng kiểm</span><input class="num w" inputmode="numeric" data-bind="fee" data-k="inspection" value="${fm(f.inspection)}"></div>
    <div class="row"><span>Thân vỏ xe con tối thiểu/năm</span><input class="num w" inputmode="numeric" data-bind="fee" data-k="bodyMinCar" value="${fm(f.bodyMinCar)}"></div>
    <div class="sub2">Tỷ lệ thân vỏ mặc định</div>
    ${TYPES.map(([k, n]) => `<div class="row"><span>${n}</span><span><input class="num" inputmode="decimal" data-bind="bodyRate" data-k="${k}" value="${p100(f.bodyRate[k] || 0)}"> %</span></div>`).join('')}
  </div>`;

  const groupTable = (key, title, cols) => `<div class="card"><div class="label">${ic(key === 'roadFees' ? 'road' : 'shield')}${title}</div><table class="dt">
    <tr><th>Nhóm xe</th>${cols.map((c) => `<th>${c[1]}</th>`).join('')}<th></th></tr>
    ${d[key].map((g) => `<tr><td><input data-bind="grp" data-g="${key}" data-id="${g.id}" data-k="name" value="${esc(g.name)}"></td>${cols.map((c) => `<td><input data-bind="grp" data-g="${key}" data-id="${g.id}" data-k="${c[0]}" inputmode="numeric" value="${fm(g[c[0]])}" style="width:86px"></td>`).join('')}<td><button class="iconbtn red" data-act="grpDel" data-g="${key}" data-id="${g.id}">${ic('trash')}</button></td></tr>`).join('')}
    </table><button class="add" data-act="grpAdd" data-g="${key}">${ic('plus')}Thêm nhóm xe</button></div>`;
  h += groupTable('roadFees', 'Phí đường bộ / năm', [['personal', 'Cá nhân'], ['company', 'Công ty']]);
  h += groupTable('tndsFees', 'Bảo hiểm TNDS / năm', [['nonBiz', 'Không KD'], ['biz', 'Kinh doanh']]);
  return h;
}

// ---------- Đại lý, sao lưu ----------
function renderDealers() {
  const d = db();
  let h = '';
  for (const [k, x] of Object.entries(d.dealers)) {
    h += `<div class="card"><div class="label">${ic('building')}${esc(x.label)}</div>
      <label class="field"><span>Tên công ty</span><input data-bind="dealer" data-id="${k}" data-k="legalName" value="${esc(x.legalName)}"></label>
      <label class="field"><span>Chi nhánh</span><input data-bind="dealer" data-id="${k}" data-k="branch" value="${esc(x.branch)}"></label>
      <label class="field"><span>Địa chỉ</span><input data-bind="dealer" data-id="${k}" data-k="address" value="${esc(x.address)}"></label>
      <div class="grid2"><label class="field"><span>Hotline</span><input data-bind="dealer" data-id="${k}" data-k="hotline" value="${esc(x.hotline)}"></label>
      <label class="field"><span>Website</span><input data-bind="dealer" data-id="${k}" data-k="website" value="${esc(x.website)}"></label></div>
      <label class="field"><span>Logo (in trên ảnh báo giá)</span><input type="file" accept="image/*" data-bind="logo" data-id="${k}"></label>
      <img src="${esc(x.logo)}" alt="" style="height:44px;margin-top:6px;object-fit:contain"></div>`;
  }
  return h;
}

function ago(ms) {
  if (!ms) return 'chưa có';
  const days = Math.floor((Date.now() - ms) / 864e5);
  const d = new Date(ms);
  const p = (x) => String(x).padStart(2, '0');
  const t = `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
  return days < 1 ? `${t} (hôm nay)` : `${t} (${days} ngày trước)`;
}

const FOLDER = 'Sao lưu Báo giá Ford';
const AUTO_NAME = 'BaoGiaFord-SaoLuu-TuDong.json';

function manualName() {
  const d = new Date();
  const p = (x) => String(x).padStart(2, '0');
  return `BaoGiaFord-SaoLuu-ThuCong-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}h${p(d.getMinutes())}.json`;
}

function nextAuto() {
  const last = store.lastAutoAt();
  if (!last) return 'ngay khi có dữ liệu thay đổi';
  const t = last + BACKUP_DAYS * 864e5;
  const days = Math.ceil((t - Date.now()) / 864e5);
  const d = new Date(t);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}${days > 0 ? ` (còn ${days} ngày)` : ' (đã đến hạn)'}`;
}

const SAVE_HOW = `Khi bảng chia sẻ hiện ra, chọn <b>Lưu vào Tệp</b> → mở thư mục <b>${FOLDER}</b> → <b>Lưu</b>. Lần đầu bấm biểu tượng thư mục có dấu + để tạo thư mục này; các lần sau iPhone tự mở sẵn thư mục đã dùng lần trước.`;

function renderBackup() {
  const d = db();
  const m = store.meta;
  const due = store.backupDue();
  const snaps = store.snapshots();
  let h = `<div class="card"><div class="label">${ic('clock')}Sao lưu tự động (${BACKUP_DAYS} ngày 1 lần)</div>
    ${due ? `<div class="private bad" style="margin:0 0 8px">${ic('warn')}Đã đến hạn sao lưu định kỳ.</div>` : ''}
    <div class="row"><span>Lần tự động cuối</span><span class="v">${ago(m.lastAuto)}</span></div>
    <div class="row"><span>Lần tiếp theo</span><span class="v">${nextAuto()}</span></div>
    <button class="btn block" style="margin-top:8px" data-act="backupAuto">${ic('download')}Sao lưu tự động ngay</button>
    <div class="note">Cứ ${BACKUP_DAYS} ngày (nếu dữ liệu có thay đổi), mở app sẽ hiện nhắc sao lưu. File luôn tên <b>${AUTO_NAME}</b>, lưu vào cùng thư mục thì iPhone hỏi <b>Thay thế</b>, anh chọn Thay thế để file mới ghi đè file cũ.</div></div>
  <div class="card"><div class="label">${ic('save')}Sao lưu thủ công</div>
    <div class="row"><span>Lần thủ công cuối</span><span class="v">${ago(m.lastManual)}</span></div>
    <div class="row"><span>Lần sửa dữ liệu cuối</span><span class="v">${ago(m.lastChange)}</span></div>
    <button class="btn ghost block" style="margin-top:8px" data-act="export">${ic('download')}Sao lưu thủ công</button>
    <div class="note">Mỗi file thủ công có tên kèm ngày giờ (ví dụ ${manualName()}) nên không bao giờ ghi đè file nào. Dùng trước khi sửa nhiều giá hoặc nhập chính sách mới.</div></div>
  <div class="card"><div class="label">${ic('database')}Lưu ở đâu</div>
    <div class="note" style="margin-top:0">${SAVE_HOW}</div>
    <div class="note">Nên tạo thư mục trong <b>iCloud Drive</b> để đổi máy vẫn còn. File gồm: giá xe, chính sách, quà tặng, dịch vụ, tỉnh, phí, ngân hàng, đại lý, ảnh xe, lịch sử báo giá (${d.history.length}).</div></div>
  <div class="card"><div class="label">${ic('upload')}Khôi phục từ file</div>
    <label class="btn ghost block">${ic('upload')}Chọn file sao lưu (.json)<input type="file" accept=".json,application/json" data-bind="import" hidden></label>
    <div class="note">Chọn file trong thư mục ${FOLDER}. Dữ liệu hiện tại sẽ được thay bằng dữ liệu trong file.</div></div>
  <div class="card"><div class="label">${ic('clock')}Bản lưu dự phòng trong máy</div>
    <div class="note" style="margin-top:0">Ngoài file, mỗi ngày mở app, app tự giữ 1 bản ngay trong máy, tối đa 7 bản gần nhất. Dùng khi lỡ sửa sai, muốn quay lại hôm trước (mất nếu xoá app).</div>
    ${snaps.length ? snaps.map((x) => `<div class="hist"><div class="body"><div class="t">${ago(x.at)}</div></div><button class="btn ghost sm" data-act="snapRestore" data-at="${x.at}">Khôi phục</button></div>`).join('') : '<div class="note">Chưa có.</div>'}
  </div>
  <div class="card"><div class="row"><span>Phiên bản app</span><span class="v">${APP_VERSION} · ${APP_DATE}</span></div></div>
  <div class="card"><button class="btn red block" data-act="resetAll">${ic('refresh')}Về dữ liệu gốc</button></div>`;
  return h;
}

// kind 'auto': file cố định tên (ghi đè file tự động trước); 'manual': tên theo ngày giờ
export async function exportBackup(kind = 'manual') {
  const blob = new Blob([store.exportJson()], { type: 'application/json' });
  const name = kind === 'auto' ? AUTO_NAME : manualName();
  const file = new File([blob], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
    }
    store.markBackup(kind);
    toast(kind === 'auto' ? 'Đã sao lưu tự động' : 'Đã sao lưu thủ công');
    if (app.sheet && app.sheet.backup) app.closeSheet();
  } catch (e) {
    if (e && e.name !== 'AbortError') toast('Chưa sao lưu được: ' + (e.message || e));
  }
  app.render();
}

// Hộp nhắc khi mở app đến hạn sao lưu định kỳ
export function promptBackup() {
  app.openSheet({
    title: 'Đến hạn sao lưu',
    backup: true,
    render: () => `<div class="note" style="margin-top:0;font-size:15px;color:inherit">Đã ${store.lastAutoAt() ? `${Math.floor((Date.now() - store.lastAutoAt()) / 864e5)} ngày` : 'lâu'} chưa sao lưu tự động và dữ liệu có thay đổi. Bấm <b>Sao lưu tự động</b>, file <b>${AUTO_NAME}</b> sẽ thay file tự động lần trước.</div><div class="note">${SAVE_HOW}</div><div class="note">App ${APP_VERSION}</div>`,
    footer: () => `<div class="grid2"><button class="btn ghost" data-act="snooze">Để mai</button><button class="btn" data-act="backupAuto">${ic('download')}Sao lưu tự động</button></div>`,
    onAct(act) {
      if (act === 'backupAuto') exportBackup('auto');
      if (act === 'snooze') {
        store.snoozeBackup();
        app.closeSheet();
        app.render();
      }
    },
  });
}

// ---------- Ảnh, thông số (dùng cho báo giá trình sếp) ----------
const LANG_F = [['vi', 'Tiếng Việt'], ['en', 'Tiếng Anh'], ['zh', 'Tiếng Trung'], ['ko', 'Tiếng Hàn']];

function renderSpecs() {
  const d = db();
  let h = `<div class="note" style="margin:0 2px 8px">Ảnh và thông số in trên báo giá trình sếp (PDF). Chạm vào xe để đổi ảnh, sửa thông số.</div>`;
  for (const l of d.lines) {
    const vs = d.versions.filter((v) => v.lineId === l.id);
    if (!vs.length) continue;
    h += `<div class="card"><div class="label">${ic('car')}${esc(l.name)}</div>`;
    for (const v of vs) {
      const img = store.imageOf(v);
      const n = (v.specs || []).filter((x) => x.vi).length;
      h += `<div class="ver" data-act="specEdit" data-id="${v.id}">${img ? `<img src="${esc(img)}" alt="" style="width:74px;height:44px;object-fit:contain;border:1px solid #e3e6ec;border-radius:6px;background:#fff;flex:none">` : `<div style="width:74px;height:44px;border:1px dashed #c3c8d2;border-radius:6px;font-size:10.5px;color:#8a919e;display:flex;align-items:center;justify-content:center;text-align:center;flex:none">Chưa có ảnh</div>`}
        <div class="body"><div class="t">${esc(v.name)}</div><div class="c" style="${n ? '' : 'color:#c0392b'}">${n ? `${n} dòng thông số` : 'Chưa có thông số'}</div></div><span class="iconbtn">${ic('edit')}</span></div>`;
    }
    h += `</div>`;
  }
  return h;
}

// Thu nhỏ ảnh anh chọn về rộng tối đa 900px, nền trắng, JPEG cho nhẹ
function resizeImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const w = Math.min(900, img.naturalWidth);
      const h = Math.round((img.naturalHeight * w) / img.naturalWidth);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => rej(new Error('Không đọc được ảnh'));
    img.src = url;
  });
}

function editSpecs(id) {
  const d = db();
  const v = d.versions.find((x) => x.id === id);
  const line = d.lines.find((l) => l.id === v.lineId);
  const specs = JSON.parse(JSON.stringify(v.specs || []));
  const text = (lang) => specs.map((x) => x[lang] || '').join('\n').replace(/\n+$/, '');
  app.openSheet({
    title: `${line ? line.name : ''} ${v.name}`,
    render: () => {
      const img = store.imageOf(v);
      return `<div class="card"><div class="label">${ic('car')}Ảnh xe</div>
        ${img ? `<img src="${esc(img)}" alt="" style="width:100%;max-height:180px;object-fit:contain;background:#fff;border:1px solid #e3e6ec;border-radius:8px">` : '<div class="note">Chưa có ảnh.</div>'}
        <div class="btns"><label class="btn ghost">${ic('upload')}${img ? 'Đổi ảnh' : 'Chọn ảnh'}<input type="file" accept="image/*" data-f="img" hidden></label>${store.images()[v.id] ? `<button class="btn red" data-act="imgDel">${ic('trash')}Xoá ảnh</button>` : ''}</div>
        <div class="note">Nên dùng ảnh xe nền trắng, chụp ngang.</div></div>
        <div class="card"><div class="label">${ic('list')}Thông số (mỗi dòng một thông số)</div>
        ${LANG_F.map(([k, n]) => `<label class="field"><span>${n}${k === 'vi' ? '' : ' (để trống thì chỉ in tiếng Việt)'}</span><textarea data-lang="${k}" rows="${k === 'vi' ? 8 : 4}" placeholder="${k === 'vi' ? 'Số chỗ: 5 chỗ\nĐộng cơ: ...' : 'Dòng tương ứng với bản tiếng Việt'}">${esc(text(k))}</textarea></label>`).join('')}
        </div>`;
    },
    after(host) {
      const f = host.querySelector('[data-f=img]');
      f.onchange = async () => {
        if (!f.files[0]) return;
        readSpecs(host);
        try {
          const data = await resizeImage(f.files[0]);
          if (store.setImage(v.id, data)) toast('Đã lưu ảnh');
          app.renderSheet();
          app.render();
        } catch (e) {
          toast(e.message);
        }
      };
    },
    footer: () => `<button class="btn" data-act="ok">${ic('save')}Lưu thông số</button>`,
    onAct(act) {
      const host = document.getElementById('sheet');
      readSpecs(host);
      if (act === 'imgDel') {
        if (!confirm('Xoá ảnh đã tải lên?')) return;
        store.setImage(v.id, null);
        app.renderSheet();
        return app.render();
      }
      if (act === 'ok') {
        v.specs = specs.filter((x) => (x.vi || '').trim());
        store.save();
        app.closeSheet();
        app.render();
        toast('Đã lưu');
      }
    },
  });
  function readSpecs(host) {
    const by = {};
    for (const ta of host.querySelectorAll('textarea[data-lang]')) by[ta.dataset.lang] = ta.value.split('\n').map((x) => x.trim());
    const n = by.vi ? by.vi.length : 0;
    specs.length = 0;
    for (let i = 0; i < n; i++) specs.push({ vi: by.vi[i] || '', en: (by.en || [])[i] || '', zh: (by.zh || [])[i] || '', ko: (by.ko || [])[i] || '' });
  }
}

// ---------- Nội dung báo giá trình sếp ----------
const CONTENT_PARTS = [
  ['intro', 'Lời mở đầu', false, '{dealer} = tên công ty đứng tên, {line} = tên dòng xe (app tự điền).'],
  ['notes', 'Ghi chú', true, 'Dòng "Báo giá có hiệu lực đến hết ngày..." được app tự thêm khi bật hiệu lực.'],
  ['warranty', 'Chính sách bảo hành', true, ''],
  ['perks', 'Ưu đãi đặc biệt', true, ''],
];

function renderContent() {
  const d = db();
  const c = d.content;
  const sum = (k, isList) => (isList ? `${(c[k] || []).length} dòng · ${esc(((c[k] || [])[0] || {}).vi || '')}` : esc((c[k] && c[k].vi) || '').slice(0, 70) + '...');
  let h = `<div class="card"><div class="label">${ic('list')}Nội dung trên báo giá trình sếp</div>
    ${CONTENT_PARTS.map(([k, n, isList]) => `<div class="item" data-act="contentEdit" data-k="${k}"><div class="name">${n}<small style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sum(k, isList)}</small></div><span class="iconbtn">${ic('edit')}</span></div>`).join('')}
    <div class="item" data-act="contactEdit"><div class="name">Người liên hệ<small>${esc(c.contact.name)} · ${esc(c.contact.phone)}</small></div><span class="iconbtn">${ic('edit')}</span></div>
    </div><div class="note" style="margin:0 2px">Dùng chung cho mọi dòng xe. Thông tin công ty, địa chỉ, logo sửa ngay bên dưới.</div>`;
  return h;
}

function editContent(k) {
  const d = db();
  const part = CONTENT_PARTS.find((x) => x[0] === k);
  const [, title, isList, hint] = part;
  const val = d.content[k];
  const text = (lang) => (isList ? (val || []).map((x) => x[lang] || '').join('\n') : (val && val[lang]) || '');
  app.openSheet({
    title,
    render: () => `<div class="card">${hint ? `<div class="note" style="margin-top:0">${esc(hint)}</div>` : ''}
      ${LANG_F.map(([lg, n]) => `<label class="field"><span>${n}${lg === 'vi' ? (isList ? ' (mỗi dòng một ý)' : '') : ' (để trống thì chỉ in tiếng Việt)'}</span><textarea data-lang="${lg}" rows="${isList ? 4 : 5}">${esc(text(lg))}</textarea></label>`).join('')}</div>`,
    footer: () => `<button class="btn ghost" data-act="default">${ic('refresh')}Mặc định</button><button class="btn" data-act="ok">${ic('save')}Lưu</button>`,
    onAct(act) {
      const host = document.getElementById('sheet');
      if (act === 'default') {
        if (!confirm('Đưa nội dung này về mặc định?')) return;
        d.content[k] = seedContent()[k];
      } else if (act === 'ok') {
        const by = {};
        for (const ta of host.querySelectorAll('textarea[data-lang]')) by[ta.dataset.lang] = ta.value;
        if (isList) {
          const vi = by.vi.split('\n').map((x) => x.trim());
          const lines = (lg) => (by[lg] || '').split('\n').map((x) => x.trim());
          d.content[k] = vi.map((x, i) => ({ vi: x, en: lines('en')[i] || '', zh: lines('zh')[i] || '', ko: lines('ko')[i] || '' })).filter((x) => x.vi);
        } else d.content[k] = { vi: by.vi.trim(), en: by.en.trim(), zh: by.zh.trim(), ko: by.ko.trim() };
      } else return;
      store.save();
      app.closeSheet();
      app.render();
      toast('Đã lưu');
    },
  });
}

function editContact() {
  const d = db();
  const c = d.content.contact;
  app.openSheet({
    title: 'Người liên hệ',
    render: () => `<div class="card">
      <label class="field"><span>Họ tên</span><input data-f="name" value="${esc(c.name)}"></label>
      ${LANG_F.map(([lg, n]) => `<label class="field"><span>Chức danh (${n})</span><input data-t="${lg}" value="${esc(c.title[lg] || '')}"></label>`).join('')}
      <label class="field"><span>Điện thoại</span><input data-f="phone" value="${esc(c.phone)}"></label>
      <label class="field"><span>Email</span><input data-f="email" value="${esc(c.email)}"></label>
      <label class="field"><span>Website</span><input data-f="websites" value="${esc(c.websites)}"></label></div>`,
    footer: () => `<button class="btn" data-act="ok">${ic('save')}Lưu</button>`,
    onAct(act) {
      if (act !== 'ok') return;
      const host = document.getElementById('sheet');
      for (const el of host.querySelectorAll('[data-f]')) c[el.dataset.f] = el.value.trim();
      for (const el of host.querySelectorAll('[data-t]')) c.title[el.dataset.t] = el.value.trim();
      store.save();
      app.closeSheet();
      app.render();
      toast('Đã lưu');
    },
  });
}

function render() {
  const sub = store.ui.dataSub === 'dealer' ? 'content' : store.ui.dataSub || 'prices';
  let h = `<div class="subtabs">${[['prices', 'Giá xe'], ['fees', 'Tỉnh, phí'], ['specs', 'Ảnh, thông số'], ['content', 'Nội dung, đại lý'], ['backup', 'Sao lưu']].map(([k, n]) => `<button data-act="sub" data-k="${k}" class="${sub === k ? 'on' : ''}">${n}${k === 'backup' && store.backupDue() ? ' <span class="dot"></span>' : ''}</button>`).join('')}</div>`;
  if (sub === 'prices') h += renderPrices();
  else if (sub === 'fees') h += renderFees();
  else if (sub === 'specs') h += renderSpecs();
  else if (sub === 'content' || sub === 'dealer') h += renderContent() + `<div class="sub2" style="margin:14px 2px 6px">THÔNG TIN ĐẠI LÝ (in trên ảnh báo giá và PDF)</div>` + renderDealers();
  else h += renderBackup();
  return h;
}

function header() {
  return { title: 'Dữ liệu', sub: `${db().versions.length} phiên bản · ${db().provinces.length} tỉnh · App ${APP_VERSION}` };
}

function onAct(act, el) {
  const d = db();
  switch (act) {
    case 'sub':
      store.ui.dataSub = el.dataset.k;
      store.saveUi();
      break;
    case 'lineMove':
      move(d.lines, Number(el.dataset.i), Number(el.dataset.d));
      break;
    case 'lineAdd':
      d.lines.push({ id: uid(), name: 'Dòng xe mới' });
      break;
    case 'lineDel': {
      const l = d.lines.find((x) => x.id === el.dataset.id);
      const n = d.versions.filter((v) => v.lineId === l.id).length;
      if (!confirm(`Xoá dòng ${l.name}${n ? ` và ${n} phiên bản` : ''}?`)) return;
      d.lines = d.lines.filter((x) => x !== l);
      d.versions = d.versions.filter((v) => v.lineId !== l.id);
      break;
    }
    case 'verMove': {
      // đổi chỗ với phiên bản kế bên trong cùng dòng xe
      const v = d.versions.find((x) => x.id === el.dataset.id);
      const same = d.versions.map((x, i) => [x, i]).filter(([x]) => x.lineId === v.lineId);
      const k = same.findIndex(([x]) => x === v);
      const other = same[k + Number(el.dataset.d)];
      if (!other) return;
      const i = same[k][1];
      const j = other[1];
      [d.versions[i], d.versions[j]] = [d.versions[j], d.versions[i]];
      break;
    }
    case 'specEdit':
      return editSpecs(el.dataset.id);
    case 'contentEdit':
      return editContent(el.dataset.k);
    case 'contactEdit':
      return editContact();
    case 'verEdit':
      return editVersion(el.dataset.id);
    case 'verAdd':
      return editVersion(null, el.dataset.line);
    case 'provDup': {
      const p = d.provinces.find((x) => x.id === el.dataset.id);
      d.provinces.push({ ...JSON.parse(JSON.stringify(p)), id: uid(), name: p.name + ' (bản sao)' });
      break;
    }
    case 'provDel': {
      if (d.provinces.length <= 1) return toast('Cần ít nhất 1 tỉnh');
      const p = d.provinces.find((x) => x.id === el.dataset.id);
      if (!confirm(`Xoá tỉnh ${p.name}?`)) return;
      d.provinces = d.provinces.filter((x) => x !== p);
      break;
    }
    case 'grpAdd': {
      const g = el.dataset.g;
      d[g].push(g === 'roadFees' ? { id: uid(), name: 'Nhóm mới', personal: 0, company: 0 } : { id: uid(), name: 'Nhóm mới', nonBiz: 0, biz: 0 });
      break;
    }
    case 'grpDel': {
      const g = el.dataset.g;
      if (d[g].length <= 1) return toast('Cần ít nhất 1 nhóm');
      const used = d.versions.filter((v) => (g === 'roadFees' ? v.roadGroup : v.tndsGroup) === el.dataset.id).length;
      if (!confirm(used ? `Nhóm này đang dùng cho ${used} phiên bản. Vẫn xoá?` : 'Xoá nhóm này?')) return;
      d[g] = d[g].filter((x) => x.id !== el.dataset.id);
      break;
    }
    case 'export':
      exportBackup('manual');
      return;
    case 'backupAuto':
      exportBackup('auto');
      return;
    case 'snapRestore': {
      const at = Number(el.dataset.at);
      if (!confirm('Khôi phục dữ liệu về bản lưu này? Dữ liệu hiện tại sẽ bị thay thế.')) return;
      store.restoreSnapshot(at);
      store.ui.quote = null;
      store.saveUi();
      toast('Đã khôi phục');
      break;
    }
    case 'resetAll':
      if (!confirm('Xoá toàn bộ dữ liệu đã sửa, quay về dữ liệu gốc? Anh nên sao lưu trước.')) return;
      store.reset();
      store.ui.quote = null;
      store.saveUi();
      toast('Đã về dữ liệu gốc');
      break;
    default:
      return;
  }
  store.save();
  app.render();
}

function onChange(bind, el) {
  const d = db();
  const k = el.dataset.k;
  if (bind === 'lineName') {
    const l = d.lines.find((x) => x.id === el.dataset.id);
    l.name = el.value.trim() || l.name;
  } else if (bind === 'prov') {
    const p = d.provinces.find((x) => x.id === el.dataset.id);
    if (k === 'name') p.name = el.value.trim() || p.name;
    else if (k === 'rateCar' || k === 'ratePickup') p[k] = parsePct(el.value);
    else p[k] = vnd(el.value);
  } else if (bind === 'fee') {
    d.fees[k] = el.dataset.pct ? parsePct(el.value) : vnd(el.value);
  } else if (bind === 'bodyRate') {
    d.fees.bodyRate[k] = parsePct(el.value);
  } else if (bind === 'grp') {
    const g = d[el.dataset.g].find((x) => x.id === el.dataset.id);
    g[k] = k === 'name' ? el.value.trim() || g.name : vnd(el.value);
  } else if (bind === 'dealer') {
    d.dealers[el.dataset.id][k] = el.value.trim();
  } else if (bind === 'logo') {
    const file = el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      d.dealers[el.dataset.id].logo = reader.result;
      store.save();
      app.render();
    };
    reader.readAsDataURL(file);
    return;
  } else if (bind === 'import') {
    const file = el.files[0];
    if (!file) return;
    file.text().then((t) => {
      try {
        if (!confirm('Khôi phục sẽ thay toàn bộ dữ liệu hiện tại. Tiếp tục?')) return;
        store.importJson(t);
        store.ui.quote = null;
        store.saveUi();
        toast('Đã khôi phục dữ liệu');
        app.render();
      } catch (e) {
        alert('Không đọc được file: ' + e.message);
      }
    });
    return;
  } else return;
  store.save();
  app.render();
}

export default {
  init(a) {
    app = a;
  },
  header,
  render,
  onAct,
  onChange,
};
