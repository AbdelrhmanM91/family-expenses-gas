/**
 * Configuration and constants.
 *
 * The app reads and writes one Google Sheet. Which sheet is decided by:
 *   1. the Script Property SPREADSHEET_ID, if set (standalone script), or
 *   2. the spreadsheet the script is bound to (container-bound script).
 */

var SHEETS = {
  EXPENSES: 'expenses',
  CATEGORIES: 'categories',
  SETTINGS: 'settings'
};

/** Column headers of the expenses tab, in order. Matches the original sheet. */
var EXPENSE_HEADERS = ['التاريخ', 'القيمة', 'الوصف', 'الفئة', 'بواسطة', 'وقت الإضافة'];

var CATEGORY_HEADERS = ['الفئة', 'رمز', 'الترتيب', 'مفعلة'];

/** Default categories, seeded into the categories tab by setup(). */
var DEFAULT_CATEGORIES = [
  ['طعام', '🍽️'],
  ['حلويات', '🍫'],
  ['موصلات', '🚕'],
  ['فحوصات و علاج', '🩺'],
  ['ملابس', '👕'],
  ['تعليم', '📚'],
  ['فواتير', '🧾'],
  ['ترفيه وألعاب', '🎮'],
  ['منظفات وعطور', '🧴'],
  ['عناية وأناقة', '💄'],
  ['أجهزة وأدوات', '🔌'],
  ['صدقات وهدايا', '🎁'],
  ['خدمات', '🛎️'],
  ['أثاث و مفروشات', '🛋️'],
  ['صحة ولياقة', '🏃'],
  ['صيانات', '🔧'],
  ['ديون وأقساط', '💳'],
  ['طوارئ', '🚨'],
  ['أخري', '📦']
];

/** Default settings, seeded into the settings tab by setup(). Keys are fixed; labels are for humans. */
var DEFAULT_SETTINGS = [
  ['app_title', 'مصاريف العائلة', 'عنوان التطبيق'],
  ['currency', 'ج.م', 'العملة'],
  ['daily_target_min', 1000, 'المستهدف اليومي (من)'],
  ['daily_target_max', 1250, 'المستهدف اليومي (إلى)'],
  ['allowed_emails', '', 'إيميلات مسموح لها (مفصولة بفاصلة). اتركها فارغة للسماح لكل من له صلاحية على الشيت']
];

function getSpreadsheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('No spreadsheet configured. Set the SPREADSHEET_ID script property (see README).');
  }
  return ss;
}

function getSheet_(name) {
  var sheet = getSpreadsheet_().getSheetByName(name);
  if (!sheet) throw new Error('Missing tab "' + name + '". Run setup() once from the Apps Script editor.');
  return sheet;
}
