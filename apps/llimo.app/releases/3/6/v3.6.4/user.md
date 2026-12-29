---
version: "3.6.4"
status: "in_progress"
locale: "uk"
---

# Журнал сесії v3.6.4

## Запити та рішення Архітектора
- Задачі з `releases/backlog/pipeline-provider-and-bytes-format.md`: виправити `Unsupported provider "{provider}"` у `llimo3 pipeline run app` та форматування байтів у `ChatSessionModel.js`.
- Зауваження Архітектора: прибрати `_` (`options`) із серіалізації `ModelsCache`, зберігати кеш у прихованій директорії (`~/.llimo` / `.llimo`) замість кореня.
- Активовано режим оркестратора (`cocodev-orchestrator.md`), створено паспорт релізу `v3.6.4`.
- Додано модульні тести `ModelsCache.test.js` та кейс у `SessionStreamLoop.test.js` (124/124 unit, 3/3 stories, `tsc` build — PASS).
- Повторний запуск `llimo3 pipeline run app` показав: `Model Qwen/Qwen4-35B-A3B@hetzner failed: Unsupported provider ""` (порожній рядок провайдера).
- **Першопричина (`research`-субагент):** `resolveModelInfo` повертав знайдений `ModelInfo` із кешу з порожнім `provider: ""`, а `buildFallbackQueue` не фільтрував моделі з `!info?.provider`.
- **Верифікація (TDD Green):**
  - `releases/3/6/v3.6.4/task.spec.js`: **3/3 pass**
  - `pnpm --filter llimo.v3 run test:all`: **124/124 unit, 3/3 stories, `tsc` build PASS**
  - `pnpm --filter @nan0web/cnai run test`: **124/124 pass**

- **Оновлення рішення:** `fallback` у `@nan0web/cnai@3.12.4` інвертовано на `false` за замовчуванням; `SessionStreamLoop.js` декомпозується на 5 модулів (`StreamErrors.js`, `SessionUsage.js`, `AgentCommandRunner.js`, `StreamAttempt.js`, `SessionStreamLoop.js`).
