import test from 'node:test';
import assert from 'node:assert/strict';
import { payPlan, resolveLoan } from '../js/calc.js';

const r = { total: 725_478_600, A: 666_000_000 };

test('trả góp mặc định 80%, 7 năm', () => {
  const L = resolveLoan(666_000_000, {});
  assert.equal(L.amount, 532_800_000);
  assert.equal(L.years, 7);
  assert.equal(L.manualAmount, false);
});

test('số tiền vay nhập tay thắng tỷ lệ', () => {
  const L = resolveLoan(666_000_000, { ratio: 70, amount: 500_000_000 });
  assert.equal(L.amount, 500_000_000);
  assert.equal(L.manualAmount, true);
  assert.ok(Math.abs(L.ratio - 75.08) < 0.01);
});

test('chia kế hoạch: cọc + thanh toán thêm + còn cần + ngân hàng', () => {
  const p = payPlan(r, 466_200_000, { depositPaid: true, extras: [{ name: 'x', amount: 50_000_000 }] });
  assert.equal(p.deposit, 20_000_000);
  assert.equal(p.due, 189_278_600);
  assert.equal(p.car, 129_800_000);
  assert.equal(p.other, 59_478_600);
  assert.equal(p.paid, 70_000_000);
  assert.ok(p.otherIsBCD);
  assert.equal(p.deposit + p.extraSum + p.car + p.other + p.bank, r.total);
});

test('sửa phần còn lại tiền xe thì phần đăng ký tự nhảy theo', () => {
  const p = payPlan(r, 466_200_000, { car: 200_000_000 });
  assert.equal(p.other, 39_278_600);
  assert.equal(p.otherIsBCD, false);
  assert.equal(p.error, '');
});

test('báo lỗi khi tiền xe vượt số còn cần thanh toán', () => {
  const p = payPlan(r, 466_200_000, { car: 300_000_000 });
  assert.ok(p.error);
});

test('mua tiền mặt, chưa cọc', () => {
  const p = payPlan(r, 0, {});
  assert.equal(p.due, 705_478_600);
  assert.equal(p.car, 646_000_000);
  assert.equal(p.paid, 0);
});

test('sửa tay dòng đăng ký: tiền xe giữ nguyên, lệch chỉ cảnh báo', async () => {
  const { payPlan } = await import('../js/calc.js');
  const r = { total: 705236600, A: 646000000 };
  const p0 = payPlan(r, 452200000, { depositPaid: true, extras: [{ amount: 50000000 }] });
  const p = payPlan(r, 452200000, { depositPaid: true, extras: [{ amount: 50000000 }], other: 65000000 });
  assert.equal(p.car, p0.car);
  assert.equal(p.other, 65000000);
  assert.equal(p.shown, p.car + 65000000);
  assert.equal(p.diff, 65000000 - p0.other);
  assert.equal(p.error, '');
});

test('gõ tắt tiền: 56,5 = 56,5 triệu, 5.000 = 5 triệu... đủ số giữ nguyên', async () => {
  const { parseMoney } = await import('../js/util.js');
  assert.equal(parseMoney('60'), 60000000);
  assert.equal(parseMoney('56,5'), 56500000);
  assert.equal(parseMoney('56.5'), 56500000);
  assert.equal(parseMoney('500.000'), 500000);
  assert.equal(parseMoney('60.000.000'), 60000000);
});
