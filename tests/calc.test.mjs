import test from 'node:test';
import assert from 'node:assert/strict';
import { seedDb } from '../js/data.js';
import { computeQuote, loanSchedule, currentPolicy } from '../js/calc.js';

const db = seedDb();
const free = [{ name: 'Lót thùng', price: 0, on: true }];
const svc = db.services.map((s) => ({ ...s, on: s.defaultOn }));

function q(over) {
  return { versionId: 'xls42', colorIdx: 0, owner: 'personal', biz: false, provinceId: 'bn', discount: 80e6,
    gifts: free, services: svc, body: { show: true, rate: 0.0121, years: 1, gift: false }, roadYears: 1, tndsYears: 1, ...over };
}

test('XLS AT 4x2, Bắc Ninh, giảm 80tr, có BHTV', () => {
  const r = computeQuote(db, q());
  assert.equal(r.tax, 44_040_000);
  assert.equal(r.B, 55_336_600);
  assert.equal(r.total, 705_236_600);
});

test('XLS AT 4x2 giảm 70tr', () => {
  assert.equal(computeQuote(db, q({ discount: 70e6 })).total, 715_357_600);
});

test('Transit Trend công ty giảm 70tr, không BHTV', () => {
  const r = computeQuote(db, q({ versionId: 'trtrend', owner: 'company', discount: 70e6, gifts: [], body: { show: false, years: 1 } }));
  assert.equal(r.total, 864_517_000);
});

test('Transit theo chính sách 18/12', () => {
  const t = (id) => computeQuote(db, q({ versionId: id, owner: 'company', discount: currentPolicy(db, id).discount, gifts: [], body: { show: false, years: 1 } })).total;
  assert.equal(t('trtrend'), 849_517_000);
  assert.equal(t('trpre'), 943_357_000);
  assert.equal(t('trpre18'), 1_032_197_000);
});

test('BHTV xe con tối thiểu 8.050.000', () => {
  const r = computeQuote(db, q({ versionId: 'tetrend', discount: 105e6, body: { show: true, rate: 0.01, years: 1 } }));
  assert.equal(r.bodyFee, 8_050_000);
  const r2 = computeQuote(db, q({ versionId: 'tetrend', discount: 105e6, body: { show: true, rate: 0.01, years: 2 } }));
  assert.equal(r2.bodyFee, 16_100_000);
});

test('BHTV tặng hoặc ẩn không cộng vào tổng', () => {
  const base = computeQuote(db, q({ body: { show: false, years: 1 } })).total;
  assert.equal(computeQuote(db, q({ body: { show: true, rate: 0.0121, years: 1, gift: true } })).total, base);
});

test('Territory Titanium tính thuế theo giá nhập tay 750tr', () => {
  const r = computeQuote(db, q({ versionId: 'tetita', discount: 0 }));
  assert.equal(r.tax, 75_000_000);
});

test('Đường bộ 1,5 năm, TNDS 2 năm', () => {
  const r = computeQuote(db, q({ roadYears: 1.5, tndsYears: 2 }));
  assert.equal(r.road, 3_240_000);
  assert.equal(r.tnds, 960_000);
});

test('Trả góp dư nợ giảm dần', () => {
  const s = loanSchedule({ principal: 524_800_000, months: 84, promoRate: 7.5, promoMonths: 12, afterRate: 10.5 });
  assert.equal(s.first, 9_527_619);
  assert.equal(s.afterPromo, 10_183_619);
  assert.equal(s.last, 6_302_286);
  assert.equal(s.totalInterest, 180_446_857);
});
