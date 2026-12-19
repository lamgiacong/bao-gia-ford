import test from 'node:test';
import assert from 'node:assert/strict';
import { seedDb } from '../js/data.js';
import { parsePolicy } from '../js/parse.js';

const MSG = 'TP cập nhật giá ngày 18/12. - XLS AT 4x2 bản mới max tổng 80 tr tặng lót. - XLS AT 4x4 bản mới giảm 85tr tặng lót. - Wiltrack mới 2.0 giảm 65tr BHTV. - Wiltrack 3.0 mới giảm 115 tr ksc. - Raptor 3.0 máy xăng max 120tr ksc. - Terri trend 105tr ksc - Terri tita max 123tr+ logo phát sang. - Terri X max max 125tr+logo phát sang. - Terri Platinum 110tr logo phát sáng. - Eve active, sport giảm 105tr ksc. - Ever 4x2 pla max 120tr KSC - Ever 4x4 pla max 160tr BHTV. - Ever 2.3 các màu giá như nhau, giảm 50tr ksc. - Transit trend max 85tr - transit pre 85tr tặng 5tr pk. - transit 18 giảm 90 tr tặng 5tr pk.';

test('đọc tin nhắn 18/12 đúng toàn bộ', () => {
  const db = seedDb();
  const r = parsePolicy(MSG, db, new Date('2026-12-19'));
  assert.equal(r.date, '2026-12-18');
  const got = {};
  for (const row of r.rows) {
    assert.equal(row.status, 'ok', `${row.part} -> ${row.status} ${row.note}`);
    got[row.versionId] = { discount: row.discount, tags: row.tags };
  }
  const expected = db.policies[0].items;
  assert.deepEqual(Object.keys(got).sort(), Object.keys(expected).sort());
  for (const id of Object.keys(expected)) {
    assert.equal(got[id].discount, expected[id].discount, id);
    assert.deepEqual(got[id].tags, expected[id].tags, id);
  }
});

test('dòng không nhận ra thì báo, chọn rồi nhớ', () => {
  const db = seedDb();
  let r = parsePolicy('- Bản lạ abc giảm 30tr', db);
  assert.equal(r.rows[0].status, 'unknown');
  db.learned[r.rows[0].key] = 'tepla';
  r = parsePolicy('- Bản lạ abc giảm 30tr', db);
  assert.equal(r.rows[0].versionId, 'tepla');
});
