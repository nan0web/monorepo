---
version: "3.6.5"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/db-fs` v3.6.5

## Мета
Резолвити реальне розширення файлу даних (`DATA_EXTNAMES`) у `DBFSPath.location()`, коли переданий шлях не має розширення і не існує як фізичний файл або директорія.

## Definition of Done
- [x] `db.location('.agent/strategy')` повертає повний шлях до існуючого файлу з розширенням (`.nan0`, `.json`, `.yaml`, ...).
- [x] Якщо точний шлях існує на диску (файл або директорія) — повертається без змін.
- [x] Якщо файл не знайдено з жодним розширенням — повертається базовий шлях без змін.
- [x] Усі існуючі тести `packages/db-fs` проходять без регресій.

## Target Files
- `[MODIFY]` `src/DBFS/parts/DBFSPath.js`
- `[NEW]` `releases/3/6/v3.6.5/task.md`
- `[NEW]` `releases/3/6/v3.6.5/task.spec.js`
- `[NEW]` `releases/3/6/v3.6.5/user.md`
