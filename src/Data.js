/**
 * Reading and writing the spreadsheet.
 */

/** Time zone used for "today" and for formatting date cells. */
function tz_() {
  return getSpreadsheet_().getSpreadsheetTimeZone() || Session.getScriptTimeZone();
}

function todayIso_() {
  return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
}

/** Normalize a date cell (Date object or text) to 'yyyy-MM-dd'. */
function cellToIso_(v, tz) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  return parseDateString_(v);
}

/** Read every expense row as a normalized record. Row numbers are 1-based sheet rows. */
function readExpenses_() {
  var sheet = getSheet_(SHEETS.EXPENSES);
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var tz = tz_();
  var values = sheet.getRange(2, 1, last - 1, 5).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var v = values[i];
    var amount = parseAmount_(v[1]);
    var date = cellToIso_(v[0], tz);
    if (!date || !isFinite(amount)) continue; // skip blank or broken rows, never modify them
    out.push({
      row: i + 2,
      date: date,
      amount: amount,
      desc: String(v[2] == null ? '' : v[2]).trim(),
      category: String(v[3] == null ? '' : v[3]).trim(),
      by: String(v[4] == null ? '' : v[4]).trim()
    });
  }
  return out;
}

/** Categories from the categories tab (active ones, in order). Falls back to defaults if the tab is missing. */
function readCategories_() {
  var sheet = getSpreadsheet_().getSheetByName(SHEETS.CATEGORIES);
  if (!sheet || sheet.getLastRow() < 2) {
    return DEFAULT_CATEGORIES.map(function (c, i) { return { name: c[0], icon: c[1], order: i + 1 }; });
  }
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getValues();
  return values
    .filter(function (r) { return String(r[0]).trim() && r[3] !== false && String(r[3]).toUpperCase() !== 'FALSE'; })
    .map(function (r, i) {
      return { name: String(r[0]).trim(), icon: String(r[1] || '').trim(), order: Number(r[2]) || (i + 1) };
    })
    .sort(function (a, b) { return a.order - b.order; });
}

/** Settings as a key → value object, defaults filled in. */
function readSettings_() {
  var out = {};
  DEFAULT_SETTINGS.forEach(function (s) { out[s[0]] = s[1]; });
  var sheet = getSpreadsheet_().getSheetByName(SHEETS.SETTINGS);
  if (sheet && sheet.getLastRow() >= 2) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues().forEach(function (r) {
      var key = String(r[0]).trim();
      if (key) out[key] = r[1];
    });
  }
  out.daily_target_min = Number(out.daily_target_min) || 0;
  out.daily_target_max = Number(out.daily_target_max) || 0;
  return out;
}

/** Build the row written to the expenses tab. Same 6 columns as the original sheet. */
function toSheetRow_(item, email, now) {
  // A real date (midnight in the sheet's time zone) in column A, so sorting, filters and Looker Studio keep working.
  return [isoToDateCell_(item.date), item.amount, item.desc, item.category, email, now];
}

function appendExpenses_(items, email) {
  var sheet = getSheet_(SHEETS.EXPENSES);
  var now = new Date();
  var rows = items.map(function (it) { return toSheetRow_(it, email, now); });
  var start = sheet.getLastRow() + 1;
  sheet.getRange(start, 1, rows.length, rows[0].length).setValues(rows);
  sheet.getRange(start, 1, rows.length, 1).setNumberFormat('yyyy/MM/dd');
  sheet.getRange(start, 6, rows.length, 1).setNumberFormat('yyyy/MM/dd HH:mm:ss');
  return { firstRow: start, count: rows.length };
}

/** 'yyyy-MM-dd' → Date at midnight in the spreadsheet's time zone. */
function isoToDateCell_(iso) {
  return Utilities.parseDate(iso, tz_(), 'yyyy-MM-dd');
}

/** Read one row back as a normalized record (or null). */
function readRecordAt_(sheet, row) {
  if (row < 2 || row > sheet.getLastRow()) return null;
  var v = sheet.getRange(row, 1, 1, 5).getValues()[0];
  return {
    row: row,
    date: cellToIso_(v[0], tz_()),
    amount: parseAmount_(v[1]),
    desc: String(v[2] == null ? '' : v[2]).trim(),
    category: String(v[3] == null ? '' : v[3]).trim(),
    by: String(v[4] == null ? '' : v[4]).trim()
  };
}
