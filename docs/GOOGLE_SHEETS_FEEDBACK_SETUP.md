# Countzy Google Sheets Feedback Setup

The feedback section is in `src/App.jsx`. It sends submissions to the URL in the Vite environment variable `VITE_FEEDBACK_ENDPOINT`.

## 1. Create the sheet
Create a Google Sheet named **Countzy Feedback**. In the first row, use these headers:
`Timestamp | Rating | Category | Name | Message | Website`

## 2. Add Apps Script
In the sheet, open **Extensions → Apps Script**, replace the editor contents with:

```javascript
const SHEET_NAME = 'Sheet1'; // Change this if your tab has another name.

function doPost(e) {
  try {
    const data = e && e.parameter ? e.parameter : {};
    const message = String(data.message || '').trim().slice(0, 3000);
    if (!message) return json({ ok: false, error: 'Message is required' });

    const rating = Math.max(1, Math.min(5, Number(data.rating) || 5));
    const category = String(data.category || 'General Feedback').slice(0, 60);
    const name = String(data.name || '').trim().slice(0, 80);
    const website = String(data.website || '').slice(0, 160);

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
      if (!sheet) throw new Error('Feedback sheet tab not found');
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(['Timestamp', 'Rating', 'Category', 'Name', 'Message', 'Website']);
      }
      sheet.appendRow([new Date(), rating, category, name, message, website]);
    } finally {
      lock.releaseLock();
    }
    return json({ ok: true });
  } catch (error) {
    console.error(error);
    return json({ ok: false, error: 'Submission failed' });
  }
}

function doGet() {
  return json({ ok: true, service: 'Countzy feedback endpoint' });
}

function json(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
```

## 3. Deploy as a web app
1. Save the Apps Script project.
2. Select **Deploy → New deployment**.
3. Choose **Web app**.
4. Set **Execute as: Me**.
5. Set access to **Anyone** so visitors can submit without signing in.
6. Deploy and copy the Web app URL ending in `/exec`.

Keep the Google Sheet private. The web app URL is intended to be public; do not put any Google account password or service-account key in the website.

## 4. Connect the website
In the hosting/build environment variables, add:

```
VITE_FEEDBACK_ENDPOINT=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
```

Use the exact URL copied from Apps Script, then trigger a fresh production build/deploy. For local testing, put the same variable in a local `.env` file (do not commit private credentials).

## 5. Test
Submit one test message on the website and confirm a new row appears in the sheet. The browser uses a no-CORS form-style request because Apps Script does not provide a normal browser CORS response for this flow. The page can confirm that the request was sent, but verify the row in Sheets before relying on the success message.

## Privacy and abuse
Only collect information visitors choose to provide. Do not publish submissions automatically; review them privately first. A public Apps Script endpoint can receive spam, so monitor the sheet and disable the deployment if abuse occurs. Add stronger server-side rate limiting or a dedicated form service if volume grows.
