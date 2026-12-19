// Tab Trả góp: dư nợ giảm dần, so sánh ngân hàng, lịch trả từng tháng.
import { store } from './store.js';
import { ic, fm, esc, fnum, parseNum, parseMoney, uid, toast } from './util.js';
import { loanSchedule, loanAmount, versionLabel } from './calc.js';
import { computeCurrent } from './ui-quote.js';

let app;
const db = () => store.db;

function st() {
  if (!store.ui.loan) store.ui.loan = { source: 'quote', price: 0, total: 0, ratio: 70, customRatio: 50, years: 5, bankId: null, showSchedule: false };
  return store.ui.loan;
}

function inputs() {
  const s = st();
  if (s.source === 'quote') {
    const r = computeCurrent();
    return { price: r.carPrice, total: r.total, label: `${versionLabel(db(), r.version)} · lăn bánh ${fm(r.total)}` };
  }
  return { price: s.price, total: s.total || s.price, label: 'Nhập tay' };
}

function render() {
  const d = db();
  const s = st();
  const inp = inputs();
  const ratio = s.ratio === 'custom' ? s.customRatio : s.ratio;
  const amount = loanAmount(inp.price, ratio / 100);
  const months = s.years * 12;
  const bank = d.banks.find((b) => b.id === s.bankId) || d.banks[0];

  let h = `<div class="card"><div class="label">${ic('car')}Giá xe</div>
    <div class="seg"><button data-act="src" data-v="quote" class="${s.source === 'quote' ? 'on' : ''}">Theo báo giá</button><button data-act="src" data-v="manual" class="${s.source === 'manual' ? 'on' : ''}">Nhập tay</button></div>`;
  if (s.source === 'quote') h += `<div class="row"><span>${esc(inp.label)}</span></div><div class="row"><span>Giá xe sau giảm</span><span class="v">${fm(inp.price)}</span></div>`;
  else h += `<div class="row"><span>Giá xe sau giảm</span><input class="inp" inputmode="numeric" data-bind="price" value="${fm(s.price)}"></div><div class="row"><span>Tổng lăn bánh</span><input class="inp" inputmode="numeric" data-bind="total" value="${fm(s.total)}"></div>`;
  h += `<div class="sub2">Tỷ lệ vay</div><div class="seg">${[60, 70, 80].map((x) => `<button data-act="ratio" data-v="${x}" class="${s.ratio === x ? 'on' : ''}">${x}%</button>`).join('')}<button data-act="ratio" data-v="custom" class="${s.ratio === 'custom' ? 'on' : ''}">Khác</button></div>
    ${s.ratio === 'custom' ? `<div class="row"><span>Tỷ lệ khác</span><span style="display:flex;align-items:center;gap:4px"><input class="num" inputmode="decimal" data-bind="customRatio" value="${fnum(s.customRatio)}"><span class="unit">%</span></span></div>` : ''}
    <div class="sub2">Thời hạn</div><div class="seg">${[3, 4, 5, 6, 7].map((y) => `<button data-act="years" data-v="${y}" class="${s.years === y ? 'on' : ''}">${y} năm</button>`).join('')}</div></div>`;

  // ngân hàng
  h += `<div class="card"><div class="label">${ic('bank')}Ngân hàng<span class="r"><button class="add" style="padding:0" data-act="addBank">${ic('plus')}Thêm</button></span></div>`;
  for (const b of d.banks) {
    const on = bank && b.id === bank.id;
    h += `<div class="item" style="flex-wrap:wrap"><button data-act="bank" data-id="${b.id}"><span class="box ${on ? 'on' : ''}">${on ? ic('check') : ''}</span></button>
      <input class="num wide" style="flex:1;width:auto" data-bind="bankName" data-id="${b.id}" value="${esc(b.name)}">
      <button class="iconbtn red" data-act="delBank" data-id="${b.id}">${ic('trash')}</button>
      <div style="width:100%;display:flex;gap:6px;align-items:center;font-size:12px;color:#6b7280;padding-left:31px">
        Ưu đãi <input class="num" style="width:54px" inputmode="decimal" data-bind="promoRate" data-id="${b.id}" value="${fnum(b.promoRate)}">%
        <input class="num" style="width:44px" inputmode="numeric" data-bind="promoMonths" data-id="${b.id}" value="${b.promoMonths}">th, sau
        <input class="num" style="width:54px" inputmode="decimal" data-bind="afterRate" data-id="${b.id}" value="${fnum(b.afterRate)}">%</div></div>`;
  }
  h += `</div>`;

  if (bank) {
    const sc = loanSchedule({ principal: amount, months, promoRate: bank.promoRate, promoMonths: bank.promoMonths, afterRate: bank.afterRate });
    h += `<div class="card"><div class="label">${ic('wallet')}Kết quả · ${esc(bank.name)}</div><div class="res">
      <div class="hl"><small>Số tiền vay (${fnum(ratio)}%)</small><b>${fm(amount)}</b></div>
      <div class="hl"><small>Khách cần chuẩn bị</small><b>${fm(inp.total - amount)}</b></div>
      <div><small>Tháng đầu</small><b>${fm(sc.first)}</b></div>
      <div><small>Tháng ${bank.promoMonths + 1} (hết ưu đãi)</small><b>${sc.afterPromo ? fm(sc.afterPromo) : '-'}</b></div>
      <div><small>Tháng cuối</small><b>${fm(sc.last)}</b></div>
      <div><small>Tổng lãi ${s.years} năm</small><b>${fm(sc.totalInterest)}</b></div></div>
      ${!bank.promoRate && !bank.afterRate ? `<div class="note" style="color:#a86b00">Anh nhập lãi suất của ngân hàng ở trên.</div>` : ''}
      <button class="add" data-act="schedule">${ic(s.showSchedule ? 'up' : 'down')}${s.showSchedule ? 'Ẩn' : 'Xem'} lịch trả từng tháng</button>
      ${s.showSchedule ? `<table class="dt" style="margin-top:6px"><tr><th>Tháng</th><th>Gốc</th><th>Lãi</th><th>Tổng trả</th><th>Dư nợ</th></tr>${sc.rows.map((r) => `<tr><td>${r.month}</td><td>${fm(r.principal)}</td><td>${fm(r.interest)}</td><td><b>${fm(r.pay)}</b></td><td>${fm(r.remaining)}</td></tr>`).join('')}</table>` : ''}
    </div>`;
  }

  if (d.banks.length > 1) {
    h += `<div class="card"><div class="label">${ic('list')}So sánh ngân hàng</div><table class="dt"><tr><th>Ngân hàng</th><th>Tháng đầu</th><th>Hết ưu đãi</th><th>Tổng lãi</th></tr>${d.banks.map((b) => {
      const sc = loanSchedule({ principal: amount, months, promoRate: b.promoRate, promoMonths: b.promoMonths, afterRate: b.afterRate });
      return `<tr><td>${esc(b.name)}</td><td>${fm(sc.first)}</td><td>${sc.afterPromo ? fm(sc.afterPromo) : '-'}</td><td>${fm(sc.totalInterest)}</td></tr>`;
    }).join('')}</table></div>`;
  }
  return h;
}

function header() {
  return { title: 'Trả góp', sub: 'Dư nợ giảm dần' };
}

function onAct(act, el) {
  const d = db();
  const s = st();
  switch (act) {
    case 'src':
      s.source = el.dataset.v;
      if (s.source === 'manual' && !s.price) {
        const r = computeCurrent();
        s.price = r.carPrice;
        s.total = r.total;
      }
      break;
    case 'ratio':
      s.ratio = el.dataset.v === 'custom' ? 'custom' : Number(el.dataset.v);
      break;
    case 'years':
      s.years = Number(el.dataset.v);
      break;
    case 'bank':
      s.bankId = el.dataset.id;
      break;
    case 'addBank': {
      const b = { id: uid(), name: `Ngân hàng ${d.banks.length + 1}`, promoRate: 0, promoMonths: 12, afterRate: 0 };
      d.banks.push(b);
      s.bankId = b.id;
      store.save();
      break;
    }
    case 'delBank': {
      if (d.banks.length <= 1) return toast('Cần giữ ít nhất 1 ngân hàng');
      const b = d.banks.find((x) => x.id === el.dataset.id);
      if (!confirm(`Xoá ${b.name}?`)) return;
      d.banks = d.banks.filter((x) => x !== b);
      store.save();
      break;
    }
    case 'schedule':
      s.showSchedule = !s.showSchedule;
      break;
    default:
      return;
  }
  store.saveUi();
  app.render();
}

function onChange(bind, el) {
  const d = db();
  const s = st();
  const b = el.dataset.id ? d.banks.find((x) => x.id === el.dataset.id) : null;
  if (bind === 'price') s.price = parseMoney(el.value);
  else if (bind === 'total') s.total = parseMoney(el.value);
  else if (bind === 'customRatio') s.customRatio = Math.min(100, Math.max(0, parseNum(el.value)));
  else if (b && bind === 'bankName') b.name = el.value.trim() || b.name;
  else if (b && bind === 'promoRate') b.promoRate = parseNum(el.value);
  else if (b && bind === 'promoMonths') b.promoMonths = Math.max(0, Math.round(parseNum(el.value)));
  else if (b && bind === 'afterRate') b.afterRate = parseNum(el.value);
  else return;
  store.save();
  store.saveUi();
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
