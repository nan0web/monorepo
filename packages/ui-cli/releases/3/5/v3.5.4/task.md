---
version: "3.5.4"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/ui-cli` v3.5.4

## Мета
Перенести рендеринг активних `progress`-інтентів у `stderr` і додати режим `{ stop: 'hide' }` для повного прибирання тимчасового прогресу після завершення.

## Definition of Done
- [x] `IntentDispatcher`: записує прогрес-рядки та `hideActiveProgress()` у `process.stderr` замість `process.stdout`.
- [x] `IntentDispatcher`: `{ stop: 'hide' }` стирає прогрес у TTY і не друкує фінальний рядок у `stdout` (включно з non-TTY режимом).
- [x] Усі тести `@nan0web/ui-cli` зелені (`release:spec` + `test`).

## Target Files
- `[NEW]` `releases/3/5/v3.5.4/{task.md,task.spec.js,user.md}`
- `[MODIFY]` `src/ui/core/IntentDispatcher.js`
