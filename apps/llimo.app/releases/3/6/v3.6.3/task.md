---
version: "3.6.3"
status: "ready"
locale: "uk"
---

# Release v3.6.3 — Models Cache TTL, `--refresh-models` & Strategy Summary Metrics in Selector

## Контекст
При кожному запуску `llimo3 strategy edit`, `llimo3 strategy list` або `llimo3 models` список моделей завантажується з мережі заново, оскільки моделі зберігаються лише в пам'яті `AI`. Також при виборі активної стратегії (`selectActiveStrategy`) у списку не видно агрегованих метрик (мінімальна приватність, швидкість, контекст).

## План реалізації (TDD)
- [x] **1. Єдиний дисковий кеш моделей (`ModelsCache`) з TTL:** зберігати моделі + `updatedAt` у DB (`~/models-cache` або `@local/models-cache`) і відновлювати через `ai.setModels(...)` без мережевих запитів, якщо TTL не сплив.
- [x] **2. Прапорець `--refresh-models`:** додати підтримку `--refresh-models` для примусового оновлення кешу в `StrategyApp`, `StrategyEditModel`, `StrategyListModel`, `ChatSessionModel` та `LlimoApp.runModels()`.
- [x] **3. Strategy Summary Metrics in Selector:** при виборі стратегії (`selectActiveStrategy`) показувати мінімальний бал приватності (`PRIV`), мінімальну швидкість (`SPEED`) та мінімальний контекст із множниками (`256 KT`, `1 MT`).
- [x] **4. Інтеграція та перевірка:** `release:spec`, `test:all`, `inspect`.

## Target Files
- `[NEW]` `releases/3/6/v3.6.3/{task.md,user.md,task.spec.js}`
- `[NEW]` `src/utils/ModelsCache.js`
- `[MODIFY]` `src/utils/ModelMetrics.js`
- `[MODIFY]` `src/domain/strategy/AiStrategyModel.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.js`
- `[MODIFY]` `src/domain/app/ChatSessionModel.js`
- `[MODIFY]` `src/domain/app/LlimoApp.js`
- `[MODIFY]` `package.json`
