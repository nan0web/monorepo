---
version: "3.4.6"
status: "in_progress"
locale: "uk"
---

# Реліз `@nan0web/llimo.v3` v3.4.6 (patch)

## Мета
Закріпити UX/CLI-виправлення та нові узгоджені команди `llimo3` у патч-релізі `v3.4.6`: строгий `-p/--prompt` проти позиційних шляхів файлів (із підтримкою пробілів), меню дій `AnswerActions` для довгих відповідей (> 10 рядків), заміну `chat empty` на `chat delete [ID] [--all]` з `type: 'text'` для математичної перевірки, а також `chat show --format md|txt`, `--out <file>` та коректний режим `!isTTY`.

## Definition of Done
- [x] Строгий `-p` / `--prompt` у `ChatSessionModel`: без `-p` позиційні аргументи трактуються як шлях/glob до файлу (враховуючи пробіли); якщо файл не знайдено — чітка помилка `Файл не знайдено` без відправки в LLM.
- [x] `InputPacker.isGlobPattern()` та `resolvePaths()` не запускають `db.browse('.', { depth: -1 })` для не-glob рядків і коректно працюють зі шляхами з пробілами.
- [x] `AnswerActions.js`: короткі відповіді (≤ 10 рядків) виводяться одразу через `show()`; довгі (> 10 рядків) показують меню з 5 опцій (Read / Save / Open in editor / Continue / Exit). `SessionStreamLoop.js` делегує вивід туди і тримається `<= 300 LOC`.
- [x] `ChatDeleteModel` (`llimo3 chat delete [ID] [--all]`) замінює `ChatEmptyModel` (`empty` прибрано з `CHAT_HISTORY_COMMANDS`); `--all` використовує `ask('input', { type: 'text' })` для перевірки `a + b` і очищає `@local/current`.
- [x] `ChatShowModel`: підтримує `--format md|txt`, `--out <file>` (автовизначення формату за розширенням) та режим `!isTTY` (без ANSI та інтерактивного `ask('select')`), без дублювання форматерів із `ChatExportModel`.
- [x] Готові фікси `formatRelativeAge()`, `formatCompactTokens()`, `formatMessagePreview()`, `buildValidationCorrectionPrompt()` та `ts` у `messages.jsonl` закріплено тестами.
- [ ] Усі перевірки (`release:spec`, `test`, `test:stories`, `build`, `inspect`) зелені (`release:spec` 53/53, `test` 118/118, `build` OK, `inspect` exit 0; у `test:stories` впав 1 сторонній тест `AppPipelineModel` post-phase inspector).

## Target Files
- `[NEW]` `releases/3/4/v3.4.6/{task.md,task.spec.js,user.md}`
- `[MODIFY]` `package.json` (`3.4.5` → `3.4.6`)
- `[NEW]` `src/domain/app/chat/AnswerActions.js`
- `[MODIFY]` `src/domain/app/ChatSessionModel.js`
- `[MODIFY]` `src/domain/app/chat/InputPacker.js`
- `[MODIFY]` `src/domain/app/chat/InputPacker.test.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.test.js`
- `[MODIFY]` `src/domain/app/chat/ChatHistoryCommands.js`
- `[MODIFY]` `src/domain/app/chat/ChatHistoryCommands.test.js`
- `[MODIFY]` `src/domain/app/commands/ValidateCommand.js`
- `[MODIFY]` `src/domain/pipeline/PipelineApp.js`
- `[MODIFY]` `src/domain/pipeline/PipelineApp.test.js`
- `[MODIFY]` `src/domain/pipeline/pipelines/AppPipelineModel.js`
