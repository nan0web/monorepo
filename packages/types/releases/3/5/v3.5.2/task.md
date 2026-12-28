---
version: "3.5.2"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/types` v3.5.2

## Мета
Виправити парсинг і серіалізацію (round-trip) ключів у лапках (`"..."` / `'...'`), що містять `: `, у форматі `.nan0`, а також декомпозувати `NaN0.js` та `NaN0.test.js` до ліміту $\le 300$ рядків на файл.

## Definition of Done
- [x] `NaN0.parseKeyValue()` розбирає та знімає лапки з ключів у `"..."` та `'...'`, які містять `: ` або екрановані лапки `\"`.
- [x] `NaN0.formatKey()` бере у подвійні лапки ключі з `: ` (або завершальною `:`, лапками, переносами), забезпечуючи інваріант `NaN0.parse(NaN0.stringify(data))`.
- [x] `NaN0.parse()` та `parseObjectWithComments()` / `parseArrayWithComments()` використовують `parseKeyValue()`, а `addValueToNode()` / `addArrayItemToNode()` — `formatKey()`.
- [x] Кожен файл у `src/domain/NaN0.js`, `src/domain/NaN0/*.js` та `src/domain/NaN0.test.js`, `src/domain/NaN0/*.test.js` має $\le 300$ рядків.
- [x] Усі перевірки `pnpm --filter @nan0web/types run test:all` та `release:spec` проходять без помилок.

## Target Files
- `[NEW]` `releases/3/5/v3.5.2/task.md`
- `[NEW]` `releases/3/5/v3.5.2/user.md`
- `[NEW]` `releases/3/5/v3.5.2/task.spec.js`
- `[DELETE]` `releases/backlog/fix-quoted-key.md`
- `[MODIFY]` `src/domain/NaN0.js`
- `[NEW]` `src/domain/NaN0/value.js`
- `[NEW]` `src/domain/NaN0/container.js`
- `[NEW]` `src/domain/NaN0/stringify.js`
- `[NEW]` `src/domain/NaN0/parse.js`
- `[MODIFY]` `src/domain/NaN0.test.js`
- `[NEW]` `src/domain/NaN0/stringify.test.js`
- `[NEW]` `src/domain/NaN0/comments.test.js`
