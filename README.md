# शेती वही (Sheti Vahi)

A farm expense diary for the phone, in Marathi. For every crop it records what was given, on which day after planting, why, and what it cost. The total adds itself up.

शेतकऱ्यासाठी खर्चाची वही: कोणत्या पिकाला, कोणत्या दिवशी, काय दिलं, कशासाठी दिलं आणि किती खर्च आला.

**Open the app:** https://gaurav-chaudhari-2003.github.io/sheti-vahi/

## What it does

- **Crops:** add any crop with its planting date. The app counts the days.
- **Entries:** fertiliser, spray, labour, tractor, rotor, tiller, water, or a kind you type yourself. Names typed once are offered next time.
- **Extra boxes (➕):** add tractor or labour cost to the same entry.
- **Totals:** a running total per crop, spend per kind, and cost per acre.
- **Sales:** quantity × rate, or just the amount. Shows profit or loss.
- **Search:** by name, reason, remark or date, across all crops.
- **Google Drive backup:** connect once and changes are saved to a file in the person's own Drive. They wait while there is no network, and come back on a new phone. Two phones on one account stay in step. Google asks for a fresh permission about once an hour of use, which is one tap.
- **Backup file:** share or save one file, restore it on another phone, or export a crop for Excel.

It works without a network and without an account. Records stay on the phone, and in the person's own Google Drive if they connect it. There is no server and no tracking.

## Run it

Needs Node.js 22 or newer.

```bash
npm install
npm run dev        # development, http://localhost:3000
npm run build      # static site in out/, with the offline worker
npm start          # serves out/ to try the real, offline-capable app
```

## Check it

```bash
npm run lint
npm run typecheck
npm test           # calculations, dates, backup
npm run build:test && npm run test:e2e   # the built app in Chrome, including offline
```

## How it is built

Next.js static export, React, TypeScript, and IndexedDB through Dexie. `scripts/build-sw.mjs` lists every built file so the service worker can store the whole app on the phone.

Every push to `main` that passes the checks goes live on GitHub Pages, built with `NEXT_PUBLIC_BASE_PATH=/sheti-vahi`.

### Google Drive backup

It is offered only when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set. The live site reads it from the `GOOGLE_CLIENT_ID` repository variable. It is the id of a "Web application" OAuth client in a Google Cloud project that has the Drive API enabled, with the site's address as an authorized JavaScript origin. The app asks only for the `drive.file` scope: files it made itself.

## Next

1. Use it on a real farm for a few days and fix what gets in the way.
2. Ask questions about your own records in plain Marathi.
3. Information about a product when it is entered.
