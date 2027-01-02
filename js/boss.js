// Báo giá trình sếp: mẫu A4 dọc, nhiều xe, song ngữ, xuất PDF.
import { fm, esc, dmy, addDays, fnum } from './util.js';
import { tr, trItem, trText } from './i18n.js';
import { versionLabel, lineOf, resolveLoan, loanSchedule, payPlan } from './calc.js';
import { jpegPagesToPdf } from './pdf.js';

export const PAGE_W = 794; // A4 ở 96 dpi
export const PAGE_H = 1123;

const lbl = (t, cls = 'tr') => `${esc(t.vi)}${t.sub ? `<span class="${cls}">${esc(t.sub)}</span>` : ''}`;
const lblI = (t) => `${esc(t.vi)}${t.sub ? ` <span class="tri">${esc(t.sub)}</span>` : ''}`;
const inline = (t) => `${esc(t.vi)}${t.sub ? ' / ' + esc(t.sub) : ''}`;

function lineTitle(db, cars) {
  const names = [];
  for (const c of cars) {
    const l = lineOf(db, c.r.version);
    if (l && !names.includes(l.name)) names.push(l.name);
  }
  return 'Ford ' + names.join(', ');
}

function carName(db, r) {
  return `${versionLabel(db, r.version)}${r.premiumColor ? ' · ' + r.color.name : ''}`;
}

/**
 * cars: [{ r, q }] r = kết quả computeQuote, q = đầu vào đã lọc quà/dịch vụ
 * opts: { lang, dealer, number, dateISO, showValid, validDays, company, content, imageOf }
 * Trả về { header, blocks: [html], footer(n, t) }
 */
export function bossBlocks(db, cars, opts) {
  const L = opts.lang || 'vi';
  const d = opts.dealer;
  const c = opts.content;
  const first = cars[0];
  const line = lineTitle(db, cars);
  const validDate = dmy(addDays(opts.dateISO, Number(opts.validDays) || 0));
  const t = (k, v) => tr(k, L, v);

  // ---- đầu trang 1 ----
  const header = `<div class="hd"><img src="${esc(d.logo)}" alt=""><div class="co"><b>${esc(d.legalName)}</b>${d.branch ? `<b>${esc(d.branch)}</b>` : ''}${esc(d.address)}<br>${esc(d.website)} · Hotline ${esc(d.hotline)}</div></div>
    <div class="top"><h1>${esc(t('pdfTitle').vi)} <span class="ln">${esc(line.toUpperCase())}</span>${t('pdfTitle').sub ? `<span class="tr">${esc(t('pdfTitle').sub)}</span>` : ''}</h1>
      <table class="meta"><tr><td>${inline(t('quoteNo'))}</td><td>${esc(opts.number)}</td></tr>
      <tr><td>${inline(t('date'))}</td><td>${esc(d.place)}, ${dmy(opts.dateISO)}</td></tr>
      ${opts.showValid ? `<tr><td>${inline(t('validTo'))}</td><td>${validDate}</td></tr>` : ''}</table></div>
    <div class="to"><span>${inline(t('dear'))}:</span> <b>${esc(opts.company || 'QUÝ KHÁCH HÀNG')}</b></div>
    <div class="intro">${lbl(trText(c.intro, L, { dealer: d.introName || d.legalName, line }))}</div>`;

  const h2 = (n, key) => `<h2><span class="n">${n}</span><span class="tt">${lbl(t(key))}</span></h2>`;

  // ---- 1. thông tin xe ----
  const cardHtml = (car) => {
    const r = car.r;
    const img = opts.imageOf(r.version);
    const specs = (r.version.specs || []).filter((s) => s && s.vi);
    return `<div class="car ${img ? '' : 'noimg'}">${img ? `<img src="${esc(img)}" alt="">` : ''}
      <div class="sp"><b>${esc(carName(db, r))}</b>${specs.length ? `<ul>${specs.map((s) => `<li>${lblI(trText(s, L))}</li>`).join('')}</ul>` : ''}</div>
      <div class="prc"><div><span>${inline(t('listShort'))}</span><s>${fm(r.list)}</s></div>
        ${r.discount ? `<div class="off"><span>${inline(t('offer'))}</span><span>-${fm(r.discount)}</span></div>` : ''}
        <span class="sale"><small>${inline(t('salePrice'))}</small><b>${fm(r.carPrice)}</b></span></div></div>`;
  };
  const blocks = [];
  cars.forEach((car, i) => blocks.push((i === 0 ? h2(1, 's1') : '') + cardHtml(car)));

  // ---- 2. dự toán lăn bánh ----
  const cols = cars.map((x) => x.r);
  const cell = (v) => `<td>${v}</td>`;
  const free = `<td class="gift">${esc(t('free').vi)}${t('free').sub ? ` <span class="tri">${esc(t('free').sub)}</span>` : ''}</td>`;
  const dash = '<td class="na">-</td>';
  const letters = ['A', 'B', 'C', 'D'];
  let li = 0;
  const used = [];
  const group = (key, cells) => {
    const letter = letters[li++];
    used.push(letter);
    return `<tr class="g"><td>${letter}. ${lblI(t(key))}</td>${cells}</tr>`;
  };
  const row = (i, label, cells) => `<tr><td>${i}. ${lblI(label)}</td>${cells}</tr>`;

  let tb = `<colgroup><col class="c0">${cols.map(() => '<col>').join('')}</colgroup><tr><th>${lbl(t('item'))}</th>${cols.map((r) => `<th>${esc(carName(db, r))}</th>`).join('')}</tr>`;
  tb += group('secA', cols.map((r) => cell(fm(r.A))).join(''));
  tb += row(1, t('list'), cols.map((r) => cell(fm(r.list))).join(''));
  tb += row(2, t('discount'), cols.map((r) => cell(r.discount ? '-' + fm(r.discount) : '0')).join(''));
  tb += group('secB', cols.map((r) => cell(fm(r.B))).join(''));
  const yRoad = fnum(first.r.roadYears);
  const B = [
    [t('tax'), (r) => cell(fm(r.tax))],
    [t('inspection'), (r) => cell(fm(r.inspection))],
    [t('road', { n: yRoad }), (r) => cell(fm(r.road))],
    [t('plate'), (r) => cell(fm(r.plate))],
    [t('tnds', { n: first.r.tndsYears }), (r) => cell(fm(r.tnds))],
  ];
  if (cols.some((r) => r.bodyShow)) B.push([t('body', { n: first.r.bodyYears }), (r) => (!r.bodyShow ? dash : r.bodyGift ? free : cell(fm(r.bodyFee)))]);
  B.forEach(([label, fn], i) => (tb += row(i + 1, label, cols.map(fn).join(''))));

  // quà: gộp theo tên, mỗi xe một cột
  const giftNames = [];
  for (const r of cols) for (const g of r.gifts) if (!giftNames.some((x) => x.name === g.name)) giftNames.push(g);
  if (giftNames.length) {
    tb += group('secC', cols.map((r) => (r.gifts.length ? (r.C ? cell(fm(r.C)) : free) : dash)).join(''));
    giftNames.forEach((g, i) => {
      tb += row(i + 1, trItem(g, L), cols.map((r) => {
        const mine = r.gifts.find((x) => x.name === g.name);
        return !mine ? dash : mine.price ? cell(fm(mine.price)) : free;
      }).join(''));
    });
  }
  const svcNames = [];
  for (const r of cols) for (const s of r.services) if (!svcNames.some((x) => x.name === s.name)) svcNames.push(s);
  if (svcNames.length) {
    tb += group('secD', cols.map((r) => cell(fm(r.D))).join(''));
    svcNames.forEach((s, i) => {
      tb += row(i + 1, trItem(s, L), cols.map((r) => {
        const mine = r.services.find((x) => x.name === s.name);
        return !mine ? dash : cell(mine.price ? fm(mine.price) : '-');
      }).join(''));
    });
  }
  const tot = t('total');
  tb += `<tr class="tot"><td>${esc(tot.vi)} (${used.join(' + ')})${tot.sub ? `<span class="tr">${esc(tot.sub)}</span>` : ''}</td>${cols.map((r) => cell(fm(r.total))).join('')}</tr>`;

  const q0 = first.q;
  const prov = first.r.province;
  const provSub = (prov.tr && prov.tr[L]) || prov.name;
  const cond = [inline(t(q0.owner === 'company' ? 'company' : 'personal')), `${esc(tr('regAt', 'vi', { p: prov.name }).vi)}${L !== 'vi' ? ' / ' + esc(tr('regAt', L, { p: provSub }).sub) : ''}`];
  if (cols.some((r) => r.version.type === 'van')) cond.push(inline(t(q0.biz ? 'biz' : 'nonBiz')));
  blocks.push(`${h2(2, 's2')}<table class="cmp">${tb}</table><div class="cond">${cond.join(' · ')}. ${inline(t('estNote'))}</div>`);

  // ---- 3. kế hoạch thanh toán & trả góp (nếu bật) ----
  let sec = 3;
  const payRows = payBlock(cols, { ...opts, db }, t, used);
  if (payRows) {
    blocks.push(`${h2(sec++, 'sPay')}${payRows}`);
  }

  // ---- điều khoản ----
  const list = (items) => `<ul>${items.map((x) => `<li>${lbl(x)}</li>`).join('')}</ul>`;
  const notes = (c.notes || []).map((x) => trText(x, L)).filter((x) => x.vi);
  if (opts.showValid) notes.push(t('validLine', { d: validDate }));
  const warranty = (c.warranty || []).map((x) => trText(x, L)).filter((x) => x.vi);
  const perks = (c.perks || []).map((x) => trText(x, L)).filter((x) => x.vi);
  const box = (key, items) => (items.length ? `<div class="bx"><h3>${lbl(t(key))}</h3>${list(items)}</div>` : '');
  blocks.push(`${h2(sec, 's3')}<div class="cols"><div>${box('notes', notes)}</div><div>${box('warranty', warranty)}${box('perks', perks)}</div></div>`);

  // ---- liên hệ, ký ----
  const ct = c.contact || {};
  const title = trText(ct.title, L);
  blocks.push(`<div class="sign"><div class="ct"><b>${inline(t('contact'))}</b><br>${esc(ct.name || '')}${title.vi ? ` – ${inline(title)}` : ''}<br>${inline(t('phone'))}: ${esc(ct.phone || '')}<br>Email: ${esc(ct.email || '')}<br>Website: ${esc(ct.websites || '')}</div>
    <div class="sg"><b>${esc(t('rep').vi)}</b>${t('rep').sub ? `<span class="tr">${esc(t('rep').sub)}</span>` : ''}<i>${inline(t('signHint'))}</i><div class="ln">&nbsp;</div></div></div>`);

  const footer = (n, total) => `<div class="ft"><span><b>${esc(d.label)}</b> · ${esc(d.address)} · ${esc(d.hotline)}</span><span>${esc(t('page', { n, t: total }).vi)}${L !== 'vi' ? ' / ' + esc(t('page', { n, t: total }).sub) : ''}</span></div>`;
  return { header, blocks, footer };
}

// Xếp các khối vào từng trang A4, khối không vừa trang hiện tại thì sang trang mới
export function paginate({ header, blocks, footer }) {
  const host = document.createElement('div');
  host.className = 'pdf-host';
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${PAGE_W}px;`;
  document.body.appendChild(host);
  const pages = [];
  const newPage = (withHeader) => {
    const p = document.createElement('div');
    p.className = 'pdfpage' + (withHeader ? '' : ' cont');
    p.innerHTML = `<div class="pbody">${withHeader ? header : ''}</div>`;
    host.appendChild(p);
    pages.push(p);
    return p.querySelector('.pbody');
  };
  const over = (b) => b.scrollHeight > b.clientHeight + 1;
  let body = newPage(true);
  for (const html of blocks) {
    let wrap = document.createElement('div');
    wrap.className = 'blk';
    wrap.innerHTML = html;
    body.appendChild(wrap);
    // bảng dự toán dài: cắt theo dòng để lấp chỗ trống cuối trang, phần còn lại sang trang sau (lặp lại dòng tiêu đề)
    while (over(body)) {
      const rest = splitTable(body, wrap, over);
      if (rest) {
        body = newPage(false);
        body.appendChild(rest);
        wrap = rest;
        continue;
      }
      if (body.children.length > 1) {
        body.removeChild(wrap);
        body = newPage(false);
        body.appendChild(wrap);
        if (over(body) && wrap.querySelector('table.cmp')) continue;
      }
      break;
    }
  }
  const total = pages.length;
  const out = pages.map((p, i) => {
    p.insertAdjacentHTML('beforeend', footer(i + 1, total));
    return p.outerHTML;
  });
  host.remove();
  return out;
}

// Cắt bớt dòng cuối của bảng cho vừa trang; trả về khối chứa phần còn lại, hoặc null nếu không cắt được
function splitTable(body, wrap, over) {
  const table = wrap.querySelector('table.cmp');
  if (!table) return null;
  const tbody = table.tBodies[0];
  const rows = [...tbody.rows];
  const head = rows[0];
  const cond = wrap.querySelector('.cond');
  if (cond) cond.remove();
  const moved = [];
  const minRows = 4; // giữ ít nhất vài dòng dữ liệu trên trang hiện tại
  while (over(body) && tbody.rows.length - 1 > minRows) {
    const r = tbody.rows[tbody.rows.length - 1];
    moved.unshift(r);
    r.remove();
  }
  // không để dòng tiêu đề nhóm (A, B, C, D) nằm cuối trang
  while (tbody.rows.length - 1 > minRows && tbody.rows[tbody.rows.length - 1].classList.contains('g')) {
    const r = tbody.rows[tbody.rows.length - 1];
    moved.unshift(r);
    r.remove();
  }
  if (over(body) || !moved.length) {
    for (const r of moved) tbody.appendChild(r);
    if (cond) wrap.appendChild(cond);
    return null;
  }
  const rest = document.createElement('div');
  rest.className = 'blk';
  const t2 = table.cloneNode(false);
  const cg = table.querySelector('colgroup');
  if (cg) t2.appendChild(cg.cloneNode(true));
  const tb2 = document.createElement('tbody');
  tb2.appendChild(head.cloneNode(true));
  for (const r of moved) tb2.appendChild(r);
  t2.appendChild(tb2);
  rest.appendChild(t2);
  if (cond) rest.appendChild(cond);
  return rest;
}

// Chụp từng trang thành ảnh JPEG rồi ghép PDF
export async function pagesToPdf(pageEls, scale = 2.5) {
  if (!window.html2canvas) throw new Error('Thiếu thư viện tạo ảnh');
  const host = document.createElement('div');
  host.className = 'pdf-host';
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${PAGE_W}px;`;
  document.body.appendChild(host);
  try {
    const out = [];
    for (const el of pageEls) {
      const clone = el.cloneNode(true);
      clone.style.transform = 'none'; // bỏ thu nhỏ của khung xem trước
      host.innerHTML = '';
      host.appendChild(clone);
      await Promise.all([...clone.querySelectorAll('img')].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
      const canvas = await window.html2canvas(clone, { scale, backgroundColor: '#ffffff', useCORS: true, logging: false, width: PAGE_W, height: PAGE_H });
      const blob = await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Không tạo được trang PDF'))), 'image/jpeg', 0.92));
      out.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height });
      canvas.width = canvas.height = 0; // giải phóng bộ nhớ trên iPhone
    }
    return jpegPagesToPdf(out);
  } finally {
    host.remove();
  }
}

// Bảng kế hoạch thanh toán & trả góp: mỗi xe một cột, dùng chung cọc, khoản thêm, tỷ lệ/thời hạn vay
function payBlock(cols, opts, t, used) {
  const L = opts.lang || 'vi';
  const lblI = (x) => `${esc(x.vi)}${x.sub ? ` <span class="tri">${esc(x.sub)}</span>` : ''}`;
  if (!opts.pay && !opts.loan) return '';
  const bank = opts.loan && opts.loan.bank;
  const data = cols.map((r) => {
    const ln = opts.loan ? resolveLoan(r.carPrice, opts.loan) : null;
    const sc = ln && bank ? loanSchedule({ principal: ln.amount, months: ln.years * 12, promoRate: bank.promoRate, promoMonths: bank.promoMonths, afterRate: bank.afterRate }) : null;
    const p = opts.pay ? payPlan(r, ln ? ln.amount : 0, { ...opts.pay, car: null, other: null }) : null;
    return { r, ln, sc, p };
  });
  const cell = (v, cls = '') => `<td${cls ? ` class="${cls}"` : ''}>${v}</td>`;
  const cells = (fn, cls) => data.map((x) => cell(fn(x), cls)).join('');
  const row = (label, fn, cls = '', trCls = '') => `<tr${trCls ? ` class="${trCls}"` : ''}><td>${label}</td>${cells(fn, cls)}</tr>`;
  const blank = data.map(() => '<td></td>').join('');
  let tb = `<colgroup><col class="c0">${cols.map(() => '<col>').join('')}</colgroup><tr><th>${lblI(t('item'))}</th>${cols.map((r) => `<th>${esc(versionLabel(opts.db, r.version))}${r.premiumColor ? ' · ' + esc(r.color.name) : ''}</th>`).join('')}</tr>`;
  const tot = t('total');
  tb += `<tr class="g"><td>${esc(tot.vi)} (${used.join(' + ')})${tot.sub ? ` <span class="tri">${esc(tot.sub)}</span>` : ''}</td>${cells((x) => fm(x.r.total))}</tr>`;
  const ratioTxt = (x) => (x.ln.manualAmount ? null : fnum(Math.round(x.ln.ratio * 10) / 10));
  const sameRatio = data.every((x) => x.ln && ratioTxt(x) && ratioTxt(x) === ratioTxt(data[0]));
  const bankLabel = () => (sameRatio ? t('bBank', { n: ratioTxt(data[0]) }) : t('bBankAmt'));
  let n = 0;
  if (opts.pay) {
    const p0 = data[0].p;
    const paidTag = `<span class="ptg ok">${esc(t('pPaid').vi)}</span>`;
    if (data.some((x) => x.p.deposit)) tb += row(`${++n}. ${lblI(t('pDeposit'))}${p0.depositPaid ? ' ' + paidTag : ''}`, (x) => fm(x.p.deposit), p0.depositPaid ? 'ok' : '');
    if (p0.extras.length) {
      tb += row(`${++n}. ${lblI(t('pExtra'))} ${paidTag}`, (x) => fm(x.p.extraSum), 'ok');
      if (p0.extras.length > 1) p0.extras.forEach((e) => (tb += `<tr><td class="ind">• ${esc(e.name || 'Thanh toán thêm')}</td>${data.map(() => cell(fm(e.amount))).join('')}</tr>`));
    }
    const rest = used.slice(1).join(' + ');
    const bcd = data.every((x) => x.p.otherIsBCD);
    const otherT = bcd ? { vi: t('payOther').vi.replace('B + C + D', rest), sub: t('payOther').sub.replace('B + C + D', rest) } : t('pOtherRest');
    tb += row(`${++n}. ${lblI(t('pDue'))}`, (x) => fm(x.p.due), '', 'due');
    tb += `<tr><td class="ind">• ${lblI(t('pCar'))}</td>${cells((x) => fm(x.p.car))}</tr>`;
    tb += `<tr><td class="ind">• ${lblI(otherT)}</td>${cells((x) => fm(x.p.other))}</tr>`;
    if (opts.loan) tb += row(`${++n}. ${lblI(bankLabel())}`, (x) => fm(x.p.bank), 'bk');
  }
  if (opts.loan && data[0].ln) {
    const y = data[0].ln.years;
    const h = t('bLoanSec', { n: y, m: y * 12 });
    tb += `<tr class="g"><td>${lblI(h)}</td>${blank}</tr>`;
    if (!opts.pay) tb += row(lblI(bankLabel()), (x) => fm(x.ln.amount), 'bk');
    tb += row(lblI(t('bPrep')), (x) => fm(x.r.total - x.ln.amount));
    if (bank && (bank.promoRate || bank.afterRate)) {
      const two = bank.promoMonths > 0 && bank.promoMonths < y * 12 && bank.promoRate !== bank.afterRate;
      const rv = two ? t('rateVal', { a: fnum(bank.promoRate), b: fnum(bank.afterRate), m: bank.promoMonths }) : t('lPerYear', { a: fnum(bank.promoMonths >= y * 12 ? bank.promoRate : bank.afterRate || bank.promoRate) });
      tb += `<tr><td colspan="${cols.length + 1}" class="rate">${esc(t('rate').vi)}: <b>${esc(rv.vi)}</b>${rv.sub ? ` <span class="tri">${esc(t('rate').sub)}: ${esc(rv.sub)}</span>` : ''}</td></tr>`;
      tb += row(lblI(t('firstPay')), (x) => fm(x.sc.first));
      if (two) tb += row(lblI(t('bAfter', { n: bank.promoMonths + 1 })), (x) => fm(x.sc.afterPromo));
      tb += row(lblI(t('bLast')), (x) => fm(x.sc.last));
    }
  }
  const note = opts.loan ? `<div class="cond">${esc(t('loanNote').vi)}${t('loanNote').sub ? ' / ' + esc(t('loanNote').sub) : ''}</div>` : '';
  return `<table class="cmp pay">${tb}</table>${note}`;
}
