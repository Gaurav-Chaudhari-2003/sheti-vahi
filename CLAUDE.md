@AGENTS.md

# शेती वही: project notes

Marathi expense diary for a farmer who will use it on a phone, in the field, often without a network. Screen text is simple spoken Marathi.

## Decisions

- **Offline first.** Static export plus a service worker that stores every file. Nothing may need a server to open, save or total.
- **Data lives in IndexedDB on the phone.** It belongs to the web address, so changing the address after real use means moving data with a backup file.
- **Records are addressed as `?id=`**, because a static export cannot have a page per record.
- **Suggestions come from past entries**, not a separate list. Deleting the last use of a name removes it.
- **Days:** planting day is 0 and shown as "लागवड". Ten days later is 10. Work before planting is negative.
- **Never store hidden form fields** (see `src/lib/entry-form.ts`).
- **Restore from a file only adds or updates**, and counts as a change made now, so it wins over an older delete.
- **Drive backup** (`src/lib/sync.ts`): every write goes through `saveRow`, `deleteRow`, `deleteCrop` or `restore` in `db.ts`, which count the change in the same transaction. Never write to the tables directly from a page, or the change is not backed up.
- **Each phone writes only its own Drive file** and reads the others', so phones cannot overwrite each other. Per row, the latest `updatedAt` wins. Deletes are remembered in `deleted`.
- **No server and no Firebase.** Without a server Google's permission lasts about an hour, so one tap renews it. This was chosen knowingly over a paid or hosted service.
- **Ask Gaurav before adding any outside service,** with its cost.
- No farming advice in the app: lists hold names, not doses.

## Live

https://gaurav-chaudhari-2003.github.io/sheti-vahi/ is deployed by CI from `main`. Do not change this address, the repo name or the IndexedDB name once the farmer has started: their records would stay behind at the old one.

## Privacy

This repo is public. Never commit call recordings, transcripts, real farm records, or names of people involved.

## Not confirmed with the farmer yet

Separate plots, sale by weight or amount, and labour by head or amount are all supported both ways. Family members can share a ledger by using the same Google account; whether they need separate accounts is still open.

## Commands

`npm run lint`, `npm run typecheck`, `npm test`, then `npm run build:test && npm run test:e2e`.
