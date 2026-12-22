---
version: "3.4.4"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/llimo.v3` v3.4.4

## Мета
Покращити візуальну ієрархію виводу моделей/спроб (`◆` та деревоподібні відступи з `↳`), показувати шлях до логів сесії за замовчуванням (`verbose: true`), а також переробити `llimo3 strategy edit` на зручний інтерактивний `select`-редактор черги моделей із показом шляху до конфігураційного файлу.

## Definition of Done
- [x] `ChatSessionModel`: `static verbose` має `default: true` і при старті сесії виводить шлях до папки логів (`Session logs saved: {path}`).
- [x] `SessionStreamLoop`: перша спроба моделі виводиться з префіксом `◆ `, а повторні спроби (retries) — з відступом `'  '.repeat(retriesUsed) + '↳ '`.
- [x] `StrategyEditModel`: показує шлях до конфігураційного файлу стратегії та надає інтерактивний `select`-інтерфейс для переміщення, заміни, видалення й додавання моделей, редагування параметрів і збереження.
- [x] `LlimoApp`: передає `modelProvider` на базі `this._.ai.getModelsMap()` у `ModelsModel`, щоб `llimo3 models` показував доступні моделі.
- [x] `SessionStreamLoop` + `Pricing`: оновлювати моделі коли `ai.getModelsMap().size === 0` (без фейкового `$0.000000`), передавати `cachedInputTokens` у `Pricing.calc()` та коректно рахувати вартість кешованих/некешованих токенів.
- [x] `ValidateCommand` + `SessionStreamLoop`: не блокувати read-only команди (`@get`, `@ls`, `@search`, `@workflow`, `@help`) через `@validate` mismatch, щоб модель могла прочитати файли.
- [x] `AiStrategyModel`: оновити дефолтну `cascadeQueue` (`zai-glm-4.7@cerebras` замість `glm-4.7@cerebras`, прибрати неіснуючі/порожні моделі) та додати пресети `cheap` і `private`.
- [x] Усі тести (`release:spec`, `test:all`) зелені.

## Target Files
- `[NEW]` `releases/3/4/v3.4.4/{task.md,task.spec.js,user.md}`
- `[MODIFY]` `packages/cnai/src/domain/core/{Pricing.js,Pricing.test.js}`
- `[MODIFY]` `src/domain/app/ChatSessionModel.js`
- `[MODIFY]` `src/domain/app/LlimoApp.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.js`
- `[MODIFY]` `src/domain/app/commands/ValidateCommand.js`
- `[MODIFY]` `src/domain/strategy/AiStrategyModel.js`
