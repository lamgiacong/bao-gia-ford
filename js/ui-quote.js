// Màn hình Báo giá nhanh.
import { store } from './store.js';
import { ic, fm, ftr, esc, parseMoney, pct, parsePct, fnum, dm, dmy, todayISO, uid, toast } from './util.js';
import { computeQuote, findVersion, versionLabel, currentPolicy, defaultBodyRate, loanSchedule, bodyYear, resolveLoan, payPlan, DEFAULT_DEPOSIT, DEFAULT_LOAN_RATIO, DEFAULT_LOAN_YEARS } from './calc.js';
import { LANGS } from './i18n.js';
import { renderQuote } from './quote-render.js';
import { renderBlob, shareBlob } from './export.js';
import { bossBlocks, paginate, pagesToPdf, PAGE_W } from './boss.js';

const MAX_CARS = 4;
const DEFAULT_COMPANY = 'QUÝ KHÁCH HÀNG';

let app;
const db = () => store.db;

function newQuote(versionId) {
  const d = db();
  const v = findVersion(d, versionId) || d.versions[0];
  const prev = store.ui.quote || {};
  const q = {
    versionId: v.id,
    colorIdx: 0,
    owner: prev.owner || 'personal',
    biz: false,
    provinceId: prev.provinceId || d.provinces[0].id,
    usePolicy: true,
    discount: 0,
    giftOn: {},
    extraGifts: [],
    showGifts: prev.showGifts ?? true,
    body: { show: false, rate: defaultBodyRate(d, v), years: 1, gift: false },
    roadYears: 1,
    tndsYears: 1,
    serviceOn: {},
    showServices: prev.showServices ?? true,
    lang: prev.lang || 'vi',
    dealer: prev.dealer || 'bn',
    validDays: prev.validDays ?? 3,
    showValid: prev.showValid ?? true,
    showContact: prev.showContact ?? true,
    payPlan: false,
    loanOn: false,
    boss: false,
    company: DEFAULT_COMPANY,
    extraCars: [], // xe thêm vào báo giá trình sếp: { id, versionId, colorIdx, usePolicy, discount }
    loan: { ratio: null, amount: null, years: null, bankId: (prev.loan && prev.loan.bankId) || (d.banks[0] && d.banks[0].id) },
    pay: { deposit: null, depositPaid: true, extras: [], car: null, other: null },
    keepCompare: false,
  };
  resetGifts(q);
  for (const s of d.services) q.serviceOn[s.id] = s.defaultOn;
  // xe mới: đúng chính sách chỉ lấy số tiền giảm; quà chỉ tích những mục cài "Tự tích khi tạo báo giá mới"
  const pol = currentPolicy(d, v.id);
  if (pol) q.discount = pol.discount;
  return q;
}

function resetGifts(q) {
  q.giftOn = {};
  q.extraGifts = [];
  for (const g of db().gifts) q.giftOn[g.id] = g.defaultOn;
  q.body.gift = false;
}

function tagToGift(tag) {
  const d = db();
  const m = tag.match(/^PK\s*([\d,.]+)\s*tr$/i);
  if (m) {
    const n = m[1];
    const vnd = `${n} triệu`;
    return { id: 'x_' + tag, name: `Gói phụ kiện ${vnd}`, price: 0, on: true, tr: { en: `Accessory package worth ${n} million VND`, zh: `价值${n}百万越南盾配件包`, ko: `${n}백만 동 상당 액세서리 패키지` } };
  }
  const known = d.tagNames && d.tagNames[tag];
  return { id: 'x_' + tag, name: known ? known.name : tag, tr: known ? known.tr : {}, price: 0, on: true };
}

function applyPolicy(q) {
  const d = db();
  const pol = currentPolicy(d, q.versionId);
  if (!pol || !q.usePolicy) return;
  q.discount = pol.discount;
  for (const tag of pol.tags || []) {
    if (tag === 'BHTV') {
      q.body.show = true;
      q.body.gift = true;
    } else if (d.tagMap[tag]) {
      for (const id of d.tagMap[tag]) q.giftOn[id] = true;
    } else if (!q.extraGifts.some((g) => g.id === 'x_' + tag)) {
      q.extraGifts.push(tagToGift(tag));
    }
  }
}

function q() {
  if (!store.ui.quote || !findVersion(db(), store.ui.quote.versionId)) store.ui.quote = newQuote(db().versions[0].id);
  if (store.ui.quote.showContact === undefined) store.ui.quote.showContact = true;
  return store.ui.quote;
}
function save() {
  store.saveUi();
}

function visibleGifts(qq, version) {
  return db().gifts.filter((g) => !g.types || !g.types.length || g.types.includes(version.type));
}

// Quà theo thứ tự anh sắp xếp (db.giftOrder), gồm quà trong danh sách và quà thêm theo chính sách
function giftList(qq, version) {
  const ord = db().giftOrder || [];
  const all = [
    ...qq.extraGifts.map((g) => ({ id: g.id, x: true, g, on: !!g.on })),
    ...visibleGifts(qq, version).map((g) => ({ id: g.id, x: false, g, on: !!qq.giftOn[g.id] })),
  ];
  const at = (id) => {
    const i = ord.indexOf(id);
    return i < 0 ? 1e6 : i;
  };
  return all.map((e, i) => ({ ...e, i })).sort((a, b) => at(a.id) - at(b.id) || a.i - b.i);
}
const onGiftsOf = (qq, v) => giftList(qq, v).filter((e) => e.on).map((e) => (e.x ? e.g : { ...e.g, on: true }));

// Id các quà thuộc chính sách đang áp dụng (để gắn nhãn "Theo CS")
function policyGiftIds(qq) {
  const d = db();
  const pol = currentPolicy(d, qq.versionId);
  const set = new Set();
  if (!pol || !qq.usePolicy) return set;
  for (const tag of pol.tags || []) {
    if (d.tagMap[tag]) d.tagMap[tag].forEach((id) => set.add(id));
    else set.add('x_' + tag);
  }
  return set;
}

// Đầu vào cho calc: danh sách quà, dịch vụ đã tích (ẩn thì bỏ)
function quoteInput(qq) {
  const v = findVersion(db(), qq.versionId);
  const gifts = qq.showGifts
    ? onGiftsOf(qq, v)
    : [];
  const services = qq.showServices ? db().services.filter((s) => qq.serviceOn[s.id]).map((s) => ({ ...s, on: true })) : [];
  return { ...qq, gifts, services };
}

// Xe thêm trong báo giá trình sếp: dùng chung các lựa chọn của báo giá chính,
// chỉ khác xe, màu, giảm giá; quà lấy theo các mục đã tích (lọc theo loại xe)
function extraInput(qq, ex) {
  const d = db();
  const v = findVersion(d, ex.versionId);
  if (!v) return null;
  const pol = currentPolicy(d, v.id);
  const discount = ex.usePolicy ? (pol ? pol.discount : 0) : ex.discount;
  const gifts = qq.showGifts
    ? onGiftsOf(qq, v)
    : [];
  const base = quoteInput(qq);
  return { ...base, versionId: v.id, colorIdx: Math.min(ex.colorIdx || 0, v.colors.length - 1), discount, gifts, body: { ...qq.body, rate: defaultBodyRate(d, v) } };
}

export function bossCars(qq = q()) {
  const d = db();
  const main = quoteInput(qq);
  const cars = [{ q: main, r: computeQuote(d, main) }];
  for (const ex of qq.extraCars || []) {
    const inp = extraInput(qq, ex);
    if (inp) cars.push({ q: inp, r: computeQuote(d, inp), ex });
  }
  return cars;
}

// Cài đặt vay dùng chung cho màn Báo giá và tab Trả góp: { ratio, amount, years, bankId }
export function loanState() {
  const qq = q();
  if (!qq.loan) qq.loan = { ratio: null, amount: null, years: null, bankId: db().banks[0] && db().banks[0].id };
  if (!db().banks.some((b) => b.id === qq.loan.bankId)) qq.loan.bankId = db().banks[0] && db().banks[0].id;
  return qq.loan;
}

export function computeCurrent() {
  const qq = q();
  return computeQuote(db(), quoteInput(qq));
}

function loanInfo(qq, r) {
  if (!qq.loanOn) return null;
  const bank = db().banks.find((b) => b.id === qq.loan.bankId) || db().banks[0];
  if (!bank) return null;
  const L = resolveLoan(r.carPrice, qq.loan);
  const s = loanSchedule({ principal: L.amount, months: L.years * 12, promoRate: bank.promoRate, promoMonths: bank.promoMonths, afterRate: bank.afterRate });
  return { ...L, promoRate: bank.promoRate, promoMonths: bank.promoMonths, afterRate: bank.afterRate, first: s.first, afterPromo: s.afterPromo, last: s.last, bank };
}

function payState(qq) {
  if (!qq.pay) qq.pay = { deposit: null, depositPaid: false, extras: [], car: null };
  return qq.pay;
}

function payInfo(qq, r) {
  if (!qq.payPlan) return null;
  const li = loanInfo(qq, r);
  return payPlan(r, li ? li.amount : 0, payState(qq));
}

const seg = (bind, items, cur) =>
  `<div class="seg">${items.map(([val, label, small]) => `<button data-act="set" data-k="${bind}" data-v="${esc(val)}" class="${String(cur) === String(val) ? 'on' : ''}">${label}${small ? `<small>${small}</small>` : ''}</button>`).join('')}</div>`;
const box = (on) => `<span class="box ${on ? 'on' : ''}">${on ? ic('check') : ''}</span>`;
const toggle = (act, on, extra = '') => `<button class="toggle ${on ? 'on' : ''}" data-act="${act}" ${extra} aria-pressed="${on}"></button>`;
const eye = (act, on) => `<span class="eye ${on ? '' : 'off'}" data-act="${act}">${ic(on ? 'eye' : 'eyeoff')}${on ? 'Hiện' : 'Ẩn'}</span>`;
const stepper = (k, val, unit) => `<div class="stepper"><button data-act="step" data-k="${k}" data-d="-1">−</button><b>${fnum(val)}</b><button data-act="step" data-k="${k}" data-d="1">+</button></div><span class="unit">${unit}</span>`;

function acc(id, icon, title, small, right, body) {
  const open = store.ui.openAcc === id;
  return `<div class="acc ${open ? 'open' : ''}"><div class="h" data-act="acc" data-id="${id}">${ic(icon)}<div class="tt"><b>${title}</b><small>${small}</small></div>${right || ''}<span class="chev">${ic('chev')}</span></div><div class="b">${open ? body() : ''}</div></div>`;
}

function render() {
  const d = db();
  const qq = q();
  const v = findVersion(d, qq.versionId);
  const r = computeQuote(d, quoteInput(qq));
  const pol = currentPolicy(d, v.id);

  // chọn xe
  const opts = d.lines
    .map((l) => {
      const vs = d.versions.filter((x) => x.lineId === l.id);
      if (!vs.length) return '';
      return `<optgroup label="${esc(l.name)}">${vs.map((x) => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${esc(l.name)} · ${esc(x.name)}</option>`).join('')}</optgroup>`;
    })
    .join('');
  let h = `<div class="card">
    <div class="selwrap">${ic('car')}<select data-bind="version">${opts}</select><span class="chev">${ic('chev')}</span></div>
    ${v.colors.length > 1 ? `<div class="r2">${seg('colorIdx', v.colors.map((c, i) => [i, esc(c.name), ftr(c.price)]), qq.colorIdx)}</div>` : `<div class="note" style="margin-top:6px">${esc(v.colors[0].name)} · ${fm(v.colors[0].price)}</div>`}
    <div class="r2">${seg('owner', [['personal', 'Cá nhân'], ['company', 'Công ty']], qq.owner)}${seg('biz', [['0', 'Không KD'], ['1', 'Kinh doanh']], qq.biz ? '1' : '0')}</div>
    <div class="r2">${seg('provinceId', d.provinces.map((p) => [p.id, esc(p.name)]), qq.provinceId)}</div>
  </div>`;

  // chính sách + giảm giá
  const polTxt = pol ? `Giảm ${ftr(pol.discount)}${pol.tags && pol.tags.length ? ' · ' + esc(pol.tags.join(', ')) : ''}` : 'Chưa có chính sách cho xe này';
  let priv = '';
  if (pol) {
    const left = pol.discount - r.discount;
    priv = `<div class="private ${left < 0 ? 'bad' : ''}">${ic('lock')}Chỉ anh thấy: tối đa ${fm(pol.discount)} · ${left >= 0 ? 'còn dư ' + fm(left) : 'vượt ' + fm(-left)} · CS ${dm(pol.date)}</div>`;
  }
  h += `<div class="card"><div class="pol"><button data-act="usePolicy" class="box ${qq.usePolicy ? 'on' : ''}">${qq.usePolicy ? ic('check') : ''}</button>
    <div class="t" data-act="usePolicy"><b>Đúng chính sách</b><br><span>${polTxt}</span></div>
    <input class="inp" inputmode="decimal" data-money data-bind="discount" value="${fm(r.discount)}" ${qq.usePolicy ? 'readonly' : ''} aria-label="Giảm giá"></div>${priv}</div>`;

  // quà tặng
  const glist = giftList(qq, v);
  const onGifts = glist.filter((e) => e.on).map((e) => e.g);
  const sorting = store.ui.giftSort && store.ui.openAcc === 'gifts';
  const polIds = policyGiftIds(qq);
  const giftSmall = onGifts.length ? `${onGifts.length} mục${r.C ? ' · ' + fm(r.C) : ' tặng'} · ${onGifts.map((g) => g.name.toLowerCase()).join(', ')}` : 'Chưa chọn quà';
  const sortBtn = store.ui.openAcc === 'gifts' ? `<span class="srt ${sorting ? 'on' : ''}" data-act="giftSort">${sorting ? 'Xong' : '⇅ Sắp xếp'}</span>` : '';
  h += acc('gifts', 'gift', 'Quà tặng, phụ kiện', esc(giftSmall), sortBtn + eye('showGifts', qq.showGifts), () => {
    let b = '';
    glist.forEach((e, i) => {
      const g = e.g;
      const act = e.x ? 'extraGift' : 'gift';
      const tag = polIds.has(g.id) ? '<span class="cst">Theo CS</span>' : '';
      const right = sorting
        ? `<span class="mv"><button data-act="giftMv" data-id="${esc(g.id)}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>▲</button><button data-act="giftMv" data-id="${esc(g.id)}" data-dir="1" ${i === glist.length - 1 ? 'disabled' : ''}>▼</button></span>`
        : `<span class="val ${g.price ? '' : 'gift'}">${g.price ? fm(g.price) : 'Tặng'}</span>${e.x ? '' : `<button class="iconbtn" data-act="editItem" data-kind="gifts" data-id="${g.id}">${ic('edit')}</button>`}`;
      b += `<div class="item">${sorting ? '<span class="hdl">≡</span>' : ''}<button data-act="${act}" data-id="${esc(g.id)}">${box(e.on)}</button><div class="name" data-act="${act}" data-id="${esc(g.id)}">${esc(g.name)}${tag}</div>${right}</div>`;
    });
    return b + (sorting ? '' : `<button class="add" data-act="editItem" data-kind="gifts">${ic('plus')}Thêm quà, phụ kiện</button>`);
  });

  // bảo hiểm thân vỏ
  const by = bodyYear(d, v, r.carPrice, r.bodyRate);
  const bodySmall = `${qq.body.years} năm · ${pct(r.bodyRate)} · ${qq.body.gift ? 'Tặng' : fm(r.bodyFee)}${v.type === 'car' && by === d.fees.bodyMinCar ? ' (mức tối thiểu)' : ''}`;
  h += acc('body', 'umbrella', 'Bảo hiểm thân vỏ', bodySmall, eye('bodyShow', qq.body.show), () => `
    <div class="row"><span>Tỷ lệ phí</span><input class="num" inputmode="decimal" data-bind="bodyRate" value="${fnum(Math.round(r.bodyRate * 10000) / 100)}"><span class="unit">%</span></div>
    <div class="row"><span>Số năm</span><span style="display:flex;align-items:center;gap:6px">${stepper('bodyYears', qq.body.years, 'năm')}</span></div>
    <div class="row"><span>Phí 1 năm</span><span class="v">${fm(by)}</span></div>
    ${v.type === 'car' ? `<div class="note">Xe con tối thiểu ${fm(d.fees.bodyMinCar)}/năm.</div>` : ''}
    <div class="row"><span>Tặng theo chính sách (in chữ "Tặng")</span>${toggle('bodyGift', qq.body.gift)}</div>`);

  // đường bộ, TNDS
  h += acc('fees', 'shield', 'Phí đường bộ, TNDS', `Đường bộ ${fnum(qq.roadYears)} năm · TNDS ${qq.tndsYears} năm`, '', () => `
    <div class="row"><span>Phí đường bộ<small style="display:block;color:#8a919e;font-size:11.5px">${fm(r.road)}</small></span><span style="display:flex;align-items:center;gap:6px">${stepper('roadYears', qq.roadYears, 'năm')}</span></div>
    <div class="row"><span>Bảo hiểm TNDS<small style="display:block;color:#8a919e;font-size:11.5px">${fm(r.tnds)}</small></span><span style="display:flex;align-items:center;gap:6px">${stepper('tndsYears', qq.tndsYears, 'năm')}</span></div>
    <div class="note">Đường bộ bước 0,5 năm. TNDS và thân vỏ theo năm chẵn. Mức phí sửa ở Dữ liệu › Tỉnh, phí.</div>`);

  // dịch vụ
  const svs = d.services.filter((s) => qq.serviceOn[s.id]);
  h += acc('services', 'clipboard', 'Dịch vụ đăng ký, đăng kiểm', `${svs.length} hạng mục · ${fm(r.D)}`, eye('showServices', qq.showServices), () => {
    let b = d.services
      .map((s) => `<div class="item"><button data-act="service" data-id="${s.id}">${box(qq.serviceOn[s.id])}</button><div class="name" data-act="service" data-id="${s.id}">${esc(s.name)}</div><span class="val">${s.price ? fm(s.price) : '-'}</span><button class="iconbtn" data-act="editItem" data-kind="services" data-id="${s.id}">${ic('edit')}</button></div>`)
      .join('');
    return b + `<button class="add" data-act="editItem" data-kind="services">${ic('plus')}Thêm dịch vụ</button>`;
  });

  // tuỳ chọn ảnh
  const dealer = d.dealers[qq.dealer];
  const optSmall = `${LANGS.find((l) => l.id === qq.lang).label} · ${dealer.label}${qq.showValid ? ` · Hiệu lực ${qq.validDays} ngày` : ''}${qq.payPlan ? ' · Kế hoạch TT' : ''}${qq.loanOn ? ' · Trả góp' : ''}`;
  h += acc('opts', 'settings', 'Tuỳ chọn ảnh báo giá', esc(optSmall), '', () => {
    let b = `<div class="sub2">Ngôn ngữ</div>${seg('lang', LANGS.map((l) => [l.id, l.label]), qq.lang)}
      <div class="sub2">Đứng tên</div>${seg('dealer', Object.entries(d.dealers).map(([k, x]) => [k, esc(x.label)]), qq.dealer)}
      <div class="row" style="margin-top:6px"><span>Hiệu lực báo giá</span><span style="display:flex;align-items:center;gap:6px">${qq.showValid ? `<input class="num" style="width:52px" inputmode="numeric" data-bind="validDays" value="${qq.validDays}"><span class="unit">ngày</span>` : ''}${toggle('toggle', qq.showValid, 'data-k="showValid"')}</span></div>
      <div class="row"><span>Hotline, website<small style="display:block;color:#8a919e;font-size:12px">Hiện ở chân ảnh báo giá gửi khách</small></span>${toggle('toggle', qq.showContact, 'data-k="showContact"')}</div>
      <div class="row"><span>Giữ để so sánh<small style="display:block;color:#8a919e;font-size:12px">Đổi xe vẫn giữ nguyên các lựa chọn đang có</small></span>${toggle('toggle', qq.keepCompare, 'data-k="keepCompare"')}</div>
      <div class="row"><span>Kế hoạch thanh toán</span>${toggle('toggle', qq.payPlan, 'data-k="payPlan"')}</div>
      <div class="row"><span>Bảng trả góp</span>${toggle('toggle', qq.loanOn, 'data-k="loanOn"')}</div>
      <div class="row"><span><b>Gửi trình sếp</b><small style="display:block;color:#8a919e;font-size:12px">Xuất file PDF theo mẫu báo giá công ty</small></span>${toggle('toggle', qq.boss, 'data-k="boss"')}</div>`;
    if (qq.boss) {
      const cars = bossCars(qq);
      b += `<div class="bossbox"><div class="sub2" style="margin-top:2px">Kính gửi (tên công ty)</div>
        <input class="num wide" style="font-weight:700;font-size:16px;padding:8px 10px" data-bind="company" value="${esc(qq.company || '')}" placeholder="${DEFAULT_COMPANY}">
        <div class="sub2">Xe trong báo giá</div>
        ${cars.map((c, i) => `<div class="car-row"><span class="no">${i + 1}</span><div class="nm">${esc(versionLabel(d, c.r.version))}${c.r.premiumColor ? ' · ' + esc(c.r.color.name) : ''}<small>Giảm ${fm(c.r.discount)} · lăn bánh ${fm(c.r.total)}${i === 0 ? ' · xe đang chọn ở trên' : ''}</small></div>${i > 0 ? `<button class="iconbtn blue" data-act="editCar" data-id="${c.ex.id}">${ic('edit')}</button><button class="iconbtn red" data-act="delCar" data-id="${c.ex.id}">${ic('trash')}</button>` : ''}</div>`).join('')}
        ${cars.length < MAX_CARS ? `<button class="add" data-act="editCar">${ic('plus')}Thêm xe khác vào báo giá</button>` : `<div class="note">Tối đa ${MAX_CARS} xe trong một báo giá.</div>`}
        <div class="note">Các xe dùng chung lựa chọn ở trên: cá nhân/công ty, tỉnh, quà đã tích, thân vỏ, phí, dịch vụ, ngôn ngữ.</div></div>`;
    }
    if (qq.payPlan) b += payCard(qq, r);
    if (qq.loanOn) b += loanCard(qq, r);
    return b;
  });
  return h;
}

const inUnit = (bind, val, ph, unit, extra = '') => `<div class="inunit ${extra.includes('disabled') ? 'dis' : ''}"><input class="num" inputmode="decimal" data-bind="${bind}" value="${val}" placeholder="${ph}" ${extra}><span>${unit}</span></div>`;

function payCard(qq, r) {
  const p = payInfo(qq, r);
  const ps = payState(qq);
  const money = (bind, val, ph, cls = '', id = '') => `<input class="num pin ${cls}" inputmode="decimal" data-money data-bind="${bind}" ${id ? `data-id="${id}"` : ''} value="${val == null ? '' : fm(val)}" placeholder="${ph}">`;
  const total = p.deposit + p.extraSum + p.car + p.other + p.bank;
  return `<div class="card paycard">${qq.boss ? '<div class="note" style="margin-top:0">PDF trình sếp: mỗi xe app tự chia theo giá xe đó, không dùng số sửa tay ở dòng tiền xe và đăng ký.</div>' : ''}
    <div class="pline"><div class="nm">1. Đặt cọc ký hợp đồng<small>Mặc định ${fm(DEFAULT_DEPOSIT)}</small></div>${money('payDeposit', ps.deposit, fm(DEFAULT_DEPOSIT))}</div>
    <div class="pline"><div class="nm" style="font-size:14px">Khách đã nộp tiền cọc</div>${toggle('payDepPaid', ps.depositPaid)}</div>
    <div class="plab"><span>2. CÁC KHOẢN THANH TOÁN THÊM</span><span class="g">${p.extraSum ? fm(p.extraSum) : ''}</span></div>
    ${ps.extras.map((x) => `<div class="pline"><input class="num wide pname" data-bind="payExName" data-id="${x.id}" value="${esc(x.name)}" placeholder="Thanh toán thêm">${money('payExAmt', x.amount || null, '0', '', x.id)}<button class="iconbtn red" data-act="payExDel" data-id="${x.id}">${ic('trash')}</button></div>`).join('')}
    <button class="add" data-act="payExAdd">${ic('plus')}Thêm khoản thanh toán</button>
    <div class="plab"><span>3. CÒN CẦN THANH TOÁN</span><span class="o">${fm(p.shown)}</span></div>
    <div class="pline"><div class="nm">Phần còn lại tiền xe<small class="${p.carManual ? 'o' : 'b'}">${p.carManual ? `Đã sửa tay (tự tính: ${fm(p.carAuto)}) · <a data-act="payCarAuto">Tự tính lại</a>` : 'Tự tính · bấm để sửa'}</small></div>${money('payCar', ps.car, fm(p.carAuto), p.carManual ? 'ed' : '')}</div>
    <div class="pline"><div class="nm">Đăng ký, phụ kiện, dịch vụ<small class="${p.otherManual ? 'o' : 'b'}">${p.otherManual ? `Đã sửa tay (tự tính: ${fm(p.otherAuto)}) · <a data-act="payOtherAuto">Tự tính lại</a>` : 'Tự nhảy theo dòng trên · bấm để sửa'}</small></div>${money('payOther', ps.other, fm(p.otherAuto), p.otherManual ? 'ed' : '')}</div>
    ${p.bank ? `<div class="pline"><div class="nm">4. Ngân hàng giải ngân<small>Theo bảng trả góp bên dưới</small></div><span class="pro">${fm(p.bank)}</span></div>` : ''}
    ${p.error ? `<div class="perr">${ic('warn')}${esc(p.error)}. Anh sửa lại mới xuất được ảnh.</div>` : total === r.total ? `<div class="pline last"><span>Tổng các bước</span><b class="g">${fm(total)} ✓ khớp</b></div>` : `<div class="perr pmis"><b>${ic('warn')}Tổng các bước không khớp</b><br>Tổng các bước ${fm(total)}, tổng lăn bánh ${fm(r.total)}, <b>${total > r.total ? 'thừa' : 'thiếu'} ${fm(Math.abs(total - r.total))}</b>.<br><span class="m">Vẫn xuất ảnh được. Ô "Còn cần thanh toán" trên ảnh = tiền xe + đăng ký.</span></div>`}
  </div>`;
}

function loanCard(qq, r) {
  const d = db();
  const li = loanInfo(qq, r);
  const L = resolveLoan(r.carPrice, qq.loan);
  const banks = d.banks;
  return `<div class="card paycard">
    <div class="g2l"><div><div class="sub2">Tỷ lệ vay</div>${L.manualAmount ? inUnit('loanRatio', '', '≈ ' + fnum(Math.round(L.ratio * 10) / 10), '%', 'disabled') : inUnit('loanRatio', qq.loan.ratio || '', DEFAULT_LOAN_RATIO, '%')}</div>
    <div><div class="sub2">Hoặc số tiền vay</div><div class="inunit ${L.manualAmount ? 'on' : ''}"><input class="num" inputmode="decimal" data-money data-bind="loanAmt" value="${qq.loan.amount ? fm(qq.loan.amount) : ''}" placeholder="${fm(L.amount)}">${qq.loan.amount ? `<button class="x" data-act="loanAmtClear">${ic('close')}</button>` : ''}</div></div></div>
    <div class="note">${L.manualAmount ? '<b style="color:#2563c9">Đang tính theo số tiền vay</b> · bấm ✕ để tính lại theo tỷ lệ' : `Tỷ lệ tính trên giá xe sau giảm (${fm(r.carPrice)})`}</div>
    <div class="sub2">Thời hạn vay</div><div style="width:48%">${inUnit('loanYears', qq.loan.years || '', DEFAULT_LOAN_YEARS, 'năm')}</div>
    <div class="sub2">Ngân hàng</div><div class="selwrap plain"><select data-bind="loanBank">${banks.map((bk) => `<option value="${bk.id}" ${bk.id === qq.loan.bankId ? 'selected' : ''}>${esc(bk.name)} · ${fnum(bk.promoRate)}% ${bk.promoMonths}th → ${fnum(bk.afterRate)}%</option>`).join('')}</select><span class="chev">${ic('chev')}</span></div>
    ${li && li.promoRate ? `<div class="pres"><div><span>Vay</span><b>${fm(li.amount)} · ${li.years} năm</b></div><div><span>Tháng đầu trả</span><b>${fm(li.first)}</b></div>${li.afterPromo ? `<div><span>Tháng ${li.promoMonths + 1} trả</span><b>${fm(li.afterPromo)}</b></div>` : ''}<div><span>Tháng cuối trả</span><b>${fm(li.last)}</b></div></div>` : `<div class="note" style="color:#a86b00">Anh nhập lãi suất ngân hàng ở tab Trả góp.</div>`}
  </div>`;
}

function bar() {
  const r = computeCurrent();
  const boss = q().boss;
  return `<button class="tt" data-act="detail"><small>Tổng lăn bánh · chạm xem chi tiết</small><b>${fm(r.total)}</b></button><button class="btn white" data-act="${boss ? 'previewPdf' : 'preview'}">${ic('share')}${boss ? 'Xuất PDF' : 'Xuất ảnh'}</button>`;
}

function header() {
  const d = db();
  const dates = d.policies.map((p) => p.date).sort();
  const last = dates[dates.length - 1];
  return { title: 'Báo giá', sub: last ? `Chính sách ${dmy(last)}` : 'Chưa có chính sách', action: `<button class="act" data-act="reset">${ic('refresh')}Làm mới</button>` };
}

// ---------- sửa quà / dịch vụ ----------
function editItem(kind, id) {
  const d = db();
  const list = d[kind];
  const orig = id ? list.find((x) => x.id === id) : null;
  const it = orig ? JSON.parse(JSON.stringify(orig)) : { id: uid(), name: '', price: 0, defaultOn: true, tr: {}, types: [] };
  it.tr = it.tr || {};
  const isGift = kind === 'gifts';
  app.openSheet({
    title: orig ? (isGift ? 'Sửa quà tặng' : 'Sửa dịch vụ') : isGift ? 'Thêm quà tặng' : 'Thêm dịch vụ',
    render: () => `<div class="card">
      <label class="field"><span>Tên (tiếng Việt)</span><input data-f="name" value="${esc(it.name)}"></label>
      <label class="field"><span>Giá (để 0 = Tặng)</span><input data-f="price" inputmode="decimal" data-money value="${fm(it.price)}"></label>
      <label class="field" style="display:flex;align-items:center;gap:8px"><input type="checkbox" data-f="defaultOn" ${it.defaultOn ? 'checked' : ''} style="width:auto"> <span style="margin:0">Tự tích khi tạo báo giá mới</span></label>
      ${isGift ? `<div class="field"><span>Chỉ áp dụng cho</span><div class="chips">${[['pickup', 'Bán tải'], ['car', 'Xe con'], ['van', 'Transit']].map(([t, n]) => `<label class="chip"><input type="checkbox" data-type="${t}" ${it.types.includes(t) ? 'checked' : ''}> ${n}</label>`).join('')}</div><div class="note">Không chọn = mọi xe.</div></div>` : ''}
      </div><div class="card"><div class="label">Bản dịch (để trống thì chỉ in tiếng Việt)</div>
      <label class="field"><span>Tiếng Anh</span><input data-tr="en" value="${esc(it.tr.en || '')}"></label>
      <label class="field"><span>Tiếng Trung</span><input data-tr="zh" value="${esc(it.tr.zh || '')}"></label>
      <label class="field"><span>Tiếng Hàn</span><input data-tr="ko" value="${esc(it.tr.ko || '')}"></label></div>`,
    footer: () => `${orig ? `<button class="btn red" data-act="del">${ic('trash')}Xoá</button>` : ''}<button class="btn" data-act="ok">${ic('save')}Lưu</button>`,
    onAct(act) {
      const host = document.getElementById('sheet');
      if (act === 'ok') {
        it.name = host.querySelector('[data-f=name]').value.trim();
        if (!it.name) return toast('Anh nhập tên');
        it.price = parseMoney(host.querySelector('[data-f=price]').value);
        it.defaultOn = host.querySelector('[data-f=defaultOn]').checked;
        for (const el of host.querySelectorAll('[data-tr]')) it.tr[el.dataset.tr] = el.value.trim();
        if (isGift) it.types = [...host.querySelectorAll('[data-type]')].filter((x) => x.checked).map((x) => x.dataset.type);
        if (orig) Object.assign(orig, it);
        else list.push(it);
        const qq = q();
        if (!orig) (isGift ? qq.giftOn : qq.serviceOn)[it.id] = true;
        store.save();
        save();
        app.closeSheet();
        app.render();
      } else if (act === 'del') {
        if (!confirm(`Xoá "${orig.name}" khỏi danh sách?`)) return;
        d[kind] = list.filter((x) => x.id !== orig.id);
        store.save();
        app.closeSheet();
        app.render();
      }
    },
  });
}

// ---------- chi tiết riêng ----------
function showDetail() {
  const d = db();
  const qq = q();
  const r = computeCurrent();
  const row = (a, b, cls = '') => `<div class="row ${cls}"><span>${a}</span><span class="v">${b}</span></div>`;
  app.openSheet({
    title: 'Chi tiết tính toán',
    render: () => `<div class="card detail">
      <div class="label">${esc(versionLabel(d, r.version))} · ${esc(r.color.name)}</div>
      ${row('A. Giá xe sau giảm', fm(r.A), 'h')}
      ${row('Giá niêm yết', fm(r.list))}${row('Giảm giá', '-' + fm(r.discount))}
      ${row('B. Đăng ký, đăng kiểm, bảo hiểm', fm(r.B), 'h')}
      ${row(`Thuế trước bạ: ${fm(r.taxBase)} × ${pct(r.taxRate, 1)}`, fm(r.tax))}
      ${row('Phí đăng kiểm', fm(r.inspection))}
      ${row(`Đường bộ ${fnum(r.roadYears)} năm (${qq.owner === 'company' ? 'công ty' : 'cá nhân'})`, fm(r.road))}
      ${row(`Biển số ${esc(r.province.name)}`, fm(r.plate))}
      ${row(`TNDS ${r.tndsYears} năm (${qq.biz ? 'KD' : 'không KD'})`, fm(r.tnds))}
      ${r.bodyShow ? row(`Thân vỏ ${r.bodyYears} năm × ${pct(r.bodyRate)}${r.bodyGift ? ' (tặng)' : ''}`, r.bodyGift ? 'Tặng' : fm(r.bodyFee)) : ''}
      ${r.gifts.length ? row('C. Quà tặng, phụ kiện', r.C ? fm(r.C) : 'Tặng', 'h') : ''}
      ${r.services.length ? row('D. Dịch vụ', fm(r.D), 'h') : ''}
      ${row('TỔNG LĂN BÁNH', fm(r.total), 'h')}
      </div><div class="note">Giá tính thuế ${r.version.taxOverride ? 'nhập tay' : 'theo màu giá cao nhất'}. Sửa ở Dữ liệu › Giá xe.</div>`,
  });
}

// ---------- xem trước và xuất ảnh ----------
function previewOpts(numberText) {
  const qq = q();
  const d = db();
  const r = computeCurrent();
  return {
    r,
    opts: { lang: qq.lang, dealer: d.dealers[qq.dealer], number: numberText, dateISO: todayISO(), showValid: qq.showValid, validDays: qq.validDays, showContact: qq.showContact !== false, payPlan: qq.payPlan, pay: payInfo(qq, r), loan: loanInfo(qq, r) },
  };
}

function showPreview() {
  const today = todayISO();
  const num = store.nextNumber(today);
  const { r, opts } = previewOpts(num.text);
  if (opts.pay && opts.pay.error) {
    toast('Kế hoạch thanh toán chưa khớp: ' + opts.pay.error);
    return;
  }
  const html = renderQuote(db(), quoteInput(q()), r, opts);
  let blob = null;
  let blobPromise = null;
  let imgUrl = null;
  const sheet = {
    title: 'Ảnh báo giá',
    // Khi ảnh đã dựng xong thì hiện đúng ảnh sẽ gửi khách; trong lúc chờ thì hiện bản HTML thu nhỏ
    render: () => (imgUrl ? `<img class="paper-img" src="${imgUrl}" alt="Ảnh báo giá">` : `<div class="paper-wrap"><div class="paper" id="paper">${html}</div></div>`),
    after(host) {
      if (imgUrl) return;
      if (!blobPromise) {
        blobPromise = renderBlob(host.querySelector('#paper'));
        blobPromise
          .then((b) => {
            blob = b;
            imgUrl = URL.createObjectURL(b);
            if (app.sheet === sheet) app.renderSheet();
          })
          .catch(() => {});
      }
      const wrap = host.querySelector('.paper-wrap');
      const paper = host.querySelector('#paper');
      const avail = wrap.clientWidth;
      if (avail < 480) {
        const s = avail / 480;
        paper.style.transform = `scale(${s})`;
        paper.style.transformOrigin = 'top left';
        wrap.style.justifyContent = 'flex-start';
        // đo lại khi logo/ảnh tải xong để khung không bị hụt
        const fit = () => (wrap.style.height = paper.offsetHeight * s + 'px');
        fit();
        paper.querySelectorAll('img').forEach((im) => im.complete || im.addEventListener('load', fit));
        if (window.ResizeObserver) new ResizeObserver(fit).observe(paper);
      }
    },
    footer: () => `<button class="btn ghost" data-act="save-img">${ic('download')}Lưu ảnh</button><button class="btn" data-act="share-img">${ic('share')}Gửi Zalo</button>`,
    async onAct(act) {
      if (act !== 'share-img' && act !== 'save-img') return;
      const btns = document.querySelectorAll('#sheet .sf .btn');
      btns.forEach((b) => (b.disabled = true));
      try {
        const qq = q();
        const v = findVersion(db(), qq.versionId);
        const fname = `${num.text} ${versionLabel(db(), v)}.png`.replace(/[\\/:*?"<>|]/g, '');
        // ảnh thường đã dựng xong khi anh bấm; nếu chưa thì chờ
        const b = blob || (await blobPromise);
        await shareBlob(b, fname, act === 'share-img');
        store.commitNumber(num.key, num.n);
        addHistory(num.text, r);
      } catch (e) {
        if (e && e.name !== 'AbortError') {
          console.error(e);
          toast('Không xuất được ảnh: ' + (e.message || e));
        }
      } finally {
        btns.forEach((b) => (b.disabled = false));
      }
    },
  };
  app.openSheet(sheet);
}

// ---------- báo giá trình sếp ----------
function editCar(id) {
  const d = db();
  const qq = q();
  qq.extraCars = qq.extraCars || [];
  const orig = id ? qq.extraCars.find((x) => x.id === id) : null;
  const used = [qq.versionId, ...qq.extraCars.map((x) => x.versionId)];
  const firstFree = d.versions.find((v) => !used.includes(v.id) && v.lineId === findVersion(d, qq.versionId).lineId) || d.versions.find((v) => !used.includes(v.id)) || d.versions[0];
  const car = orig ? { ...orig } : { id: uid(), versionId: firstFree.id, colorIdx: 0, usePolicy: true, discount: 0 };
  const view = () => {
    const v = findVersion(d, car.versionId);
    const pol = currentPolicy(d, v.id);
    const opts = d.lines.map((l) => {
      const vs = d.versions.filter((x) => x.lineId === l.id);
      return vs.length ? `<optgroup label="${esc(l.name)}">${vs.map((x) => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${esc(l.name)} · ${esc(x.name)}</option>`).join('')}</optgroup>` : '';
    }).join('');
    const disc = car.usePolicy ? (pol ? pol.discount : 0) : car.discount;
    return `<div class="card"><div class="selwrap">${ic('car')}<select data-f="version">${opts}</select><span class="chev">${ic('chev')}</span></div>
      ${v.colors.length > 1 ? `<div class="r2"><div class="seg">${v.colors.map((c, i) => `<button data-act="color" data-i="${i}" class="${(car.colorIdx || 0) === i ? 'on' : ''}">${esc(c.name)}<small>${ftr(c.price)}</small></button>`).join('')}</div></div>` : ''}</div>
      <div class="card"><div class="pol"><button data-act="pol" class="box ${car.usePolicy ? 'on' : ''}">${car.usePolicy ? ic('check') : ''}</button>
      <div class="t" data-act="pol"><b>Đúng chính sách</b><br><span>${pol ? `Giảm ${ftr(pol.discount)}` : 'Chưa có chính sách'}</span></div>
      <input class="inp" inputmode="decimal" data-money data-f="discount" value="${fm(disc)}" ${car.usePolicy ? 'readonly' : ''}></div></div>`;
  };
  const read = () => {
    const host = document.getElementById('sheet');
    const sel = host.querySelector('[data-f=version]');
    if (sel && sel.value !== car.versionId) {
      car.versionId = sel.value;
      car.colorIdx = 0;
      car.usePolicy = true; // đổi xe: mặc định đúng chính sách
    }
    const inp = host.querySelector('[data-f=discount]');
    if (inp && !car.usePolicy) car.discount = parseMoney(inp.value);
  };
  sheetCar = car;
  app.openSheet({
    title: orig ? 'Sửa xe trong báo giá' : 'Thêm xe vào báo giá',
    render: view,
    after(host) {
      const sel = host.querySelector('[data-f=version]');
      sel.onchange = () => {
        read();
        app.renderSheet();
      };
    },
    footer: () => `<button class="btn" data-act="ok">${ic('save')}${orig ? 'Lưu' : 'Thêm xe'}</button>`,
    onAct(act, el) {
      read();
      if (act === 'color') car.colorIdx = Number(el.dataset.i);
      else if (act === 'pol') {
        car.usePolicy = !car.usePolicy;
        if (!car.usePolicy) {
          const pol = currentPolicy(d, car.versionId);
          car.discount = pol ? pol.discount : 0;
        }
      } else if (act === 'ok') {
        if (orig) Object.assign(orig, car);
        else qq.extraCars.push(car);
        save();
        app.closeSheet();
        app.render();
        return;
      }
      app.renderSheet();
    },
  });
}

function bossOpts(numberText) {
  const qq = q();
  const d = db();
  return {
    lang: qq.lang, dealer: d.dealers[qq.dealer], number: numberText, dateISO: todayISO(),
    showValid: qq.showValid, validDays: qq.validDays, company: qq.company || DEFAULT_COMPANY,
    content: d.content, imageOf: (v) => store.imageOf(v),
    pay: qq.payPlan ? payState(qq) : null,
    loan: qq.loanOn ? { ...loanState(), bank: d.banks.find((b) => b.id === loanState().bankId) || d.banks[0] } : null,
  };
}

function showPdfPreview() {
  const today = todayISO();
  const num = store.nextNumber(today);
  const cars = bossCars();
  const pages = paginate(bossBlocks(db(), cars, bossOpts(num.text)));
  let blob = null;
  let blobPromise = null;
  let fit = 0.5; // tỷ lệ vừa khung
  let zoom = 1; // phóng to so với vừa khung
  const applyZoom = (host) => {
    const sc = fit * zoom;
    host.querySelectorAll('.pdf-preview .pg').forEach((pg) => {
      pg.querySelector('.pdfpage').style.transform = `scale(${sc})`;
      pg.style.width = PAGE_W * sc + 'px';
      pg.style.height = 1123 * sc + 'px';
    });
    host.querySelector('.pdf-preview').classList.toggle('zoomed', zoom > 1.01);
    const t = host.querySelector('#zoomTxt');
    if (t) t.textContent = zoom > 1.01 ? `${Math.round(sc * 100)}%` : 'Vừa màn hình';
  };
  const setZoom = (host, z) => {
    const sb = host.querySelector('.sb');
    const old = zoom;
    zoom = Math.max(1, Math.min(4, z));
    // giữ điểm giữa màn hình khi phóng
    const cx = (sb.scrollLeft + sb.clientWidth / 2) / old;
    const cy = (sb.scrollTop + sb.clientHeight / 2) / old;
    applyZoom(host);
    sb.scrollLeft = cx * zoom - sb.clientWidth / 2;
    sb.scrollTop = cy * zoom - sb.clientHeight / 2;
  };
  const fname = `${num.text} Bao gia ${(q().company || DEFAULT_COMPANY).replace(/[\\/:*?"<>|]/g, '')}.pdf`;
  app.openSheet({
    title: `Báo giá trình sếp · ${pages.length} trang`,
    render: () => `<div class="zoombar"><button class="iconbtn blue" data-act="zoom" data-d="-1" aria-label="Thu nhỏ">−</button><span id="zoomTxt">Vừa màn hình</span><button class="iconbtn blue" data-act="zoom" data-d="1" aria-label="Phóng to">+</button><small>Chụm 2 ngón hoặc chạm đúp vào trang để phóng to</small></div><div class="pdf-preview">${pages.map((p) => `<div class="pg">${p}</div>`).join('')}</div>`,
    after(host) {
      const wrap = host.querySelector('.pdf-preview');
      const sb = host.querySelector('.sb');
      fit = Math.min(1, (sb.clientWidth - 28) / PAGE_W);
      applyZoom(host);
      // chụm 2 ngón để phóng to, thu nhỏ; chạm đúp để chuyển nhanh
      let start = null;
      let lastTap = 0;
      wrap.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
          const [a, b] = e.touches;
          start = { dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), zoom };
          e.preventDefault();
        } else if (e.touches.length === 1) {
          const now = Date.now();
          if (now - lastTap < 300) {
            setZoom(host, zoom > 1.05 ? 1 : 2.5);
            e.preventDefault();
          }
          lastTap = now;
        }
      }, { passive: false });
      wrap.addEventListener('touchmove', (e) => {
        if (start && e.touches.length === 2) {
          const [a, b] = e.touches;
          const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          setZoom(host, start.zoom * (dist / start.dist));
          e.preventDefault();
        }
      }, { passive: false });
      wrap.addEventListener('touchend', () => (start = null));
      if (!blobPromise) {
        // dựng sẵn file PDF để khi bấm gửi, iPhone mở bảng chia sẻ ngay
        const els = [...host.querySelectorAll('.pdf-preview .pdfpage')];
        blobPromise = pagesToPdf(els);
        blobPromise.then((b) => (blob = b)).catch((e) => toast('Lỗi tạo PDF: ' + (e.message || e)));
      }
    },
    footer: () => `<button class="btn ghost" data-act="save-pdf">${ic('download')}Lưu PDF</button><button class="btn" data-act="share-pdf">${ic('share')}Gửi Zalo</button>`,
    async onAct(act, el) {
      if (act === 'zoom') {
        const steps = [1, 1.5, 2, 2.5, 3, 4];
        const d = Number(el.dataset.d);
        const next = d > 0 ? steps.find((x) => x > zoom + 0.01) || 4 : [...steps].reverse().find((x) => x < zoom - 0.01) || 1;
        return setZoom(document.getElementById('sheet'), next);
      }
      if (act !== 'share-pdf' && act !== 'save-pdf') return;
      const btns = document.querySelectorAll('#sheet .sf .btn');
      btns.forEach((b) => (b.disabled = true));
      try {
        if (!blob) toast('Đang tạo PDF...');
        const b = blob || (await blobPromise);
        await shareFile(b, fname, 'application/pdf', act === 'share-pdf');
        store.commitNumber(num.key, num.n);
        addHistory(num.text, cars[0].r, cars);
      } catch (e) {
        if (e && e.name !== 'AbortError') toast('Không xuất được PDF: ' + (e.message || e));
      } finally {
        btns.forEach((x) => (x.disabled = false));
      }
    },
  });
}

async function shareFile(blob, filename, type, preferShare) {
  const file = new File([blob], filename, { type });
  if (preferShare && navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file] });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function addHistory(number, r, cars) {
  const d = db();
  const qq = q();
  d.history = d.history.filter((h) => h.number !== number);
  const label = cars && cars.length ? `PDF · ${qq.company || DEFAULT_COMPANY}` : versionLabel(d, r.version);
  const color = cars && cars.length ? cars.map((c) => versionLabel(d, c.r.version)).join(', ') : r.color.name;
  d.history.unshift({ id: uid(), number, date: todayISO(), time: Date.now(), label, color, province: r.province.name, owner: qq.owner, discount: r.discount, total: r.total, q: JSON.parse(JSON.stringify(qq)) });
  if (d.history.length > 300) d.history.length = 300;
  store.save();
}

export function loadQuote(snapshot) {
  store.ui.quote = JSON.parse(JSON.stringify(snapshot));
  save();
}

// ---------- sự kiện ----------
function onAct(act, el) {
  const qq = q();
  const d = db();
  const v = findVersion(d, qq.versionId);
  switch (act) {
    case 'set': {
      const k = el.dataset.k;
      const val = el.dataset.v;
      if (k === 'colorIdx') qq.colorIdx = Number(val);
      else if (k === 'biz') qq.biz = val === '1';
      else qq[k] = val;
      if (k === 'owner' && val === 'company' && v.type === 'van') qq.biz = qq.biz; // giữ nguyên
      break;
    }
    case 'usePolicy': {
      // tích lại Đúng chính sách: chỉ lấy số tiền giảm, quà giữ nguyên như anh đang chọn
      qq.usePolicy = !qq.usePolicy;
      const pol = currentPolicy(db(), qq.versionId);
      if (qq.usePolicy) qq.discount = pol ? pol.discount : 0;
      break;
    }
    case 'acc':
      store.ui.openAcc = store.ui.openAcc === el.dataset.id ? null : el.dataset.id;
      break;
    case 'showGifts':
    case 'showServices':
      qq[act] = !qq[act];
      break;
    case 'bodyShow':
      qq.body.show = !qq.body.show;
      break;
    case 'bodyGift':
      qq.body.gift = !qq.body.gift;
      break;
    case 'gift':
      qq.giftOn[el.dataset.id] = !qq.giftOn[el.dataset.id];
      break;
    case 'giftSort':
      store.ui.giftSort = !store.ui.giftSort;
      break;
    case 'giftMv': {
      const d = db();
      const ids = giftList(qq, findVersion(d, qq.versionId)).map((e) => e.id);
      const i = ids.indexOf(el.dataset.id);
      const j = i + Number(el.dataset.dir);
      if (i < 0 || j < 0 || j >= ids.length) break;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      d.giftOrder = [...ids, ...(d.giftOrder || []).filter((x) => !ids.includes(x))];
      store.save();
      break;
    }
    case 'keepCompare':
      qq.keepCompare = !qq.keepCompare;
      break;
    case 'extraGift': {
      const g = qq.extraGifts.find((x) => x.id === el.dataset.id);
      if (g) g.on = !g.on;
      break;
    }
    case 'service':
      qq.serviceOn[el.dataset.id] = !qq.serviceOn[el.dataset.id];
      break;
    case 'toggle':
      qq[el.dataset.k] = !qq[el.dataset.k];
      break;
    case 'step': {
      const k = el.dataset.k;
      const dir = Number(el.dataset.d);
      if (k === 'roadYears') qq.roadYears = Math.max(0.5, Math.min(10, qq.roadYears + 0.5 * dir));
      if (k === 'tndsYears') qq.tndsYears = Math.max(1, Math.min(10, qq.tndsYears + dir));
      if (k === 'bodyYears') qq.body.years = Math.max(1, Math.min(10, qq.body.years + dir));
      break;
    }
    case 'editItem':
      return editItem(el.dataset.kind, el.dataset.id);
    case 'detail':
      return showDetail();
    case 'previewPdf':
      return showPdfPreview();
    case 'editCar':
      return editCar(el.dataset.id);
    case 'delCar':
      qq.extraCars = (qq.extraCars || []).filter((x) => x.id !== el.dataset.id);
      break;
    case 'preview':
      return showPreview();
    case 'payDepPaid':
      payState(qq).depositPaid = !payState(qq).depositPaid;
      break;
    case 'payExAdd':
      payState(qq).extras.push({ id: uid(), name: 'Thanh toán thêm', amount: 0 });
      break;
    case 'payExDel':
      payState(qq).extras = payState(qq).extras.filter((x) => x.id !== el.dataset.id);
      break;
    case 'payCarAuto':
      payState(qq).car = null;
      break;
    case 'payOtherAuto':
      payState(qq).other = null;
      break;
    case 'loanAmtClear':
      qq.loan.amount = null;
      break;
    case 'reset':
      store.ui.quote = newQuote(qq.versionId);
      toast('Đã làm mới báo giá');
      break;
    default:
      return;
  }
  save();
  app.render();
}

function onChange(bind, el) {
  const qq = q();
  const d = db();
  if (bind === 'version') {
    if (qq.keepCompare) {
      // Giữ để so sánh: chỉ đổi xe, giữ mọi lựa chọn; giảm giá theo chính sách xe mới nếu đang tích
      const nq = JSON.parse(JSON.stringify(qq));
      nq.versionId = el.value;
      nq.colorIdx = 0;
      if (nq.pay) nq.pay = { ...nq.pay, car: null, other: null };
      if (nq.usePolicy) {
        const pol = currentPolicy(db(), el.value);
        nq.discount = pol ? pol.discount : 0;
      }
      store.ui.quote = nq;
    } else {
      // Về mặc định: đúng chính sách, đường bộ/TNDS 1 năm, thân vỏ ẩn, đã nộp cọc, vay 80% 7 năm
      const keep = { owner: qq.owner, biz: qq.biz, provinceId: qq.provinceId, company: qq.company };
      store.ui.quote = newQuote(el.value);
      Object.assign(store.ui.quote, keep);
    }
  } else if (bind === 'discount') {
    qq.discount = parseMoney(el.value);
  } else if (bind === 'bodyRate') {
    qq.body.rate = parsePct(el.value);
  } else if (bind === 'validDays') {
    qq.validDays = Math.max(0, Math.round(Number(el.value) || 0));
  } else if (bind === 'company') {
    qq.company = el.value.trim().toUpperCase() || DEFAULT_COMPANY;
  } else if (bind === 'loanBank') {
    qq.loan.bankId = el.value;
  } else if (bind === 'loanRatio') {
    const n = Number(String(el.value).replace('%', '').replace(',', '.')) || 0;
    qq.loan.ratio = n > 0 && n <= 100 ? n : null;
    qq.loan.amount = null;
  } else if (bind === 'loanAmt') {
    const n = parseMoney(el.value);
    qq.loan.amount = n > 0 ? n : null;
  } else if (bind === 'loanYears') {
    const n = Math.round(Number(String(el.value).replace(',', '.')) || 0);
    qq.loan.years = n >= 1 && n <= 10 ? n : null;
  } else if (bind === 'payDeposit') {
    payState(qq).deposit = el.value.trim() === '' ? null : parseMoney(el.value);
  } else if (bind === 'payExName') {
    const x = payState(qq).extras.find((e) => e.id === el.dataset.id);
    if (x) x.name = el.value.trim() || 'Thanh toán thêm';
  } else if (bind === 'payExAmt') {
    const x = payState(qq).extras.find((e) => e.id === el.dataset.id);
    if (x) x.amount = parseMoney(el.value);
  } else if (bind === 'payCar') {
    payState(qq).car = el.value.trim() === '' ? null : parseMoney(el.value);
  } else if (bind === 'payOther') {
    payState(qq).other = el.value.trim() === '' ? null : parseMoney(el.value);
  } else return;
  save();
  app.render();
}

// Bấm vào ô số tiền giảm khi đang tích "Đúng chính sách": tự bỏ tích, cho sửa luôn
let sheetCar = null;
function unlockDiscount(e) {
  const el = e.target;
  if (!el.matches || !el.matches('input.inp[readonly][data-bind=discount], #sheet input.inp[readonly][data-f=discount]')) return;
  if (el.dataset.bind === 'discount') q().usePolicy = false;
  else if (sheetCar) {
    sheetCar.usePolicy = false;
    sheetCar.discount = parseMoney(el.value);
  }
  el.readOnly = false;
  const box = el.closest('.pol') && el.closest('.pol').querySelector('.box');
  if (box) {
    box.classList.remove('on');
    box.innerHTML = '';
  }
  if (el.dataset.bind === 'discount') save();
}

export default {
  init(a) {
    app = a;
    document.addEventListener('focusin', unlockDiscount);
  },
  header,
  render,
  bar,
  onAct,
  onChange,
};
