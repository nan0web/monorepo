---
version: "3.5.5"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/ui-cli` v3.5.5

## Мета
Додати підтримку `--no-<flag>` як еквівалента `--<flag>=false` у `modelFromArgv` для булевих прапорців (`--no-mcp`, `--no-rules` тощо).

## Definition of Done
- [x] `modelFromArgv`: `--no-<flag>` встановлює `false` для відповідного поля моделі.
- [x] `IntentDispatcher`: прогрес-індикатори виводяться у `stderr` (з перевіркою `process.stderr.isTTY`) та підтримують `stop: 'hide'`.
- [x] Покрито тестами у `src/ui/core/modelFromArgv.test.js` та `task.spec.js`.

## Target Files
- `[NEW]` `releases/3/5/v3.5.5/{task.md,user.md,task.spec.js}`
- `[MODIFY]` `src/ui/core/modelFromArgv.js`
- `[MODIFY]` `src/ui/core/modelFromArgv.test.js`
- `[MODIFY]` `src/ui/core/IntentDispatcher.js`
