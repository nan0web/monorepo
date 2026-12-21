---
version: "3.10.0"
package: "@nan0web/cnai"
locale: "uk"
---

# Журнал рішень Архітектора (`v3.10.0`)

## Ітерація 0 — Ініціалізація
- Створено паспорт релізу на базі `releases/backlog/context-projection-and-caching.md` після публікації `@nan0web/cnai@3.9.0`.
- Погоджено додавання `"@nan0web/inspect": "workspace:*"` до `dependencies` у `packages/cnai/package.json`.
- Винесено AST Call Graph у парний реліз `@nan0web/inspect@3.12.0`.

## Ітерація 1 — Реалізація (TDD Red → Green)
- Написано `releases/3/10/v3.10.0/task.spec.js` (11 контрактних тестів на 4 блоки DoD) і підтверджено TDD Red.
- Підключено `"@nan0web/inspect": "workspace:*"` у `packages/cnai/package.json` (`FastApiDiscovery` та `CallGraphIndex` вже доступні в `@nan0web/inspect@3.11.1`).
- Реалізовано `Projection extends Model` із `Projection.fromContent(...)` та експортовано в `src/domain/index.js` і `src/index.js` (для `knip --production`).
- `FractalIndexer.js` делегує `_extractApiCard` у `FastApiDiscovery`, додає `buildCallGraph()` і `findReferences()` через `CallGraphIndex`.
- `CnaiSearchAgent.js` прибрано stub `"pending..."` / `"(Stub)"`, реалізовано пошук через інжектовані `fractalIndexer`/`vectorDb` + `embedder` із поверненням `Projection[]`.
- `AiFallback.js` формує `providerOptions`/`cacheControl` для `anthropic`, `openai`, `google`, `openrouter`; `AI.js` додає `AI.normalizeUsage()` для узгодження `Usage.cachedInputTokens`.
- Усі `@type` описи в `FractalIndexer.js` та `Projection.js` заповнено за вимогами `nan0inspect`.
