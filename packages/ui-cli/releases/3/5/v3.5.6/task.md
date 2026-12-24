---
version: "3.5.6"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/ui-cli` v3.5.6

## Мета
Перенаправити вивід інтенцій `log` та `progress` у `process.stderr` у `IntentDispatcher` (що використовується в `bootstrapApp`), щоб `process.stdout` залишався чистим для даних (`show`, `result`, `--json`) при перенаправленні `> file.json`.

## Definition of Done
- [x] Оформлено патч-реліз у `packages/ui-cli/releases/3/5/v3.5.6/` (`task.md`, `user.md`, `task.spec.js`).
- [x] Контрактний тест (TDD Red → Green): `progress` і `log` пишуть у `stderr`, `show` і `result` — у `stdout`.
- [x] `IntentDispatcher`: рендер `progress` (`progressIntent`, `#stopIndicator`, `clearActiveProgress`, `stream`) та `log` (`logIntent`) перенаправлено у `process.stderr`.
- [x] `pnpm --filter @nan0web/ui-cli run test:all` проходить без помилок.
- [x] Перевірено `pnpm -s versions xml --offline --json > versions.json`.

## Target Files
- `[NEW]` `releases/3/5/v3.5.6/{task.md,user.md,task.spec.js}`
- `[MODIFY]` `src/ui/core/IntentDispatcher.js`
- `[MODIFY]` `src/ui/core/InputAdapter.js`
- `[MODIFY]` `package.json`
