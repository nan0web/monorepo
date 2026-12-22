---
version: "3.7.0"
package: "@nan0web/csv0"
locale: "uk"
status: "done"
---

# Журнал релізу v3.7.0

## Ітерація 1 — Контракти та TDD
- Прочитано `task.md`, `src/csv.js`, `src/index.js`, `src/domain/CSV0Format.js`.
- Підтверджено архітектуру: `skipHeader = false` у `stringifyCSV` та окремий модуль `src/table.js` для `formatTable` (без циклічних імпортів, кожна функція ≤ 35 рядків).
- Створено контрактні тести у `task.spec.js`.
- TDD Red підтверджено (`release:spec` впав через відсутній експорт `formatTable`).

## Ітерація 2 — Реалізація та верифікація
- Додано `skipHeader = false` у `packages/csv0/src/csv.js`.
- Створено `packages/csv0/src/table.js` із `formatTable` та `@typedef` (`TableColumn`, `TableFormat`, `FormatTableOptions`).
- Експортовано `formatTable` через `packages/csv0/src/index.js`.
- Верифікація: `release:spec` (27/27), `test` (17/17), `test:docs` (2/2), `test:release` (15/15), `build` (`tsc`), `knip --production` — усе зелене.
- Примітка `nan0inspect audit .`: `Phase`/`Hygiene`/`Export`/`Verification`/`Circular Dependency` — OK; два pre-existing зауваження (`missing_i18n_dep`/`missing_i18n_data` у `BooleanFormat.js` та відсутність `snapshots/`) не належать до скоупу v3.7.0.
