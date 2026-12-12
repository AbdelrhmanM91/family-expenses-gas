/**
 * Web app entry point and the API called from the browser with google.script.run.
 * Every API function checks the user first and returns plain JSON (no Date objects).
 */

function doGet() {
  var settings = {};
  try { settings = readSettings_(); } catch (e) { /* setup not run yet; page will show the error */ }
  var t = HtmlService.createTemplateFromFile('Index');
  t.appTitle = settings.app_title || 'مصاريف العائلة';
  return t.evaluate()
    .setTitle(t.appTitle)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')
    .addMetaTag('mobile-web-app-capable', 'yes')
    .addMetaTag('apple-mobile-web-app-capable', 'yes')
    .setFaviconUrl('https://fonts.gstatic.com/s/e/notoemoji/latest/1f4b8/512.png');
}

/** Used by templates: <?!= include('Styles') ?> */
function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/** Returns the signed-in user's email, or throws if they are not allowed. */
function requireUser_(settings) {
  var email = Session.getActiveUser().getEmail();
  if (!email) throw new Error('تعذر معرفة حساب جوجل. افتح التطبيق وأنت مسجل دخول.');
  if (!isEmailAllowed_(email, (settings || readSettings_()).allowed_emails)) {
    throw new Error('الحساب ' + email + ' غير مسموح له باستخدام التطبيق.');
  }
  return email;
}

/** Everything the page needs on first load. */
function apiBootstrap() {
  var settings = readSettings_();
  var email = requireUser_(settings);
  var records = readExpenses_();
  var today = todayIso_();
  var todayRows = filterRecords_(records, { from: today, to: today });
  return {
    user: email,
    today: today,
    settings: {
      appTitle: settings.app_title,
      currency: settings.currency,
      targetMin: settings.daily_target_min,
      targetMax: settings.daily_target_max
    },
    categories: readCategories_(),
    suggestions: buildSuggestions_(records, 300),
    todayTotal: todayRows.reduce(function (s, r) { return s + r.amount; }, 0),
    todayRows: todayRows.slice(-20).reverse()
  };
}

/**
 * Save one or more expenses.
 * items: [{ date: 'yyyy-MM-dd', amount, desc, category }]
 */
function apiAddExpenses(items) {
  var email = requireUser_();
  if (!Array.isArray(items) || !items.length) throw new Error('لا توجد مصروفات للحفظ');
  if (items.length > 100) throw new Error('الحد الأقصى 100 بند في المرة');
  var names = readCategories_().map(function (c) { return c.name; });
  var clean = items.map(function (it, i) {
    try { return validateItem_(it, names); } catch (e) { throw new Error('بند ' + (i + 1) + ': ' + e.message); }
  });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var res = appendExpenses_(clean, email);
    SpreadsheetApp.flush();
    return { saved: res.count, total: clean.reduce(function (s, r) { return s + r.amount; }, 0) };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Dashboard data.
 * filter: { from, to, category: [names], minAmount, maxAmount }
 */
function apiDashboard(filter) {
  requireUser_();
  return summarize_(readExpenses_(), filter || {}, { rowLimit: 100, today: todayIso_() });
}

/**
 * Searchable history, newest first, paged.
 * params: { query, from, to, category, offset, limit }
 */
function apiHistory(params) {
  requireUser_();
  params = params || {};
  var rows = sortNewestFirst_(filterRecords_(readExpenses_(), params));
  var offset = Math.max(0, Number(params.offset) || 0);
  var limit = Math.min(200, Math.max(1, Number(params.limit) || 50));
  return { total: rows.length, rows: rows.slice(offset, offset + limit) };
}

/**
 * Edit one row. `original` is the record as the browser last saw it; if the row
 * changed in the meantime (someone else edited or deleted rows) the edit is refused.
 */
function apiUpdateExpense(row, original, updated) {
  var email = requireUser_();
  var names = readCategories_().map(function (c) { return c.name; });
  var clean = validateItem_(updated, names);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = getSheet_(SHEETS.EXPENSES);
    var current = readRecordAt_(sheet, Number(row));
    if (!sameRecord_(current, original)) throw new Error('البند اتغير من جهاز تاني. حدّث الصفحة وحاول مرة أخرى.');
    sheet.getRange(row, 1, 1, 4).setValues([[isoToDateCell_(clean.date), clean.amount, clean.desc, clean.category]]);
    sheet.getRange(row, 1).setNumberFormat('yyyy/MM/dd');
    return { ok: true, editedBy: email };
  } finally {
    lock.releaseLock();
  }
}

/** Delete one row, with the same safety check as apiUpdateExpense. */
function apiDeleteExpense(row, original) {
  requireUser_();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = getSheet_(SHEETS.EXPENSES);
    var current = readRecordAt_(sheet, Number(row));
    if (!sameRecord_(current, original)) throw new Error('البند اتغير من جهاز تاني. حدّث الصفحة وحاول مرة أخرى.');
    sheet.deleteRow(Number(row));
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}
