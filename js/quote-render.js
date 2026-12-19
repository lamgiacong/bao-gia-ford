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
    // Quà có giá: từng dòng. Quà tặng: xếp 2 cột cho ảnh gọn, đỡ dài
    const paid = r.gifts.filter((g) => g.price);
    const freeG = r.gifts.filter((g) => !g.price);
    paid.forEach((g, i) => (h += row(i + 1, trItem(g, L), num(g.price))));
    if (freeG.length) {
      h += `<tr><td class="k">${paid.length ? '+' : ''}</td><td colspan="2"><div class="gifts">${freeG.map((g) => `<div>${ic('check')}<span>${lbl(trItem(g, L))}</span></div>`).join('')}</div></td></tr>`;
    }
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
  if (opts.payPlan) {
    const other = r.total - r.A;
    const rest = used.slice(1).join(' + ');
    const t = (k) => tr(k, L);
    const otherT = { vi: t('payOther').vi.replace('B + C + D', rest), sub: t('payOther').sub.replace('B + C + D', rest) };
    let rows = '';
    if (loan) {
      rows += row(1, t('payCarOwn'), num(r.A - loan.amount));
      rows += row(2, t('payBank'), num(loan.amount));
      rows += row(3, otherT, num(other));
    } else {
      rows += row(1, t('payCar'), num(r.A));
      rows += row(2, otherT, num(other));
    }
    h += `<table class="plan"><tr class="sec"><td class="k">${ic('wallet')}</td><td colspan="2">${lbl(t('payPlan'))}</td></tr>${rows}</table>`;
  }
  if (loan) {
    const t = (k, v) => tr(k, L, v);
    const val = (s) => `<td class="n">${s}</td>`;
    const rv = t('rateVal', { a: fnum(loan.promoRate), b: fnum(loan.afterRate), m: loan.promoMonths });
    h += `<table class="plan"><tr class="sec"><td class="k">${ic('bank')}</td><td colspan="2">${lbl(t('loanTitle'))}</td></tr>
      ${row(1, t('loanAmount', { n: loan.ratio }), num(loan.amount))}
      ${row(2, t('prepare'), num(r.total - loan.amount))}
      ${row(3, t('term'), val(inline(t('termVal', { n: loan.years }))))}
      <tr><td class="k">4</td><td colspan="2">${lbl(t('rate'))}: <b>${esc(rv.vi)}</b>${rv.sub ? `<span class="zh">${esc(rv.sub)}</span>` : ''}</td></tr>
      ${row(5, t('firstPay'), num(loan.first))}
      ${loan.afterPromo ? row(6, t('afterPay', { n: loan.promoMonths + 1 }), num(loan.afterPromo)) : ''}
      </table><div class="small">${lbl(t('loanNote'))}</div>`;
  }
  if (opts.showValid) {
    const until = dmy(addDays(opts.dateISO, Number(opts.validDays) || 0));
    const v = tr('valid', L, { d: until });
    h += `<div class="foot">${ic('calendar')}<span>${esc(v.vi)}${v.sub ? '<br>' + esc(v.sub) : ''}</span></div>`;
  }
  const sl = tr('slogan', L);
  h += `<div class="slogan">${esc(sl.vi)}${sl.sub ? `<small>${esc(sl.sub)}</small>` : ''}</div>`;
  return h;
}
