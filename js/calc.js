// Tính toán thuần (không đụng giao diện) để chạy được cả trong trình duyệt và node --test.

export const round = (n) => Math.round(n);

export function findVersion(db, id) {
  return db.versions.find((v) => v.id === id);
}
export function lineOf(db, version) {
  return db.lines.find((l) => l.id === version.lineId);
}
export function versionLabel(db, version) {
  const line = lineOf(db, version);
  return `${line ? line.name : ''} ${version.name}`.trim();
}

// Giá tính thuế: ưu tiên giá nhập tay, nếu không lấy giá màu cao nhất
export function taxBase(version) {
  if (version.taxOverride) return version.taxOverride;
  return Math.max(...version.colors.map((c) => c.price));
}

export function taxRate(db, version, province) {
  if (version.type === 'van') return db.fees.vanTaxRate;
  if (version.type === 'pickup') return province.ratePickup;
  return province.rateCar;
}

export function plateFee(version, province) {
  return version.type === 'car' ? province.plateCar : province.plateOther;
}

export function defaultBodyRate(db, version) {
  if (version.bodyRate != null && version.bodyRate !== '') return Number(version.bodyRate);
  return db.fees.bodyRate[version.type] ?? 0.01;
}

export function roadFeeYear(db, version, owner) {
  const grp = db.roadFees.find((r) => r.id === version.roadGroup) || db.roadFees[0];
  return owner === 'company' ? grp.company : grp.personal;
}

export function tndsYear(db, version, biz) {
  const grp = db.tndsFees.find((r) => r.id === version.tndsGroup) || db.tndsFees[0];
  return biz ? grp.biz : grp.nonBiz;
}

// Phí bảo hiểm thân vỏ một năm: xe con có mức tối thiểu
export function bodyYear(db, version, carPrice, rate) {
  const fee = round(carPrice * rate);
  if (version.type === 'car') return Math.max(fee, db.fees.bodyMinCar);
  return fee;
}

/**
 * q: trạng thái báo giá
 *  versionId, colorIdx, owner ('personal'|'company'), biz (bool), provinceId, discount,
 *  gifts [{name, price, on}], services [{name, price, on}],
 *  body {show, rate, years, gift}, roadYears, tndsYears
 */
export function computeQuote(db, q) {
  const version = findVersion(db, q.versionId);
  const province = db.provinces.find((p) => p.id === q.provinceId) || db.provinces[0];
  const color = version.colors[q.colorIdx] || version.colors[0];
  const list = color.price;
  const discount = Number(q.discount) || 0;
  const carPrice = list - discount;

  const base = taxBase(version);
  const rate = taxRate(db, version, province);
  const tax = round(base * rate);
  const inspection = db.fees.inspection;
  const roadYears = Number(q.roadYears) || 0;
  const tndsYears = Number(q.tndsYears) || 0;
  const road = round(roadFeeYear(db, version, q.owner) * roadYears);
  const plate = plateFee(version, province);
  const tnds = round(tndsYear(db, version, q.biz) * tndsYears);

  const body = q.body || {};
  const bodyYears = Number(body.years) || 0;
  const bodyRate = body.rate != null ? Number(body.rate) : defaultBodyRate(db, version);
  const bodyFee = bodyYear(db, version, carPrice, bodyRate) * bodyYears;
  // Thân vỏ được tặng: hiện chữ "Tặng", không cộng tiền. Ẩn: không cộng.
  const bodyCharged = body.show && !body.gift ? bodyFee : 0;

  const B = tax + inspection + road + plate + tnds + bodyCharged;
  const gifts = (q.gifts || []).filter((g) => g.on);
  const C = gifts.reduce((s, g) => s + (Number(g.price) || 0), 0);
  const services = (q.services || []).filter((s) => s.on);
  const D = services.reduce((s, x) => s + (Number(x.price) || 0), 0);
  const A = carPrice;
  const total = A + B + C + D;

  return {
    version, province, color, list, discount, carPrice,
    taxBase: base, taxRate: rate, tax, inspection, road, roadYears, plate, tnds, tndsYears,
    bodyRate, bodyYears, bodyFee, bodyCharged, bodyShow: !!body.show, bodyGift: !!body.gift,
    gifts, services, A, B, C, D, total,
    premiumColor: color.price > Math.min(...version.colors.map((c) => c.price)),
  };
}

/**
 * Trả góp dư nợ giảm dần, gốc chia đều.
 * principal, months, promoRate (%/năm), promoMonths, afterRate (%/năm)
 */
export function loanSchedule({ principal, months, promoRate, promoMonths, afterRate }) {
  const rows = [];
  const pmt = principal / months;
  let remaining = principal;
  let totalInterest = 0;
  for (let m = 1; m <= months; m++) {
    const r = (m <= promoMonths ? promoRate : afterRate) / 100 / 12;
    const interest = remaining * r;
    totalInterest += interest;
    rows.push({ month: m, principal: pmt, interest, pay: pmt + interest, remaining: remaining - pmt });
    remaining -= pmt;
  }
  return {
    rows,
    first: rows[0] ? round(rows[0].pay) : 0,
    afterPromo: rows[promoMonths] ? round(rows[promoMonths].pay) : null,
    last: rows.length ? round(rows[rows.length - 1].pay) : 0,
    totalInterest: round(totalInterest),
  };
}

// Khoản vay tính trên giá xe sau giảm, làm tròn xuống tới 100.000đ
export function loanAmount(carPrice, ratio) {
  return Math.floor((carPrice * ratio) / 100_000) * 100_000;
}

// Chính sách hiện hành của một phiên bản: tìm trong lịch sử, bản mới nhất có xe đó
export function currentPolicy(db, versionId) {
  const sorted = [...db.policies].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  for (const p of sorted) {
    if (p.items[versionId]) return { ...p.items[versionId], date: p.date };
  }
  return null;
}

// ---------- Kế hoạch thanh toán & trả góp trên báo giá ----------
export const DEFAULT_DEPOSIT = 20_000_000;
export const DEFAULT_LOAN_RATIO = 80;
export const DEFAULT_LOAN_YEARS = 7;

// loan: { ratio, amount, years } (null = dùng mặc định / tự tính)
export function resolveLoan(carPrice, loan = {}) {
  const years = loan.years || DEFAULT_LOAN_YEARS;
  if (loan.amount) {
    const amount = Math.min(loan.amount, carPrice);
    return { amount, years, manualAmount: true, ratio: carPrice ? (amount / carPrice) * 100 : 0 };
  }
  const ratio = loan.ratio || DEFAULT_LOAN_RATIO;
  return { amount: loanAmount(carPrice, ratio / 100), years, manualAmount: false, ratio };
}

/**
 * Chia tổng lăn bánh theo thứ tự: 1 đặt cọc → 2 các khoản thanh toán thêm → 3 còn cần thanh toán
 * (phần còn lại tiền xe + đăng ký, phụ kiện, dịch vụ) → 4 ngân hàng giải ngân.
 * pay: { deposit, depositPaid, extras: [{ name, amount }], car, other } (null = tự tính)
 */
export function payPlan(r, bank, pay = {}) {
  const deposit = pay.deposit ?? DEFAULT_DEPOSIT;
  const extras = (pay.extras || []).filter((x) => x.amount > 0);
  const extraSum = extras.reduce((s, x) => s + x.amount, 0);
  const due = r.total - bank - deposit - extraSum;
  const carAuto = Math.max(0, Math.min(due, r.A - bank - deposit - extraSum));
  // Dòng đăng ký bình thường tự nhảy theo tiền xe; sửa tay thì giữ số anh nhập, tiền xe không đổi.
  // Khi đó "còn cần thanh toán" hiển thị = tiền xe + đăng ký, lệch so với tổng thì chỉ cảnh báo.
  const carManual = pay.car != null;
  const car = carManual ? pay.car : carAuto;
  const otherAuto = due - car;
  const otherManual = pay.other != null;
  const other = otherManual ? pay.other : otherAuto;
  const shown = car + other;
  const diff = shown - due;
  const paid = (pay.depositPaid ? deposit : 0) + extraSum;
  let error = '';
  if (due < 0) error = `Tiền cọc và các khoản đã thanh toán vượt số khách phải trả ${fmv(-due)}`;
  else if (!otherManual && other < 0) error = `Phần còn lại tiền xe vượt số còn cần thanh toán ${fmv(-other)}`;
  return {
    deposit, depositPaid: !!pay.depositPaid, extras, extraSum, bank, due, carAuto, car, carManual, otherAuto, otherManual, other, shown, diff,
    otherIsBCD: other === r.total - r.A, paid, customer: r.total - bank, error,
  };
}

function fmv(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
