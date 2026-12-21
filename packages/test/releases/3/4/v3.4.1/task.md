---
version: 3.4.1
type: patch
status: active
locale: uk
source: packages/test/releases/backlog/fix-global-nan0test-cli.md
models: []
---

# 🚀 Patch v3.4.1: Виправлення глобального CLI `nan0test`

## 🏁 Overview (Огляд)
Усунення помилки `ERR_MODULE_NOT_FOUND: Cannot find package '@nan0web/ui-cli'` при запуску глобально встановленого `nan0test` (`pnpm --filter @nan0web/release test:all | nan0test parse --fail`).

## 🎯 Target Files
- `[MODIFY]` `packages/test/package.json`
- `[NEW]` `packages/test/src/commands/nan0test.test.js`
- `[NEW]` `packages/test/releases/3/4/v3.4.1/task.md`
- `[NEW]` `packages/test/releases/3/4/v3.4.1/task.spec.js`
- `[NEW]` `packages/test/releases/3/4/v3.4.1/user.md`

## 🎯 Scope (Задачі)
- [x] Перенести `"@nan0web/ui-cli": "workspace:*"` з `devDependencies` у `dependencies` у `packages/test/package.json`.
- [x] Додати `"bin/**/*.js"` до масиву `files` у `packages/test/package.json`.
- [x] Перевірити `bin/nan0test.js` та `src/commands/*.js` на інші імпорти з `devDependencies`.
- [x] Додати контрактний тест для `nan0test parse --fail` (`src/commands/nan0test.test.js`).
- [ ] Опублікувати патч-версію `@nan0web/test@3.4.1` та перевстановити глобально (`npm i -g @nan0web/test`).

## ✅ Acceptance Criteria (DoD)
- [x] `packages/test/package.json` містить `"bin/**/*.js"` у `files`.
- [x] `@nan0web/ui-cli` оголошено в `dependencies` (і відсутній у `devDependencies`).
- [x] `pnpm --filter @nan0web/test run test:all` проходить без помилок.
- [x] Документи релізу `releases/3/4/v3.4.1/{task.md,task.spec.js,user.md}` присутні.
- [ ] Глобальний виклик `pnpm --filter @nan0web/release test:all | nan0test parse --fail` виконується без `ERR_MODULE_NOT_FOUND`.
