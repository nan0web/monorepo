---
version: "3.12.4"
status: "done"
locale: "uk"
---

# Release v3.12.4 — Інверсія Fallback (`false`), Hetzner `.chat()` та актуальні моделі

## Контекст
`AI.streamText()` / `AI.generateText()` виконували прихований fallback по всьому кешу моделей, підміняючи помилкову модель на іншу (наприклад, `zai-glm-4.7@cerebras` 404). Крім того, провайдер `hetzner` звертався до `/v1/responses` замість `/v1/chat/completions`, а `hetzner.info.js` містив застарілі моделі.

## План реалізації (TDD)
- [x] **1. Інверсія `fallback` (Zero-Value Default):** у `StreamOptions` (`AiFallback.js`, `AI.js`) дефолт `fallback = false`; без явного `fallback: true` помилка моделі прокидається без підміни.
- [x] **2. Метадані `usedModel` / `usedProvider`:** `AI.streamText()` повертає `usedModel` та `usedProvider`.
- [x] **3. Hetzner `.chat(model.id)`:** у `AiProviderFactory.js` / `AiFallback.js` провайдер `hetzner` працює через `/v1/chat/completions`.
- [x] **4. Оновлення `hetzner.info.js`:** актуалізувати список моделей (`GLM 5.3`, `GLM 5.3 Flash`, `Qwen4 35B`).
- [x] **5. Верифікація:** `pnpm --filter @nan0web/cnai run test` та `release:spec`.

## Target Files
- `[NEW]` `releases/3/12/v3.12.4/{task.md,user.md,task.spec.js}`
- `[MODIFY]` `src/domain/core/AiFallback.js`
- `[MODIFY]` `src/domain/core/AI.js`
- `[MODIFY]` `src/domain/core/AiModelScoring.js`
- `[MODIFY]` `src/domain/core/AiProviderFactory.js`
- `[MODIFY]` `src/domain/core/HetznerProvider.story.js`
- `[MODIFY]` `src/providers/hetzner.info.js`
