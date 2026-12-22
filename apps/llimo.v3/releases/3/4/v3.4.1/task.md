---
version: "3.4.1"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/llimo.v3` v3.4.1

## Мета
Виправити парсинг inline-boundary та неформатних команд `@cmd`, додати прогрес-фідбек перед формуванням промпта (з 12-годинним інтервалом для `refreshModels`), очистити CLI-вивід та виправити `--continue` після `@validate`-only відповіді.

## Definition of Done
- [x] `StrictBoundaryInterpreter`: розбиває inline boundary з дефісами/діапазонами та відновлює `---boundary---\n@cmd args\n---boundary---`.
- [x] `SessionStreamLoop`: показує `progress` для `Packing messages...`, `Refreshing models info...` (не частіше разу на 12 год) і `Packing system instructions...`, ховає тимчасові прогреси через `{ stop: 'hide' }`.
- [x] Чистий CLI-вивід: `LLiMo Chat Session (continue): ...`, видалено `Session logs saved`, компактні метрики з тисячами, `Cache` та `T/s`.
- [x] `ValidateCommand`: розділено `formatValidationSummary` (для UI без інструкцій LLM) і `buildValidationCorrectionPrompt` (вимога перевидати всю відповідь разом із `@validate`).
- [x] `ChatSessionModel --continue`: при `response.md` без виконуваних блоків (напр. лише `@validate`) перевідправляє `prompt.md`, а не падає в інтерактивний `ask('input')`.
- [x] Усі тести (`release:spec`, `test:all`) зелені.

## Target Files
- `[NEW]` `releases/3/4/v3.4.1/{task.md,task.spec.js,user.md}`
- `[MODIFY]` `src/utils/StrictBoundaryInterpreter.js`, `src/utils/StrictBoundaryInterpreter.test.js`
- `[MODIFY]` `src/domain/app/ChatSessionModel.js`, `src/domain/app/ChatSessionModel.test.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.js`, `src/domain/app/chat/SessionStreamLoop.test.js`
- `[MODIFY]` `src/domain/app/commands/ValidateCommand.js`
