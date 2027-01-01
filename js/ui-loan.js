// Tab Trả góp: dư nợ giảm dần, so sánh ngân hàng, lịch trả từng tháng.
import { store } from './store.js';
import { ic, fm, esc, fnum, parseNum, parseMoney, uid, toast } from './util.js';
import { loanSchedule, versionLabel, resolveLoan, DEFAULT_LOAN_RATIO, DEFAULT_LOAN_YEARS } from './calc.js';
import { computeCurrent, loanState } from './ui-quote.js';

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
  const ls = loanState(); // dùng chung với mục Bảng trả góp ở màn Báo giá
  const L = resolveLoan(inp.price, ls);
  const ratio = L.ratio;
  const amount = L.amount;
  const years = L.years;
  const months = years * 12;
  const bank = d.banks.find((b) => b.id === ls.bankId) || d.banks[0];
  const inUnit = (bind, val, ph, unit, dis) => `<div class="inunit ${dis ? 'dis' : ''}"><input class="num" inputmode="decimal" data-bind="${bind}" value="${val}" placeholder="${ph}" ${dis ? 'disabled' : ''}><span>${unit}</span></div>`;

  let h = `<div class="card"><div class="label">${ic('car')}Giá xe</div>
    <div class="seg"><button data-act="src" data-v="quote" class="${s.source === 'quote' ? 'on' : ''}">Theo báo giá</button><button data-act="src" data-v="manual" class="${s.source === 'manual' ? 'on' : ''}">Nhập tay</button></div>`;
  if (s.source === 'quote') h += `<div class="row"><span>${esc(inp.label)}</span></div><div class="row"><span>Giá xe sau giảm</span><span class="v">${fm(inp.price)}</span></div>`;
  else h += `<div class="row"><span>Giá xe sau giảm</span><input class="inp" inputmode="decimal" data-money data-bind="price" value="${fm(s.price)}"></div><div class="row"><span>Tổng lăn bánh</span><input class="inp" inputmode="decimal" data-money data-bind="total" value="${fm(s.total)}"></div>`;
  h += `<div class="paycard" style="padding:0;background:none"><div class="g2l"><div><div class="sub2">Tỷ lệ vay</div>${L.manualAmount ? inUnit('loanRatio', '', '≈ ' + fnum(Math.round(ratio * 10) / 10), '%', true) : inUnit('loanRatio', ls.ratio || '', DEFAULT_LOAN_RATIO, '%')}</div>
    <div><div class="sub2">Hoặc số tiền vay</div><div class="inunit ${L.manualAmount ? 'on' : ''}"><input class="num" inputmode="decimal" data-money data-bind="loanAmt" value="${ls.amount ? fm(ls.amount) : ''}" placeholder="${fm(amount)}">${ls.amount ? `<button class="x" data-act="loanAmtClear">${ic('close')}</button>` : ''}</div></div></div>
    <div class="note">${L.manualAmount ? '<b style="color:#2563c9">Đang tính theo số tiền vay</b> · bấm ✕ để tính lại theo tỷ lệ' : 'Tỷ lệ tính trên giá xe sau giảm'}</div>
    <div class="sub2">Thời hạn vay</div><div style="width:48%">${inUnit('loanYears', ls.years || '', DEFAULT_LOAN_YEARS, 'năm')}</div>
    <div class="note">Tỷ lệ, số tiền, thời hạn và ngân hàng dùng chung với mục Bảng trả góp ở màn Báo giá.</div></div></div>`;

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
      <div class="hl"><small>Số tiền vay (${L.manualAmount ? "≈ " : ""}${fnum(Math.round(ratio * 10) / 10)}%)</small><b>${fm(amount)}</b></div>
      <div class="hl"><small>Khách cần chuẩn bị</small><b>${fm(inp.total - amount)}</b></div>
      <div><small>Tháng đầu</small><b>${fm(sc.first)}</b></div>
      <div><small>Tháng ${bank.promoMonths + 1} (hết ưu đãi)</small><b>${sc.afterPromo ? fm(sc.afterPromo) : '-'}</b></div>
      <div><small>Tháng cuối</small><b>${fm(sc.last)}</b></div>
      <div><small>Tổng lãi ${years} năm</small><b>${fm(sc.totalInterest)}</b></div></div>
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
    case 'loanAmtClear':
      loanState().amount = null;
      break;
    case 'bank':
      loanState().bankId = el.dataset.id;
      break;
    case 'addBank': {
      const b = { id: uid(), name: `Ngân hàng ${d.banks.length + 1}`, promoRate: 0, promoMonths: 12, afterRate: 0 };
      d.banks.push(b);
      loanState().bankId = b.id;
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
  else if (bind === 'loanRatio') {
    const n = parseNum(el.value);
    loanState().ratio = n > 0 && n <= 100 ? n : null;
    loanState().amount = null;
  } else if (bind === 'loanAmt') {
    const n = parseMoney(el.value);
    loanState().amount = n > 0 ? n : null;
  } else if (bind === 'loanYears') {
    const n = Math.round(parseNum(el.value));
    loanState().years = n >= 1 && n <= 10 ? n : null;
  }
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
