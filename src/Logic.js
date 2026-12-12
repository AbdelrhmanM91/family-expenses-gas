/**
 * Pure logic with no Apps Script services, so it can be unit tested in Node
 * (see test/logic.test.js). Records passed in here are already normalized:
 *   { row: 12, date: '2026-12-09', amount: 85, desc: 'فلافل', category: 'طعام', by: 'a@b.com' }
 */

/** Parse a date string from the sheet ('2025/11/29', '2025-11-29', '29/11/2025') to 'yyyy-MM-dd' or ''. */
function parseDateString_(s) {
  s = String(s || '').trim();
  var m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
  if (m) return m[1] + '-' + pad2_(m[2]) + '-' + pad2_(m[3]);
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (m) return m[3] + '-' + pad2_(m[2]) + '-' + pad2_(m[1]);
  return '';
}

function pad2_(n) {
  n = String(n);
  return n.length < 2 ? '0' + n : n;
}

/** Convert Arabic-Indic digits and separators to a JS number. Returns NaN if not a number. */
function parseAmount_(v) {
  if (typeof v === 'number') return v;
  var s = String(v == null ? '' : v)
    .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
    .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06f0); })
    .replace(/[٫]/g, '.')
    .replace(/[,٬\s]/g, '');
  if (s === '') return NaN;
  return Number(s);
}

/** Add n days to a 'yyyy-MM-dd' string (UTC arithmetic, no time zone drift). */
function addDays_(iso, n) {
  var p = iso.split('-');
  var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}

/**
 * Filter records.
 * filter: { from?, to?, category? (string or array), minAmount?, maxAmount?, query? }
 */
function filterRecords_(records, filter) {
  filter = filter || {};
  var cats = filter.category;
  if (cats && !Array.isArray(cats)) cats = [cats];
  var catSet = null;
  if (cats && cats.length) {
    catSet = {};
    cats.forEach(function (c) { catSet[c] = true; });
  }
  var min = isFiniteNumber_(filter.minAmount) ? Number(filter.minAmount) : null;
  var max = isFiniteNumber_(filter.maxAmount) ? Number(filter.maxAmount) : null;
  var q = String(filter.query || '').trim().toLowerCase();

  return records.filter(function (r) {
    if (!r.date) return false;
    if (filter.from && r.date < filter.from) return false;
    if (filter.to && r.date > filter.to) return false;
    if (catSet && !catSet[r.category]) return false;
    if (min !== null && r.amount < min) return false;
    if (max !== null && r.amount > max) return false;
    if (q && String(r.desc).toLowerCase().indexOf(q) === -1 &&
        String(r.category).toLowerCase().indexOf(q) === -1) return false;
    return true;
  });
}

function isFiniteNumber_(v) {
  return v !== null && v !== '' && v !== undefined && isFinite(Number(v));
}

/** Newest first: by date, then by sheet row (later rows were added later). */
function sortNewestFirst_(records) {
  return records.slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.row - a.row;
  });
}

/**
 * Dashboard numbers, matching the original Looker Studio report:
 * total, number of days with spending, daily average (= total / days with spending),
 * totals by category (largest first), totals by date (every day in range, zeros included),
 * and the newest rows.
 */
function summarize_(records, filter, opts) {
  opts = opts || {};
  var rows = filterRecords_(records, filter);
  var total = 0;
  var byCat = {};
  var byDay = {};
  rows.forEach(function (r) {
    total += r.amount;
    if (!byCat[r.category]) byCat[r.category] = { category: r.category, total: 0, count: 0 };
    byCat[r.category].total += r.amount;
    byCat[r.category].count += 1;
    byDay[r.date] = (byDay[r.date] || 0) + r.amount;
  });

  var days = Object.keys(byDay).sort();
  var byDate = [];
  if (days.length) {
    var start = filter && filter.from ? filter.from : days[0];
    var end = filter && filter.to ? filter.to : days[days.length - 1];
    if (end > days[days.length - 1] && opts.today && end > opts.today) end = opts.today;
    var guard = 0;
    for (var d = start; d <= end && guard < 3700; d = addDays_(d, 1), guard++) {
      byDate.push({ date: d, total: round2_(byDay[d] || 0) });
    }
  }

  var byCategory = Object.keys(byCat).map(function (k) {
    byCat[k].total = round2_(byCat[k].total);
    return byCat[k];
  }).sort(function (a, b) { return b.total - a.total; });

  var limit = opts.rowLimit || 100;
  return {
    total: round2_(total),
    count: rows.length,
    days: days.length,
    dailyAvg: days.length ? Math.round(total / days.length) : 0,
    byCategory: byCategory,
    byDate: byDate,
    rows: sortNewestFirst_(rows).slice(0, limit)
  };
}

function round2_(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Description suggestions for the add form: the most used descriptions,
 * each with the category it was most often filed under.
 */
function buildSuggestions_(records, limit) {
  var map = {};
  records.forEach(function (r) {
    var key = String(r.desc || '').trim();
    if (!key) return;
    var e = map[key] || (map[key] = { desc: key, count: 0, cats: {}, last: '', lastAmount: 0 });
    e.count += 1;
    e.cats[r.category] = (e.cats[r.category] || 0) + 1;
    if (r.date >= e.last) { e.last = r.date; e.lastAmount = r.amount; }
  });
  return Object.keys(map).map(function (k) {
    var e = map[k];
    var best = Object.keys(e.cats).sort(function (a, b) { return e.cats[b] - e.cats[a]; })[0];
    return { desc: e.desc, category: best, count: e.count, lastAmount: e.lastAmount };
  }).sort(function (a, b) { return b.count - a.count; }).slice(0, limit || 300);
}

/**
 * Validate one expense coming from the browser.
 * Returns { date, amount, desc, category } or throws an Error with an Arabic message.
 */
function validateItem_(item, categoryNames) {
  item = item || {};
  var date = parseDateString_(item.date);
  if (!date) throw new Error('تاريخ غير صحيح');
  var amount = parseAmount_(item.amount);
  if (!isFinite(amount) || amount <= 0) throw new Error('القيمة لازم تكون رقم أكبر من صفر');
  if (amount > 10000000) throw new Error('القيمة كبيرة جداً');
  var category = String(item.category || '').trim();
  if (!category || categoryNames.indexOf(category) === -1) throw new Error('اختر فئة صحيحة');
  var desc = String(item.desc || '').trim().slice(0, 200);
  return { date: date, amount: round2_(amount), desc: desc, category: category };
}

/** True when a normalized record still matches what the browser last saw (guards edits/deletes). */
function sameRecord_(record, original) {
  if (!record || !original) return false;
  return record.date === original.date &&
    Number(record.amount) === Number(original.amount) &&
    String(record.desc).trim() === String(original.desc).trim() &&
    record.category === original.category;
}

/** Is this email allowed? An empty list allows everyone who can open the sheet. */
function isEmailAllowed_(email, allowedCsv) {
  var list = String(allowedCsv || '').split(/[,;\s]+/).map(function (s) {
    return s.trim().toLowerCase();
  }).filter(Boolean);
  if (!list.length) return true;
  return list.indexOf(String(email || '').toLowerCase()) !== -1;
}

if (typeof module !== 'undefined') {
  module.exports = {
    parseDateString_: parseDateString_,
    parseAmount_: parseAmount_,
    addDays_: addDays_,
    filterRecords_: filterRecords_,
    summarize_: summarize_,
    buildSuggestions_: buildSuggestions_,
    validateItem_: validateItem_,
    sameRecord_: sameRecord_,
    isEmailAllowed_: isEmailAllowed_
  };
}
