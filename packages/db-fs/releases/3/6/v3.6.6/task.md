---
version: "3.6.6"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/db-fs` v3.6.6

## Мета
Додати контрактний тест round-trip інваріанта `saveDocument` → `loadDocument` (без розширення, у `.nan0`) для масивів кортежів `Array<[string, object]>` та масивів об'єктів `Array<object>` зі вкладеними об'єктами, підтверджуючи ідентичність із in-memory `@nan0web/db`.

## Definition of Done
- [x] Додано контрактний тест `src/DBFS.nan0-roundtrip.test.js` для `Array<[string, object]>` та `Array<object>`.
- [x] `DBFS` повертає структурно ідентичний результат до in-memory `@nan0web/db`.
- [x] Усі тести `packages/db-fs` проходять без регресій.

## Target Files
- `[NEW]` `src/DBFS.nan0-roundtrip.test.js`
- `[NEW]` `releases/3/6/v3.6.6/task.md`
- `[NEW]` `releases/3/6/v3.6.6/task.spec.js`
- `[NEW]` `releases/3/6/v3.6.6/user.md`
