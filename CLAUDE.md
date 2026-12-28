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
- **Restore only adds or updates.** It never deletes what is on the phone.
- No farming advice in the app: lists hold names, not doses.

## Live

https://gaurav-chaudhari-2003.github.io/sheti-vahi/ is deployed by CI from `main`. Do not change this address, the repo name or the IndexedDB name once the farmer has started: their records would stay behind at the old one.

## Privacy

This repo is public. Never commit call recordings, transcripts, real farm records, or names of people involved.

## Not confirmed with the farmer yet

Separate plots, sale by weight or amount, and labour by head or amount are all supported both ways. Still open: whether several family members need to share one ledger.

## Commands

`npm run lint`, `npm run typecheck`, `npm test`, then `npm run build && npm run test:e2e`.
