---
version: "3.6.0"
status: "ready"
locale: "uk"
---

# Реліз `@nan0web/llimo.v3` v3.6.0 (minor)

## Мета
Зробити `llimo.v3` максимально ефективним і зрозумілим у щоденній роботі: інформативний векторний `@search` через `@nan0web/cnai`, спрощений `@workflow` (лише ім'я файлу), фікс склейки `---boundary------boundary:`, гарантований вивід `@title` одразу після отримання та базові механізми економії токенів.

## Definition of Done
- [x] `SearchCommand`: переведено з deprecated `@nan0web/ai` на `@nan0web/cnai`, виводяться реальні поля `Projection` (`source`, `slice`, `totalTokens`, `content`), явно показується статус/директорія пошуку та прибрано тихий рекурсивний обхід домашньої теки (`~`).
- [x] `WorkflowCommand`: приймає лише ім'я файлу (`code-style.md`), локаль підставляється з налаштувань (`--lang` / `--llm-lang`).
- [x] Виправлено склейку `---boundary------boundary:` у виводі `llimo chat show` / формуванні повідомлень.
- [x] Перевірено, чому LLM не завжди віддає `---boundary:@title---`; отриманий заголовок виводиться користувачу одразу після приходу окремим кольором.
- [x] Обмеження виводів команд `stdout/stderr` (head + tail) для економії токенів.
- [x] Повний верифікаційний гейт (`release:spec`, `test:all`, `inspect`) — 0 помилок і 0 попереджень.

## Target Files
- `[NEW]` `releases/3/6/v3.6.0/user.md`
- `[NEW]` `releases/3/6/v3.6.0/task.spec.js`
- `[NEW]` `src/utils/truncateOutput.js`
- `[MODIFY]` `releases/3/6/v3.6.0/task.md`
- `[MODIFY]` `package.json`
- `[MODIFY]` `src/utils/StrictBoundaryInterpreter.js`
- `[MODIFY]` `src/domain/app/commands/SearchCommand.js`
- `[MODIFY]` `src/domain/app/commands/WorkflowCommand.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.js`
- `[MODIFY]` `src/domain/app/chat/ChatHistoryCommands.js`
- `[MODIFY]` `src/domain/app/chat/TestRunner.js`
- `[MODIFY]` `data/en/system.md`
- `[MODIFY]` `data/uk/system.md`

## Посилання
- Беклог: [`../../backlog.md`](../../backlog.md)
- Попередній реліз: [`../5/v3.5.0/task.md`](../5/v3.5.0/task.md)
- Векторний пошук: `packages/cnai/src/domain/intents/SearchSourcesIntent.js`
