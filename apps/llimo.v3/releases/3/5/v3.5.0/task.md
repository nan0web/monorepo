# Release v3.5.0 — Chat Viewer & Web Adapter (OLMUI / ModelAsApp)

> **Статус:** План (не в роботі). Поточний фокус — закриття `v3.4.5` та пов'язаних релізів/пакетів.

## Ціль релізу
Зробити перегляд і керування історією чатів однаково зручними в **CLI** та у **Web UI** без дублювання бізнес-логіки — за рахунок єдиної `ModelAsApp` / OLMUI-архітектури (`show`, `ask`, `progress`, `result` + `this._.db`).

## Поточний стан (на базі v3.4.5)
- **Вже працює в CLI:**
  - `llimo3 chat select [partialId]` (дата/час, `shortId`, токени, вартість, `@title` або перші 12 слів першого user-повідомлення).
  - `llimo3 chat show [sessionId] [--msg <spec>]` (діапазони у стилі `slice`: `-1`, `-2`, `2..5`, `2..`, `..3`, `2,5`).
  - `llimo3 chat export [sessionId] [--msg <spec>] [--out file.md]`.
  - Автозбереження `@title` і статистики (`tokens`, `cost`, `calls`, `updatedAt`) у `meta` через `SessionMeta.js`.
- **Ще немає:**
  - Аліасу/інтерактивного перегляду `llimo3 chat view` (покрокове гортання повідомлень).
  - Web-адаптера та тонкого backend-моста (HTTP/SSE/WS) для `ModelAsApp`.

## Архітектура розділення Backend / Frontend (OLMUI)
```
Browser (Web Adapter: @nan0web/ui-lit / @nan0web/ui-react)
   ▲  intents: show / ask / progress / result (SSE/WS)
   ▼  commands & user answers (HTTP/WS)
Thin Backend Runtime (Node.js)
   ├─ Інжект портів: db (DBFS + @chat/@local), ai, os (OSExecutor), i18n
   └─ Запускає ті самі доменні моделі:
        LlimoApp / ChatSessionModel / ChatSelectModel / ChatShowModel / ChatExportModel / ChatViewModel
```

- **Фронтенд** не читає файли й не знає про `DBFS`/`node:fs` — він лише рендерить інтенції (`show`, `ask`, `progress`, `result`) із JSON-схем моделей.
- **Бекенд** тримає всі адаптери (`DBFS`, `OSExecutor`, AI-провайдери) і транслює інтенції `AsyncGenerator` моделей у транспорт (CLI або SSE/WebSocket).
- **Домен** (`src/domain/**`) залишається спільним і чистим від середовища виконання.

## Заплановані задачі v3.5.0

### 1. Chat View (`llimo3 chat view`)
- [ ] Додати `ChatViewModel` (та/або аліас `view` для інтерактивного режиму `show`):
  - вибір сесії (якщо не передано `sessionId` і немає `@local/current`);
  - інтерактивна навігація повідомленнями (наступне / попереднє / перейти до `#N` / пошук / експорт поточного повідомлення);
  - очищення службових блоків `[PHASE INSTRUCTIONS] ...` у `extractFirstUserWords()` для старих чатів.

### 2. Підготовка домену до чистого OLMUI (без Node-прив'язок)
- [ ] Прибрати залишкові `inspect` warnings у змінюваних моделях:
  - JSDoc + `data/_/t.nan0` словник для `ChatHistoryCommands.js` (українська та англійська локалі).
  - Прибрати явні `.nan0` розширення у `saveDocument('@local/current.nan0')` (`SessionStreamLoop.js`, `ChatSessionModel.js`).
- [ ] Перевести всі залишкові `node:path`/`fs` виклики (`InputPacker.js`, `PromptBuilder.js`, `TestRunner.js`, `LsCommand.js`, `StatsReportModel.js`, `AiStrategyModel.js`) на `this.$db` / порти бекенду.
- [ ] Перевести вихідний промпт (файли, які відправляються моделі) із H2/H3 + markdown-огорож на строгий `---boundary:...---` формат, щоб вміст markdown-файлів не ламав парсинг/розмітку.

### 3. Тонкий Backend-міст для інтенцій
- [ ] Реалізувати мінімальний транспорт `AsyncGenerator -> SSE/WebSocket` (запуск `ModelAsApp` з інжектованими `db`, `ai`, `os`, `t`).
- [ ] Додати ендпоінти:
  - список і метадані сесій (`meta`, токени, вартість, `@title`, дата);
  - читання повідомлень сесії (`--msg` slice);
  - інтерактивний запуск команд/чату з поверненням відповідей на `ask`.

### 4. Data-driven Web Adapter
- [ ] Створити мінімальний Web UI адаптер (`apps/llimo.v3` web entry або окремий пакет `@nan0web/llimo-web`), який рендерить:
  - сайдбар історії чатів (сортування за датою, пошук, іконки категорій з `## Категорізація title`, токени й вартість);
  - перегляд переписки та деталей повідомлень;
  - форми `ModelAsApp` із метаданих моделей (`static UI`, `static <field>`).

### 5. QA та контракти
- [ ] Сценарні тести (`*.story.js`) на In-Memory `@nan0web/db`, які підтверджують ідентичний потік інтенцій для CLI і Web-транспорту.
- [ ] `release:spec` + `test:all` + `inspect` з 0 новими попередженнями.

## Target Files
- `src/domain/app/ChatSessionModel.js`
- `src/domain/app/chat/AnswerActions.js`
- `src/domain/app/chat/ChatHistoryCommands.js`
- `src/domain/app/chat/ChatHistoryCommands.test.js`
- `src/domain/app/chat/InputPacker.js`
- `src/domain/app/chat/InputPacker.test.js`
- `src/domain/app/chat/SessionStreamLoop.js`
- `src/domain/app/chat/SessionStreamLoop.test.js`
- `src/domain/app/commands/ValidateCommand.js`
- `src/domain/pipeline/PipelineApp.js`
- `src/domain/pipeline/PipelineApp.test.js`
- `src/domain/pipeline/pipelines/AppPipelineModel.js`
- `releases/3/5/v3.5.0/task.spec.js`
- `releases/3/5/v3.5.0/user.md`
