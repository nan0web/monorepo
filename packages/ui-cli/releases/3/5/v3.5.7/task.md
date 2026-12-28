---
version: "3.5.7"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/ui-cli` v3.5.7

## Мета
Додати підтримку transient/clear режиму (`clear: true` / `transient: true`) для `ProgressBar`, `Spinner` та `IntentDispatcher`, щоб при завершенні прогресу рядок повністю очищався і не залишав артефактів (`[00:01] [ <=> ] 0 ✔ ...`) над інтерактивним меню.

## Definition of Done
- [x] Оформлено патч-реліз у `packages/ui-cli/releases/3/5/v3.5.7/` (`task.md`, `user.md`, `task.spec.js`).
- [x] Контрактні тести (TDD Red → Green): `clear: true` та `transient: true` очищають рядок прогресу/спінера без виводу фінального `✔ ...` у TTY та non-TTY.
- [x] `ProgressBar`, `Spinner` та `ProgressBarModel` підтримують `clear` / `transient` (за замовчуванням `false`).
- [x] `IntentDispatcher` (`#stopIndicator`, `clearActiveProgress`, `progressIntent` у non-TTY) коректно очищає індикатори з `clear: true` / `transient: true` (окрім `stop: 'error'`, якщо не `stop: 'hide'`).
- [x] `pnpm --filter @nan0web/ui-cli run test:all` та `nan0inspect` проходять без помилок.

## Target Files
- `[NEW]` `releases/3/5/v3.5.7/{task.md,user.md,task.spec.js}`
- `[MODIFY]` `releases/backlog.md`
- `[MODIFY]` `src/ui/impl/progress.js`
- `[MODIFY]` `src/ui/impl/spinner.js`
- `[MODIFY]` `src/domain/prompt/ProgressBarModel.js`
- `[MODIFY]` `src/ui/core/IntentDispatcher.js`
- `[MODIFY]` `package.json`
- `[MODIFY]` `src/README.md.js`
- `[MODIFY]` `README.md`
- `[MODIFY]` `docs/en/README.md`
- `[MODIFY]` `docs/uk/README.md`
