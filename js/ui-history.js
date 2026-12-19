// Tab Lịch sử: các báo giá đã xuất. Chạm để mở lại, sửa và xuất lại.
import { store } from './store.js';
import { ic, fm, esc, dmy } from './util.js';
import { loadQuote } from './ui-quote.js';

let app;
const db = () => store.db;

function render() {
  const d = db();
  const qtext = (store.ui.histSearch || '').toLowerCase();
  const list = d.history.filter((h) => !qtext || `${h.number} ${h.label} ${h.province}`.toLowerCase().includes(qtext));
  let h = `<div class="card" style="padding:8px 10px"><input class="num wide" style="border:0;font-size:15px" placeholder="Tìm theo số báo giá, tên xe..." data-bind="search" value="${esc(store.ui.histSearch || '')}"></div>`;
  if (!list.length) return h + `<div class="empty">${d.history.length ? 'Không tìm thấy' : 'Chưa có báo giá nào. Báo giá được lưu ở đây mỗi khi anh xuất ảnh.'}</div>`;
  let lastDate = '';
  h += '<div class="card">';
  for (const x of list) {
    if (x.date !== lastDate) {
      h += `<div class="sub2" style="margin-top:${lastDate ? 10 : 2}px">${dmy(x.date)}</div>`;
      lastDate = x.date;
    }
    h += `<div class="hist"><div class="body" data-act="open" data-id="${x.id}"><div class="t">${esc(x.label)}</div><div class="c">${esc(x.number)} · ${esc(x.color)} · ${x.owner === 'company' ? 'Công ty' : 'Cá nhân'} · ${esc(x.province)} · giảm ${fm(x.discount)}</div></div>
      <div class="v" data-act="open" data-id="${x.id}">${fm(x.total)}</div><button class="iconbtn red" data-act="del" data-id="${x.id}">${ic('trash')}</button></div>`;
  }
  return h + '</div>';
}

function onAct(act, el) {
  const d = db();
  const x = d.history.find((h) => h.id === el.dataset.id);
  if (!x) return;
  if (act === 'open') {
    loadQuote(x.q);
    app.go('quote');
  } else if (act === 'del') {
    if (!confirm(`Xoá báo giá ${x.number}?`)) return;
    d.history = d.history.filter((h) => h !== x);
    store.save();
    app.render();
  }
}

function onChange(bind, el) {
  if (bind === 'search') {
    store.ui.histSearch = el.value;
    app.render();
  }
}

export default {
  init(a) {
    app = a;
  },
  header: () => ({ title: 'Lịch sử báo giá', sub: `${db().history.length} báo giá đã xuất` }),
  render,
  onAct,
  onChange,
};
