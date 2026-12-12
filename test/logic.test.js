// Unit tests for src/Logic.js. Run with: npm test  (Node 18+)
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/Logic.js');

const rec = (row, date, amount, category, desc = '') => ({ row, date, amount, category, desc, by: 'a@example.com' });

const sample = [
  rec(2, '2026-11-30', 100, 'طعام', 'فلافل'),
  rec(3, '2026-12-01', 50, 'موصلات', 'أوبر'),
  rec(4, '2026-12-01', 25, 'طعام', 'فلافل'),
  rec(5, '2026-12-03', 1000, 'أجهزة وأدوات', 'شاحن'),
  rec(6, '2026-12-03', 340, '', 'كورتادو'),
  rec(7, '2026-12-05', 10, 'موصلات', 'أوبر')
];

test('parseDateString_ handles the sheet formats', () => {
  assert.equal(L.parseDateString_('2025/11/29'), '2025-11-29');
  assert.equal(L.parseDateString_('2025-1-5'), '2025-01-05');
  assert.equal(L.parseDateString_('29/11/2025'), '2025-11-29');
  assert.equal(L.parseDateString_('nope'), '');
});

test('parseAmount_ accepts Arabic digits and thousands separators', () => {
  assert.equal(L.parseAmount_('١٢٥'), 125);
  assert.equal(L.parseAmount_('1,250'), 1250);
  assert.equal(L.parseAmount_('12٫5'), 12.5);
  assert.ok(Number.isNaN(L.parseAmount_('')));
  assert.ok(Number.isNaN(L.parseAmount_('abc')));
});

test('addDays_ crosses month and year boundaries', () => {
  assert.equal(L.addDays_('2026-11-30', 1), '2026-12-01');
  assert.equal(L.addDays_('2026-12-31', 1), '2027-01-01');
  assert.equal(L.addDays_('2026-03-01', -1), '2026-02-28');
});

test('summarize_ matches the Looker report definitions', () => {
  const s = L.summarize_(sample, { from: '2026-12-01', to: '2026-12-05' });
  assert.equal(s.total, 1425);
  assert.equal(s.count, 5);
  assert.equal(s.days, 3, 'days = days that have spending');
  assert.equal(s.dailyAvg, 475, 'average = total / days with spending');
  assert.deepEqual(s.byCategory.map((c) => c.category), ['أجهزة وأدوات', '', 'موصلات', 'طعام']);
  assert.equal(s.byDate.length, 5, 'every day in the range, zeros included');
  assert.deepEqual(s.byDate.map((d) => d.total), [75, 0, 1340, 0, 10]);
  assert.equal(s.rows[0].row, 7, 'newest first');
});

test('summarize_ does not extend the date axis past today', () => {
  const s = L.summarize_(sample, { from: '2026-12-01', to: '2026-12-31' }, { today: '2026-12-06' });
  assert.equal(s.byDate[s.byDate.length - 1].date, '2026-12-06');
});

test('filterRecords_ by category, amount range and text', () => {
  assert.equal(L.filterRecords_(sample, { category: ['موصلات'] }).length, 2);
  assert.equal(L.filterRecords_(sample, { category: 'طعام' }).length, 2);
  assert.equal(L.filterRecords_(sample, { minAmount: 50, maxAmount: 400 }).length, 3);
  assert.equal(L.filterRecords_(sample, { query: 'أوبر' }).length, 2);
  assert.equal(L.filterRecords_(sample, { minAmount: '' }).length, 6, 'blank filter values are ignored');
});

test('buildSuggestions_ ranks by use and picks the usual category', () => {
  const s = L.buildSuggestions_(sample, 10);
  assert.equal(s[0].count, 2);
  const falafel = s.find((x) => x.desc === 'فلافل');
  assert.equal(falafel.category, 'طعام');
  assert.equal(falafel.lastAmount, 25);
});

test('validateItem_ rejects bad input and normalizes good input', () => {
  const cats = ['طعام', 'موصلات'];
  assert.deepEqual(L.validateItem_({ date: '2026-12-01', amount: '١٢٠', desc: '  عيش ', category: 'طعام' }, cats),
    { date: '2026-12-01', amount: 120, desc: 'عيش', category: 'طعام' });
  assert.throws(() => L.validateItem_({ date: '2026-12-01', amount: 0, category: 'طعام' }, cats));
  assert.throws(() => L.validateItem_({ date: '2026-12-01', amount: 5, category: 'غير موجود' }, cats));
  assert.throws(() => L.validateItem_({ date: 'x', amount: 5, category: 'طعام' }, cats));
});

test('sameRecord_ guards edits against changed rows', () => {
  const a = sample[1];
  assert.ok(L.sameRecord_(a, { date: a.date, amount: '50', desc: 'أوبر ', category: 'موصلات' }));
  assert.ok(!L.sameRecord_(a, { date: a.date, amount: 51, desc: 'أوبر', category: 'موصلات' }));
  assert.ok(!L.sameRecord_(null, a));
});

test('isEmailAllowed_', () => {
  assert.ok(L.isEmailAllowed_('x@gmail.com', ''));
  assert.ok(L.isEmailAllowed_('X@gmail.com', 'a@gmail.com, x@gmail.com'));
  assert.ok(!L.isEmailAllowed_('z@gmail.com', 'a@gmail.com;x@gmail.com'));
});
