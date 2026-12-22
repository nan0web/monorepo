---
version: "3.4.2"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/llimo.v3` v3.4.2

## Мета
Покращити CLI-індикацію під час вибору моделі та збереження файлів, а також не показувати меню верифікації (`pnpm test`), якщо в робочій директорії відсутній `package.json` або відповідні скрипти.

## Definition of Done
- [x] `SessionStreamLoop`: `Prompt: ...` виводиться як `progress` (зі зникненням через `{ stop: 'hide' }`), а `model@provider ~ $cost` — як `show` (`info`).
- [x] `FileChangeProcessor`: список файлів у `Files to save:` виводиться з префіксом `- ` (`- <filename>`).
- [x] `ChatSessionModel.runVerificationMenu`: пропускає меню або фільтрує команди, якщо `package.json` відсутній або не містить відповідних скриптів (`test`, `lint`, `test:validate`).
- [x] Усі тести (`release:spec`, `test:all`) зелені.

## Target Files
- `[NEW]` `releases/3/4/v3.4.2/{task.md,task.spec.js,user.md}`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.js`
- `[MODIFY]` `src/domain/app/chat/FileChangeProcessor.js`
- `[MODIFY]` `src/domain/app/ChatSessionModel.js`
- `[MODIFY]` `src/domain/app/ChatSessionModel.test.js`
