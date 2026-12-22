---
version: "3.6.3"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/db` v3.6.3

## Мета
Виправити `DBBase.createRootUp(markerName, targetDir)` — перевіряти наявність розширення лише в `baseName` (останньому сегменті `markerName`), щоб крапка в імені директорії (напр. `.agent/strategy`) не вимикала перебір `DATA_EXTNAMES`.

## Definition of Done
- [x] `createRootUp('.agent/strategy', targetDir)` перевіряє `.nan0`, `.json`, `.yaml`, `.yml`.
- [x] `createRootUp('config.json', targetDir)` перевіряє точний файл без додавання розширень.
- [x] Усі тести `@nan0web/db` проходять (`585/585`).

## Target Files
- `[MODIFY]` `src/DB/parts/DBBase.js`
- `[MODIFY]` `package.json`
- `[NEW]` `releases/3/6/v3.6.3/{task.md,task.spec.js,user.md}`
