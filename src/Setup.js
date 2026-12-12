/**
 * One-time setup. Run setup() from the Apps Script editor (Run ▶).
 *
 * Safe to run on an existing sheet:
 *  - creates the `expenses` tab with headers only if it does not exist,
 *  - creates `categories` and `settings` only if they do not exist,
 *  - never changes or deletes existing rows.
 */
function setup() {
  var ss = getSpreadsheet_();
  var created = [];

  if (!ss.getSheetByName(SHEETS.EXPENSES)) {
    var ex = ss.insertSheet(SHEETS.EXPENSES);
    ex.getRange(1, 1, 1, EXPENSE_HEADERS.length).setValues([EXPENSE_HEADERS]).setFontWeight('bold');
    ex.setFrozenRows(1);
    ex.setRightToLeft(true);
    created.push(SHEETS.EXPENSES);
  }

  if (!ss.getSheetByName(SHEETS.CATEGORIES)) {
    var cat = ss.insertSheet(SHEETS.CATEGORIES);
    var catRows = [CATEGORY_HEADERS].concat(DEFAULT_CATEGORIES.map(function (c, i) {
      return [c[0], c[1], i + 1, true];
    }));
    cat.getRange(1, 1, catRows.length, CATEGORY_HEADERS.length).setValues(catRows);
    cat.getRange(1, 1, 1, CATEGORY_HEADERS.length).setFontWeight('bold');
    cat.getRange(2, 4, catRows.length - 1, 1).insertCheckboxes();
    cat.setFrozenRows(1);
    cat.setRightToLeft(true);
    created.push(SHEETS.CATEGORIES);
  }

  if (!ss.getSheetByName(SHEETS.SETTINGS)) {
    var st = ss.insertSheet(SHEETS.SETTINGS);
    var stRows = [['key', 'value', 'الوصف']].concat(DEFAULT_SETTINGS);
    st.getRange(1, 1, stRows.length, 3).setValues(stRows);
    st.getRange(1, 1, 1, 3).setFontWeight('bold');
    st.setFrozenRows(1);
    created.push(SHEETS.SETTINGS);
  }

  var msg = created.length ? 'Created tabs: ' + created.join(', ') : 'All tabs already exist. Nothing changed.';
  Logger.log(msg);
  return msg;
}

/**
 * Optional: point a standalone script at a spreadsheet.
 * Edit the ID below, run it once, then run setup().
 */
function setSpreadsheetId() {
  var id = 'PUT_YOUR_SPREADSHEET_ID_HERE';
  if (id.indexOf('PUT_') === 0) throw new Error('Edit setSpreadsheetId() and paste your spreadsheet ID first.');
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', id);
  Logger.log('SPREADSHEET_ID set to ' + id + ' (' + SpreadsheetApp.openById(id).getName() + ')');
}
