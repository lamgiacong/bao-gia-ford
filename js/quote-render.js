// Dựng ảnh báo giá (HTML) để xem trước và xuất PNG gửi Zalo.
import { ic, fm, esc, dmy, addDays, fnum } from './util.js';
import { tr, trItem } from './i18n.js';
import { versionLabel } from './calc.js';

function lbl(t, cls = 'zh') {
  return `${esc(t.vi)}${t.sub ? `<span class="${cls}">${esc(t.sub)}</span>` : ''}`;
}
function inline(t) {
  return `${esc(t.vi)}${t.sub ? ' / ' + esc(t.sub) : ''}`;
}

/**
 * opts: { lang, dealer, number, dateISO, showValid, validDays, payPlan, loan }
 * loan: { ratio, amount, years, promoRate, promoMonths, afterRate, first, afterPromo } | null
 */
export const PAPER_W = 480;

export function renderQuote(db, q, r, opts) {
  const L = opts.lang || 'vi';
  const d = opts.dealer;
  const free = tr('free', L);
  const freeCell = `<td class="gift">${lbl(free)}</td>`;
  const prov = r.province;
  const provSub = (prov.tr && prov.tr[L]) || prov.name;

  // Chỉ in tên màu khi màu có giá niêm yết cao hơn; màu thường thì không ghi gì
  const colorTxt = r.premiumColor ? ` · ${esc(r.color.name)}` : '';
  const owner = tr(q.owner === 'company' ? 'company' : 'personal', L);
  const reg = { vi: tr('regAt', 'vi', { p: prov.name }).vi, sub: L !== 'vi' ? tr('regAt', L, { p: provSub }).sub : '' };
  const meta = [`<span>${ic('user')}${inline(owner)}</span>`, `<span>${ic('pin')}${inline(reg)}</span>`];
  if (r.version.type === 'van') meta.push(`<span>${ic('car')}${inline(tr(q.biz ? 'biz' : 'nonBiz', L))}</span>`);

  const letters = ['A', 'B', 'C', 'D', 'E'];
  let li = 0;
  const sec = (icon, key, valueCell) => {
    const t = tr(key, L);
    const letter = letters[li++];
    return { letter, html: `<tr class="sec"><td class="k">${ic(icon)}</td><td>${letter}. ${lbl(t)}</td>${valueCell}</tr>` };
  };
  const row = (i, t, val) => `<tr><td class="k">${i}</td><td>${lbl(t)}</td>${val}</tr>`;
  const num = (n) => `<td class="n">${fm(n)}</td>`;

  let h = `<div class="head"><img src="${esc(d.logo)}" alt="">
    <div class="r"><b>${lbl(tr('sub', L))}</b>
    ${inline(tr('date', L))}: ${dmy(opts.dateISO)}<br>${inline(tr('no', L))}: ${esc(opts.number)}</div></div>
    <h2>${esc(tr('title', L).vi)}${L !== 'vi' ? `<small>${esc(tr('title', L).sub)}</small>` : ''}</h2>
    <div class="car">Ford ${esc(versionLabel(db, r.version))}${colorTxt}</div>
    <div class="meta">${meta.join('')}</div><table>`;

  const used = [];
  const sA = sec('car', 'secA', num(r.A));
  used.push(sA.letter);
  h += sA.html + row(1, tr('list', L), num(r.list));
  if (r.discount) h += row(2, tr('discount', L), `<td class="n">-${fm(r.discount)}</td>`);

  const sB = sec('shield', 'secB', num(r.B));
  used.push(sB.letter);
  h += sB.html;
  const B = [
    [tr('tax', L), num(r.tax)],
    [tr('inspection', L), num(r.inspection)],
    [tr('road', L, { n: fnum(r.roadYears) }), num(r.road)],
    [tr('plate', L), num(r.plate)],
    [tr('tnds', L, { n: r.tndsYears }), num(r.tnds)],
  ];
  if (r.bodyShow) B.push([tr('body', L, { n: r.bodyYears }), r.bodyGift ? freeCell : num(r.bodyFee)]);
  B.forEach((x, i) => (h += row(i + 1, x[0], x[1])));

  if (r.gifts.length) {
    const allFree = r.C === 0;
    const sC = sec('gift', 'secC', allFree ? freeCell : num(r.C));
    used.push(sC.letter);
    h += sC.html;
    r.gifts.forEach((g, i) => (h += row(i + 1, trItem(g, L), g.price ? num(g.price) : freeCell)));
  }
  if (r.services.length) {
    const sD = sec('clipboard', 'secD', num(r.D));
    used.push(sD.letter);
    h += sD.html;
    r.services.forEach((s, i) => (h += row(i + 1, trItem(s, L), s.price ? num(s.price) : `<td class="n">-</td>`)));
  }
  const tot = tr('total', L);
  h += `</table><div class="grand"><span>${esc(tot.vi)}<br>(${used.join(' + ')})${tot.sub ? `<span class="zh">${esc(tot.sub)}</span>` : ''}</span><b>${fm(r.total)}</b></div>`;

  const loan = opts.loan;
  const t = (k, v) => tr(k, L, v);
  const bigB = (txt) => esc(txt).replace(/\[\[(.+?)\]\]/g, '<b>$1</b>');
  const pct = (x) => fnum(Math.round(x * 10) / 10);
  if (opts.pay) {
    const p = opts.pay;
    const rest = used.slice(1).join(' + ');
    const otherT = p.otherIsBCD ? { vi: t('payOther').vi.replace('B + C + D', rest), sub: t('payOther').sub.replace('B + C + D', rest) } : t('pOtherRest');
    const tag = (cls, key) => `<span class="ptag ${cls}">${inline(t(key))}</span>`;
    const step = (dot, dotCls, title, tagHtml, value, extra = '') =>
      `<div class="pst"><div class="pdot ${dotCls}">${dot}</div><div class="pt"><div class="ptt">${lbl(title)}</div>${extra}${tagHtml}</div><div class="pv">${fm(value)}</div></div>`;
    let h2 = `<div class="psec">${ic('wallet')}<span>${lbl(t('payPlan'))}</span></div>`;
    const due = p.customer - p.paid; // khách còn phải trả (gồm cọc nếu chưa nộp)
    if (p.bank || p.paid) {
      const w = (n) => ((n / r.total) * 100).toFixed(2) + '%';
      h2 += `<div class="pbar"><i style="width:${w(p.paid)};background:#138a4b"></i><i style="width:${w(due)};background:#e0782f"></i><i style="width:${w(p.bank)};background:#8fb8e3"></i></div>
        <div class="plegend">${p.paid ? `<span><i style="background:#138a4b"></i>${inline(t('pPaid'))}</span>` : ''}<span><i style="background:#e0782f"></i>${inline(t('pDueL'))}</span>${p.bank ? `<span><i style="background:#8fb8e3"></i>${inline(t('pBankL', { n: pct(loan ? loan.ratio : 0) }))}</span>` : ''}</div>`;
    }
    let n = 0;
    const no = () => ++n;
    if (p.deposit) h2 += step(p.depositPaid ? '✓' : no(), p.depositPaid ? 'ok' : '', t('pDeposit'), tag(p.depositPaid ? 'ok' : 'no', p.depositPaid ? 'pPaid' : 'pUnpaid'), p.deposit);
    if (p.deposit && p.depositPaid) n++;
    if (p.extras.length) {
      const named = p.extras.length > 1 || (p.extras[0].name && p.extras[0].name !== 'Thanh toán thêm');
      const list = named ? `<div class="psub">${p.extras.map((x) => `<div class="prw"><span>• ${esc(x.name || 'Thanh toán thêm')}</span><b>${fm(x.amount)}</b></div>`).join('')}</div>` : '';
      n++;
      h2 += step('✓', 'ok', t('pExtra'), tag('ok', 'pPaid'), p.extraSum, list);
    }
    const dueT = t('pDue');
    h2 += `<div class="pst pdue-row"><div class="pdot due">${no()}</div><div class="pdue"><div class="ph"><span>${lbl(dueT)}</span><b>${fm(p.shown)}</b></div><div class="psub">
      <div class="prw"><span>• ${lbl(t('pCar'))}</span><b>${fm(p.car)}</b></div>
      <div class="prw"><span>• ${lbl(otherT)}</span><b>${fm(p.other)}</b></div></div></div></div>`;
    if (p.bank) h2 += step(no(), 'bk', t('payBank'), tag('bk', 'pBankPays'), p.bank);
    h += `<div class="pplan">${h2}</div>`;
  }
  if (loan) {
    const yrs = t('termVal', { n: loan.years });
    const pctT = loan.manualAmount ? t('lPctAbout', { n: Math.round(loan.ratio) }) : t('lPct', { n: pct(loan.ratio) });
    const tile = (k, v, sub) => `<div class="ptile"><small>${lbl(t(k), 'zs')}</small><b>${v}</b><em>${inline(sub)}</em></div>`;
    let h2 = `<div class="psec">${ic('bank')}<span>${lbl(t('loanTitle'))}</span></div><div class="ptiles">
      ${tile('lLoan', fm(loan.amount), pctT)}${tile('term', esc(yrs.vi), t('lMonths', { n: loan.years * 12 }))}${tile('lPrep', fm(r.total - loan.amount), t('lPrepSub'))}</div>`;
    const bx = (x) => `[[${fm(x)}]]`;
    const two = loan.afterPromo && loan.promoMonths > 0 && loan.promoRate !== loan.afterRate;
    const lines = (o) => `${bigB(o.vi)}${o.sub ? `<span class="zs">${bigB(o.sub)}</span>` : ''}`;
    if (two) {
      h2 += `<div class="prate"><div class="p1"><small>${inline(t('lRange', { m: loan.promoMonths }))}</small><div class="pct">${lbl(t('lPerYear', { a: fnum(loan.promoRate) }), 'zs')}</div><div class="m">${lbl(t('lFirst'), 'zs')}<br><b>${fm(loan.first)}</b></div></div>
        <div class="p2"><small>${inline(t('lFrom', { n: loan.promoMonths + 1 }))}</small><div class="pct">${lbl(t('lPerYear', { a: fnum(loan.afterRate) }), 'zs')}</div><div class="m">${lines(t('lLater', { n: loan.promoMonths + 1, x: bx(loan.afterPromo), y: bx(loan.last) }))}</div></div></div>`;
    } else {
      const rate = loan.promoMonths >= loan.years * 12 || !loan.afterPromo ? loan.promoRate : loan.afterRate;
      h2 += `<div class="prate"><div class="p1"><small>${inline(t('lWhole'))}</small><div class="pct">${lbl(t('lPerYear', { a: fnum(rate) }), 'zs')}</div><div class="m">${lbl(t('lFirst'), 'zs')}<br><b>${fm(loan.first)}</b></div></div>
        <div class="p2"><small>&nbsp;</small><div class="m" style="margin-top:6px">${lines(t('lDecr', { y: bx(loan.last) }))}</div></div></div>`;
    }
    h2 += `<div class="small">${lbl(t('loanNote'))}</div>`;
    h += h2;
  }
  if (opts.showValid) {
    const until = dmy(addDays(opts.dateISO, Number(opts.validDays) || 0));
    const v = tr('valid', L, { d: until });
    h += `<div class="foot">${ic('calendar')}<span>${esc(v.vi)}${v.sub ? '<br>' + esc(v.sub) : ''}</span></div>`;
  }
  if (opts.showContact && (d.hotline || d.website)) {
    const web = d.website ? (/^https?:\/\//.test(d.website) ? d.website : 'https://' + d.website) : '';
    h += `<div class="pcontact">${d.hotline ? `<div>${ic('phone')}Hotline 24/7: <b>${esc(d.hotline)}</b></div>` : ''}${web ? `<div>${ic('globe')}Website: <b>${esc(web)}</b></div>` : ''}</div>`;
  }
  const sl = tr('slogan', L);
  h += `<div class="slogan">${esc(sl.vi)}${sl.sub ? `<small>${esc(sl.sub)}</small>` : ''}</div>`;
  return h;
}
