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
- **Automatic backup:** connect a Google account once. After that every change is sent by itself, waits while there is no network, and comes back on a new phone. Several phones on one account stay in step.
- **Backup file:** share or save one file, restore it on another phone, or export a crop for Excel.

It works without a network and without an account. Records stay on the phone unless automatic backup is turned on; then they are also kept in the project's Firebase database, where each account can reach only its own. There is no tracking.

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
npm run build && npm run test:e2e   # the built app in Chrome, including offline
npm run test:cloud                  # automatic backup on the Firebase emulators; needs Java 21 (see ci.yml for the build settings)
```

## How it is built

Next.js static export, React, TypeScript, and IndexedDB through Dexie. `scripts/build-sw.mjs` lists every built file so the service worker can store the whole app on the phone.

Every push to `main` that passes the checks goes live on GitHub Pages, built with `NEXT_PUBLIC_BASE_PATH=/sheti-vahi`.

### Automatic backup

It is offered only when `NEXT_PUBLIC_FIREBASE_CONFIG` holds a Firebase web app's settings as JSON. The live site reads them from the `FIREBASE_CONFIG` repository variable. The project needs Google sign-in, the site's domain in the authorized domains, and a Firestore database with [firestore.rules](firestore.rules).

## Next

1. Use it on a real farm for a few days and fix what gets in the way.
2. Ask questions about your own records in plain Marathi.
3. Information about a product when it is entered.
