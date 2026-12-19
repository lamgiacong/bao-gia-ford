// Màn hình Báo giá nhanh.
import { store } from './store.js';
import { ic, fm, ftr, esc, parseMoney, pct, parsePct, fnum, dm, dmy, todayISO, uid, toast } from './util.js';
import { computeQuote, findVersion, versionLabel, currentPolicy, defaultBodyRate, loanAmount, loanSchedule, bodyYear } from './calc.js';
import { LANGS } from './i18n.js';
import { renderQuote } from './quote-render.js';
import { renderBlob, shareBlob } from './export.js';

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
    body: { show: prev.body ? prev.body.show : true, rate: defaultBodyRate(d, v), years: 1, gift: false },
    roadYears: 1,
    tndsYears: 1,
    serviceOn: {},
    showServices: prev.showServices ?? true,
    lang: prev.lang || 'vi',
    dealer: prev.dealer || 'bn',
    validDays: prev.validDays ?? 3,
    showValid: prev.showValid ?? true,
    payPlan: prev.payPlan ?? false,
    loanOn: prev.loanOn ?? false,
    loan: prev.loan || { ratio: 70, years: 5, bankId: d.banks[0] && d.banks[0].id },
  };
  resetGifts(q);
  for (const s of d.services) q.serviceOn[s.id] = s.defaultOn;
  applyPolicy(q);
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
  return store.ui.quote;
}
function save() {
  store.saveUi();
}

function visibleGifts(qq, version) {
  return db().gifts.filter((g) => !g.types || !g.types.length || g.types.includes(version.type));
}

// Đầu vào cho calc: danh sách quà, dịch vụ đã tích (ẩn thì bỏ)
function quoteInput(qq) {
  const v = findVersion(db(), qq.versionId);
  const gifts = qq.showGifts
    ? [...visibleGifts(qq, v).filter((g) => qq.giftOn[g.id]).map((g) => ({ ...g, on: true })), ...qq.extraGifts.filter((g) => g.on)]
    : [];
  const services = qq.showServices ? db().services.filter((s) => qq.serviceOn[s.id]).map((s) => ({ ...s, on: true })) : [];
  return { ...qq, gifts, services };
}

export function computeCurrent() {
  const qq = q();
  return computeQuote(db(), quoteInput(qq));
}

function loanInfo(qq, r) {
  if (!qq.loanOn) return null;
  const bank = db().banks.find((b) => b.id === qq.loan.bankId) || db().banks[0];
  if (!bank) return null;
  const amount = loanAmount(r.carPrice, qq.loan.ratio / 100);
  const s = loanSchedule({ principal: amount, months: qq.loan.years * 12, promoRate: bank.promoRate, promoMonths: bank.promoMonths, afterRate: bank.afterRate });
  return { ratio: qq.loan.ratio, amount, years: qq.loan.years, promoRate: bank.promoRate, promoMonths: bank.promoMonths, afterRate: bank.afterRate, first: s.first, afterPromo: s.afterPromo, bank };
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
    <input class="inp" inputmode="numeric" data-bind="discount" value="${fm(r.discount)}" ${qq.usePolicy ? 'disabled' : ''} aria-label="Giảm giá"></div>${priv}</div>`;

  // quà tặng
  const gifts = visibleGifts(qq, v);
  const onGifts = [...gifts.filter((g) => qq.giftOn[g.id]), ...qq.extraGifts.filter((g) => g.on)];
  const giftSmall = onGifts.length ? `${onGifts.length} mục${r.C ? ' · ' + fm(r.C) : ' tặng'} · ${onGifts.map((g) => g.name.toLowerCase()).join(', ')}` : 'Chưa chọn quà';
  h += acc('gifts', 'gift', 'Quà tặng, phụ kiện', esc(giftSmall), eye('showGifts', qq.showGifts), () => {
    let b = '';
    for (const g of qq.extraGifts) {
      b += `<div class="item"><button data-act="extraGift" data-id="${esc(g.id)}">${box(g.on)}</button><div class="name" data-act="extraGift" data-id="${esc(g.id)}">${esc(g.name)}<small>Theo chính sách</small></div><span class="val gift">Tặng</span></div>`;
    }
    for (const g of gifts) {
      b += `<div class="item"><button data-act="gift" data-id="${g.id}">${box(qq.giftOn[g.id])}</button><div class="name" data-act="gift" data-id="${g.id}">${esc(g.name)}</div><span class="val ${g.price ? '' : 'gift'}">${g.price ? fm(g.price) : 'Tặng'}</span><button class="iconbtn" data-act="editItem" data-kind="gifts" data-id="${g.id}">${ic('edit')}</button></div>`;
    }
    return b + `<button class="add" data-act="editItem" data-kind="gifts">${ic('plus')}Thêm quà, phụ kiện</button>`;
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
      <div class="row"><span>Kế hoạch thanh toán</span>${toggle('toggle', qq.payPlan, 'data-k="payPlan"')}</div>
      <div class="row"><span>Bảng trả góp</span>${toggle('toggle', qq.loanOn, 'data-k="loanOn"')}</div>`;
    if (qq.loanOn) {
      const banks = d.banks;
      const li = loanInfo(qq, r);
      b += `<div class="card" style="background:#f4f6fb;margin:4px 0 0">
        <div class="sub2" style="margin-top:0">Tỷ lệ vay (trên giá xe sau giảm)</div>${seg('loanRatio', [[60, '60%'], [70, '70%'], [80, '80%']], qq.loan.ratio)}
        <div class="sub2">Thời hạn</div>${seg('loanYears', [3, 4, 5, 6, 7].map((y) => [y, y + ' năm']), qq.loan.years)}
        <div class="sub2">Ngân hàng</div><div class="selwrap plain"><select data-bind="loanBank">${banks.map((bk) => `<option value="${bk.id}" ${bk.id === qq.loan.bankId ? 'selected' : ''}>${esc(bk.name)} · ${fnum(bk.promoRate)}% ${bk.promoMonths}th → ${fnum(bk.afterRate)}%</option>`).join('')}</select><span class="chev">${ic('chev')}</span></div>
        ${li && li.promoRate ? `<div class="note">Vay ${fm(li.amount)} · tháng đầu ${fm(li.first)}</div>` : `<div class="note" style="color:#a86b00">Anh nhập lãi suất ngân hàng ở tab Trả góp.</div>`}
      </div>`;
    }
    return b;
  });
  return h;
}

function bar() {
  const r = computeCurrent();
  return `<button class="tt" data-act="detail"><small>Tổng lăn bánh · chạm xem chi tiết</small><b>${fm(r.total)}</b></button><button class="btn white" data-act="preview">${ic('share')}Xuất ảnh</button>`;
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
      <label class="field"><span>Giá (để 0 = Tặng)</span><input data-f="price" inputmode="numeric" value="${fm(it.price)}"></label>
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
        const raw = host.querySelector('[data-f=price]').value.replace(/\D/g, '');
        it.price = Number(raw) || 0;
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
    opts: { lang: qq.lang, dealer: d.dealers[qq.dealer], number: numberText, dateISO: todayISO(), showValid: qq.showValid, validDays: qq.validDays, payPlan: qq.payPlan, loan: loanInfo(qq, r) },
  };
}

function showPreview() {
  const today = todayISO();
  const num = store.nextNumber(today);
  const { r, opts } = previewOpts(num.text);
  const html = renderQuote(db(), quoteInput(q()), r, opts);
  let blob = null;
  let blobPromise = null;
  app.openSheet({
    title: 'Ảnh báo giá',
    render: () => `<div class="paper-wrap"><div class="paper" id="paper">${html}</div></div>`,
    after(host) {
      if (!blobPromise) {
        blobPromise = renderBlob(host.querySelector('#paper'));
        blobPromise.then((b) => (blob = b)).catch(() => {});
      }
      const wrap = host.querySelector('.paper-wrap');
      const paper = host.querySelector('#paper');
      const avail = wrap.clientWidth;
      if (avail < 480) {
        const s = avail / 480;
        paper.style.transform = `scale(${s})`;
        paper.style.transformOrigin = 'top left';
        wrap.style.height = paper.offsetHeight * s + 'px';
        wrap.style.justifyContent = 'flex-start';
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
  });
}

function addHistory(number, r) {
  const d = db();
  const qq = q();
  d.history = d.history.filter((h) => h.number !== number);
  d.history.unshift({ id: uid(), number, date: todayISO(), time: Date.now(), label: versionLabel(d, r.version), color: r.color.name, province: r.province.name, owner: qq.owner, discount: r.discount, total: r.total, q: JSON.parse(JSON.stringify(qq)) });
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
      else if (k === 'loanRatio') qq.loan.ratio = Number(val);
      else if (k === 'loanYears') qq.loan.years = Number(val);
      else qq[k] = val;
      if (k === 'owner' && val === 'company' && v.type === 'van') qq.biz = qq.biz; // giữ nguyên
      break;
    }
    case 'usePolicy':
      qq.usePolicy = !qq.usePolicy;
      if (qq.usePolicy) applyPolicy(qq);
      break;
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
    case 'preview':
      return showPreview();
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
    const keep = { owner: qq.owner, provinceId: qq.provinceId };
    store.ui.quote = newQuote(el.value);
    Object.assign(store.ui.quote, keep);
  } else if (bind === 'discount') {
    qq.discount = parseMoney(el.value);
  } else if (bind === 'bodyRate') {
    qq.body.rate = parsePct(el.value);
  } else if (bind === 'validDays') {
    qq.validDays = Math.max(0, Math.round(Number(el.value) || 0));
  } else if (bind === 'loanBank') {
    qq.loan.bankId = el.value;
  } else return;
  save();
  app.render();
}

export default {
  init(a) {
    app = a;
  },
  header,
  render,
  bar,
  onAct,
  onChange,
};
