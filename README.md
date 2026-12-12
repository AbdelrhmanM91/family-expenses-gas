# 💸 Family Expenses (Google Apps Script)

A free, mobile-first web app to log and track family spending, built entirely on Google: **Google Sheets** is the database, **Apps Script** is the backend and host. No servers, no subscriptions, no cost.

The UI is Arabic and right-to-left, made for logging an expense on your phone in a few seconds.

| Add | Reports | History |
|---|---|---|
| Amount, category chips, description with suggestions from your past entries, today/yesterday, several items saved at once | Total, number of days, daily average vs. a target band, spending by category, spending by date, latest entries; filter by period, category and amount | Search, then tap any entry to edit or delete it |

## Features

- **Fast entry:** large amount field with the phone's number pad (Arabic digits work too), one-tap categories, and description suggestions that also pick the usual category.
- **Batch entry:** "➕ بند آخر" adds the item to a list; "حفظ" saves everything in one go. Unsaved items are kept on the device if the network drops.
- **Today vs. target:** a progress bar and header pill show today's spending against your daily target.
- **Reports** that follow a typical Looker Studio expenses dashboard: total, days with spending, daily average (total ÷ days with spending), totals per category (tap to filter), daily line chart with average line and target band, and the latest entries.
- **Safe edits:** an edit or delete is refused if the row changed since you opened it (for example, someone else edited the sheet).
- **Family sharing:** everyone you share the spreadsheet with can use the app with their own Google account; each entry records who added it.
- **Your data stays in your Sheet,** so you can keep using formulas, pivot tables or Looker Studio on it.

## Data model

The app uses three tabs. `setup()` creates any that are missing and never touches existing rows.

**`expenses`**: one row per expense

| التاريخ | القيمة | الوصف | الفئة | بواسطة | وقت الإضافة |
|---|---|---|---|---|---|
| date | amount | description | category | added by (email) | added at |

**`categories`**: name, emoji, order, active (checkbox). Untick "مفعلة" to hide a category from the add form without losing old data.

**`settings`**: key/value pairs

| key | default | meaning |
|---|---|---|
| `app_title` | مصاريف العائلة | Title shown in the app |
| `currency` | ج.م | Currency label |
| `daily_target_min` / `daily_target_max` | 1000 / 1250 | Daily target band |
| `allowed_emails` | *(empty)* | Optional comma-separated allowlist. Empty means anyone with access to the sheet. |

Using an existing sheet? Make sure the expense tab is called `expenses` and has the six columns above, in that order.

## Setup (about 10 minutes)

You need a Google account. Pick **A** (no tools, all in the browser) or **B** (command line with clasp).

### A. Copy-paste in the browser

1. Open your Google Sheet (or create a new one) → **Extensions → Apps Script**.
2. In the editor, create one file per file in [`src/`](src) with the same name:
   - `Code.gs`, `Config.gs`, `Data.gs`, `Logic.gs`, `Setup.gs` (paste the matching `.js` file)
   - HTML files `Index`, `Styles`, `App` (click **+ → HTML**, paste the matching `.html` file)
3. **Project Settings (⚙️)** → tick **Show "appsscript.json" manifest file**, open it and replace it with [`src/appsscript.json`](src/appsscript.json). Change `timeZone` if you're not in Cairo.
4. Select `setup` in the function dropdown → **Run** → approve the permissions. This adds the missing tabs.
5. **Deploy → New deployment → Web app**
   - *Execute as:* **User accessing the web app**
   - *Who has access:* **Anyone with Google account**
   - **Deploy** and copy the `/exec` URL.
6. Open the URL on your phone → browser menu → **Add to Home screen**.

### B. With clasp

1. Create the Apps Script project: either from your sheet (**Extensions → Apps Script**, a bound script) or at [script.google.com](https://script.google.com) (a standalone script).
2. Copy its **Script ID** from **Project Settings (⚙️)**.
3. Then:

```bash
npm install
npx clasp login                      # also turn on the Apps Script API at https://script.google.com/home/usersettings
cp .clasp.json.example .clasp.json   # paste your Script ID into it
npm run push                         # uploads src/ (it replaces the script's files)
```

For a **standalone** script, tell it which sheet to use: in the Apps Script editor, edit `setSpreadsheetId()` in `Setup.gs`, paste your spreadsheet ID and run it once (or add a Script Property `SPREADSHEET_ID`). Then run `setup()` and deploy as in steps 5–6 above.

### Adding family members

1. Share the spreadsheet with them as **Editor**.
2. Send them the web app URL. The first time, Google asks them to approve access. Because this is your own script and not a published app, Google shows a "Google hasn't verified this app" warning: click **Advanced → Go to … (unsafe)**. The app can only open spreadsheets that person already has access to.

### Updating

After changing code, go to **Deploy → Manage deployments → ✏️ → Version: New version → Deploy** so the same URL gets the new code. (With clasp: `npm run push`, then do the same.)

## Why "Execute as: user accessing"?

Each person signs in with their own Google account, so:
- access is controlled by normal Google Sheets sharing,
- the app reliably knows who added each expense (with "execute as me", Google hides other users' emails from consumer Gmail scripts),
- nobody can use the app without access to the sheet.

The optional `allowed_emails` setting adds an extra allowlist on top.

## Development

```
src/
  appsscript.json   manifest (scopes, web app settings)
  Code.js           doGet + API used by the page (google.script.run)
  Config.js         tab names, default categories and settings
  Data.js           reading/writing the sheet
  Logic.js          pure functions (filters, totals, validation), unit tested
  Setup.js          setup() creates missing tabs
  Index.html        page layout
  Styles.html       CSS (dark theme, RTL, mobile first)
  App.html          browser JavaScript (no frameworks, charts are plain SVG)
test/
  logic.test.js     node --test unit tests for Logic.js
```

```bash
npm test
```

No build step and no external JS libraries: what's in `src/` is exactly what runs.

### Ideas for contributions

- Monthly budgets per category with alerts
- Recurring expenses (rent, subscriptions)
- Income tracking and balance
- Receipt photos saved to Google Drive
- English UI / i18n
- Offline queue with a service worker

## License

[MIT](LICENSE)
