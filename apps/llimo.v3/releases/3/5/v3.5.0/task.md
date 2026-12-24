---
version: "3.5.0"
status: "ready"
locale: "uk"
---

# Реліз `@nan0web/llimo.v3` v3.5.0 (minor)

## Мета
Перевести двосторонній діалог `llimo3` на симетричний формат `---boundary:<name>--- ... ---boundary---` (замість Markdown-заголовків `##` / `###` / `####` у вихідних повідомленнях) та замінити миттєвий авто-ретрай при `@validate mismatch` на відкладену фіксацію, яка додається до наступного повідомлення користувача у блоці `---boundary:@validate---`.

## Узгоджені формати протоколу
- Відкладена валідація перед повідомленням користувача:
```text
---boundary:@validate---
missing: @get, @ls
unexpected: ...
---boundary---
---boundary:user---
...
---boundary---
```
- Воркфлоу у системному промпті та `@workflow`:
```text
---boundary:@data/uk/workflows/code-style.md---
...
---boundary---
```
- Інжектовані файли (`InputPacker`):
```text
---boundary:<path>---
<content>
---boundary---
```
- Результати команд (`@get`, `@ls`, `@search`, `@help`):
```text
---boundary:@<alias>---
<output>
---boundary---
```

## Definition of Done
- [x] `ValidateCommand`: додано компактний форматер `formatValidationNote(report)` для відкладеної нотатки `---boundary:@validate---` з короткими рядками `missing:` / `unexpected:` (без вимоги перевидати всю відповідь).
- [x] `AiStrategyModel`: `hallucinationAction` за замовчуванням змінено з `retry_then_fallback` на `defer` (відкласти нотатку до наступного повідомлення); `retry_then_fallback`, `skip_to_next`, `abort` залишаються опційними значеннями.
- [x] `SessionStreamLoop`: при `hallucinationAction === 'defer'` не надсилається автоматичний retry-запит; звіт фіксується в `ctx.pendingValidationNote` і препендиться як `---boundary:@validate---` перед `---boundary:user---` у наступному повідомленні (і скидається після відправки).
- [x] `InputPacker`: `packInput()`, `packStrictFiles()` та `expandChecklistLine()` формують блоки `---boundary:<path>---` замість `#### [filename](path)` + ```` ```ext ````.
- [x] `PromptBuilder` і `WorkflowCommand`: завантажені воркфлоу пакуються як `---boundary:@data/${locale}/workflows/<name>.md---` замість `## Specific Workflows` / `### Workflow: <name>` / `## Workflow: <name>`.
- [x] `GetCommand`, `LsCommand`, `SearchCommand`, `HelpCommand`: повертають вивід у форматі `---boundary:@<alias>---` замість `### Command: <alias>`.
- [x] `ChatSessionModel` + `PromptBuilder`: додано `--llm-lang` (default `'en'`) і `--lang` (default з `env.LOCALE` / `LC_ALL` / `LANG`), `system.md` (en + uk) оновлено під двосторонній boundary-формат із правилом мови `@title` та `@error` (`userLang`).
- [x] Всі тести (`release:spec`, `test`, `test:stories`, `build`, `inspect`) — зелені.

## Target Files
- `[NEW]` `releases/3/5/v3.5.0/task.md`
- `[NEW]` `releases/3/5/v3.5.0/user.md`
- `[NEW]` `releases/3/5/v3.5.0/task.spec.js`
- `[MODIFY]` `package.json` (`3.4.6` → `3.5.0`)
- `[MODIFY]` `src/domain/app/commands/ValidateCommand.js`
- `[MODIFY]` `src/domain/strategy/AiStrategyModel.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.test.js`
- `[MODIFY]` `src/domain/app/chat/InputPacker.js`
- `[MODIFY]` `src/domain/app/chat/InputPacker.test.js`
- `[MODIFY]` `src/domain/app/chat/PromptBuilder.js`
- `[MODIFY]` `src/domain/app/commands/GetCommand.js`
- `[MODIFY]` `src/domain/app/commands/LsCommand.js`
- `[MODIFY]` `src/domain/app/commands/SearchCommand.js`
- `[MODIFY]` `src/domain/app/commands/HelpCommand.js`
- `[MODIFY]` `src/domain/app/commands/WorkflowCommand.js`
- `[MODIFY]` `src/domain/app/ChatSessionModel.test.js`
- `[MODIFY]` `data/uk/system.md`
- `[MODIFY]` `data/en/system.md`
- `[MODIFY]` `src/domain/app/ChatSessionModel.js`
- `[MODIFY]` `src/domain/app/chat/PromptBuilder.test.js`
- `[MODIFY]` `src/domain/app/LlimoApp.js`
- `[MODIFY]` `src/domain/app/chat/ChatHistoryCommands.js`
- `[MODIFY]` `src/domain/app/chat/TestRunner.js`
- `[MODIFY]` `src/domain/pipeline/PipelineApp.js`
- `[MODIFY]` `src/domain/pipeline/pipelines/AppPipelineModel.js`
- `[MODIFY]` `src/domain/pipeline/pipelines/InspectPipelineModel.js`
- `[MODIFY]` `src/domain/pipeline/pipelines/LogicPipelineModel.js`
- `[MODIFY]` `src/domain/stats/StatsReportModel.js`
- `[MODIFY]` `src/domain/workflow/WorkflowApp.js`

## План кроків (після узгодження паспорту)
1. Написати контрактні тести TDD Red у `releases/3/5/v3.5.0/task.spec.js` (`node --test` / `pnpm --filter @nan0web/llimo.v3 run release:spec`).
2. Оновити `ValidateCommand.js`, `AiStrategyModel.js` та `SessionStreamLoop.js` (відкладена валідація `defer` + `---boundary:@validate---` перед `---boundary:user---`).
3. Оновити `InputPacker.js`, `PromptBuilder.js` та `WorkflowCommand.js` (вихідний boundary-формат для файлів і воркфлоу).
4. Оновити `GetCommand.js`, `LsCommand.js`, `SearchCommand.js`, `HelpCommand.js` (вихідний boundary-формат для результатів команд).
5. Оновити `system.md` під двосторонній boundary-протокол.
6. Оновити існуючі unit-тести (`SessionStreamLoop.test.js`, `InputPacker.test.js`, `ChatSessionModel.test.js`) під новий контракт.
7. Прогнати верифікаційний гейт (`release:spec`, `test`, `test:stories`, `build`, `inspect`) та оновити `version` у `package.json`.
