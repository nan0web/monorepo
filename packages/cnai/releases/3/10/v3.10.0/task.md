---
version: "3.10.0"
package: "@nan0web/cnai"
locale: "uk"
status: "done"
source: "../../backlog/context-projection-and-caching.md"
depends_on:
  - "@nan0web/inspect@3.12.0"
---

# Реліз v3.10.0: Оптимізація контексту (`Intent → Resolver → Projection`) та Prompt Caching

## Мета
Мінімізувати витрати input-токенів і дублювання між пакетами, перенісши екстракцію AST/контрактів у `@nan0web/inspect`, стандартизувавши контракт `Projection`, прибравши stub із `CnaiSearchAgent.js` та додавши явний `cacheControl` у провайдерах.

## Target Files
- `[NEW] packages/cnai/releases/3/10/v3.10.0/task.md`
- `[NEW] packages/cnai/releases/3/10/v3.10.0/user.md`
- `[NEW] packages/cnai/releases/3/10/v3.10.0/task.spec.js`
- `[MODIFY] packages/cnai/package.json` (додати `"@nan0web/inspect": "workspace:*"` у `dependencies`)
- `[MODIFY] packages/cnai/src/domain/FractalIndexer.js`
- `[NEW] packages/cnai/src/domain/Projection.js`
- `[MODIFY] packages/cnai/src/domain/CnaiSearchAgent.js`
- `[MODIFY] packages/cnai/src/domain/AiFallback.js`
- `[MODIFY] packages/cnai/src/domain/AI.js`
- `[MODIFY] packages/cnai/src/domain/index.js`
- `[MODIFY] packages/cnai/src/index.js`

## Definition of Done
- [x] **Дедуплікація L1-екстракції:** `FractalIndexer.js` делегує витяг сигнатур `FastApiDiscovery` з `@nan0web/inspect` замість власного regex-парсера та підключає `CallGraphIndex`.
- [x] **Контракт `Projection`:** Реалізовано `Projection extends Model` (`source`, `totalLines`, `bytes`, `totalTokens`, `hash`, `slice: [startLine, endLine]`, `content`) з `Projection.fromContent(...)`.
- [x] **Реальний `CnaiSearchAgent.js`:** Прибрано stub `"pending..."`; пошук виконується через інжектовані `VectorDB` + `Embedder` / `FractalIndexer.search` і повертає `Projection[]`.
- [x] **Prompt Caching (`cacheControl`):** `buildSdkParams()` у `AiFallback.js` формує `cacheControl` / `providerOptions` для Anthropic, OpenAI, Google, OpenRouter, а `AI.js` узгоджує метрики з `Usage.cachedInputTokens`.
- [x] **Верифікація:** `pnpm --filter @nan0web/cnai run release:spec`, `test:all` та `inspect` проходять без помилок.
