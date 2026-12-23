# Release v3.5.0 — `VersionsApp` (`bin/versions.js`)

## Goal
Переписати `bin/versions.sh` на архітектуру NaN•Web (`ModelAsApp` + `this.$db` + `@nan0web/ui`) з підтримкою кількох пакетів, JSON-звіту, швидкого виявлення та прогресу.

## Definition of Done
- [x] `VersionsApp` реалізовано в `bin/versions.js` зі збереженням формату `bin/versions.sh`
- [x] Підтримка 1, кількох або всіх пакетів/додатків, `--json`, `--out`, `--unpublished`, `--dirty`, `--offline`
- [x] Миттєве виявлення директорій `packages/*` і `apps/*` (без повного обходу дерева файлів)
- [x] Інтенції `progress(msg, current, total)` на кожному пакеті та відображення прогресу в CLI
- [x] Контрактні тести `bin/versions.test.js` та `releases/3/5/v3.5.0/task.spec.js` проходять

## Target Files
- `bin/versions.js`
- `bin/versions.test.js`
- `package.json`
- `releases/3/5/v3.5.0/task.md`
- `releases/3/5/v3.5.0/user.md`
- `releases/3/5/v3.5.0/task.spec.js`
