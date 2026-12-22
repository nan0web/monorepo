---
version: "3.4.4"
locale: "uk"
---

# Користувацька історія (v3.4.4)

Як користувач `llimo3`, я хочу:
1. Завжди бачити шлях до директорії з логами поточної сесії, щоб легко відкривати `response.md` чи `messages.jsonl`.
2. Чітко відрізняти першу спробу моделі (`◆ model@provider`) від її повторних спроб (`  ↳ model@provider`) завдяки деревоподібному відступу.
3. Редагувати стратегію через `llimo3 strategy edit` за допомогою зручного `select`-меню (додати, видалити, перемістити вгору/вниз, замінити модель) та бачити шлях до файлу стратегії.
4. Бачити список моделей у `llimo3 models` та `llimo3 models "*nano*"` (зараз `ModelsModel` з `@nan0web/cnai` повертає порожній список `Available AI Models`, оскільки `LlimoApp` не передає `modelProvider` / `ctx.ai` у `ModelsModel`).

## Ітерація 2 (баг-репорт)
- **Зауваження користувача:** `llimo3 models` показує лише заголовок `Available AI Models` без списку моделей.
- **Причина:** У `@nan0web/cnai` клас `AI` зберігає моделі у приватному полі `#models` і віддає їх через `getModelsMap()`, а не через публічну властивість `ai.models`. `LlimoApp` (і `StrategyEditModel`) зверталися до `ai.models`, тому завжди отримували порожню `Map`.
- **Рішення:** Використовувати `typeof ai.getModelsMap === 'function' ? ai.getModelsMap() : ai.models` у `LlimoApp.js` та `AiStrategyModel.js`, зафіксувати контрактним тестом у `task.spec.js`.

## Ітерація 3 (ціни, @validate для read-only команд та стратегії cheap/private)
- **Зауваження користувача:**
  1. Виправити `$0.000000` (1А: порожня `ai.getModelsMap()` через кеш таймстампу `~/models-refresh` без кешу моделей; 1Б: `Pricing.calc()` некоректно додає `cacheRead` до `prompt` і не отримує `cachedInputTokens`).
  2. Не блокувати прості read-only команди (`@get`, `@ls`, `@search`, `@workflow`, `@help`) через `@validate` mismatch.
  3. Оновити дефолтну `cascadeQueue` (`zai-glm-4.7@cerebras` замість `glm-4.7@cerebras`) та додати пресети стратегій `cheap` і `private`.
- **Рішення:** Реалізувати через TDD (Red → Green) у `Pricing.js`, `ValidateCommand.js`, `SessionStreamLoop.js` та `AiStrategyModel.js`.
