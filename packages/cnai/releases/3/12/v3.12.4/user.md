---
version: "3.12.4"
status: "in_progress"
locale: "uk"
---

# Журнал сесії v3.12.4

## Запити та рішення Архітектора
- **Інверсія `fallback`:** Архітектор ухвалив інвертувати дефолт на `fallback: false` (Zero-Value Default). `AI.streamText()` та `AI.generateText()` не підміняють модель за спиною викликача; автоматичний fallback можливий лише за явним `{ fallback: true }`.
- **Hetzner:** Перевести `hetzner` на `.chat(model.id)` (`/v1/chat/completions`) та оновити `src/providers/hetzner.info.js` до актуальних моделей (`GLM 5.3`, `GLM 5.3 Flash`, `Qwen4 35B`).
- **Коментар Архітектора (hetzner.info.js):** Безкоштовних моделей на Hetzner більше немає (`freeModels: []`), додано ще дві моделі (`Aleph-Alpha/Bienenelfe-1`, `Aleph-Alpha/Kolibri-1`, а також `BAAI/bge-m3`) у `models`.

## Метрики Виконання
- **release:spec:** 71/71 pass (exit code `0`)
- **test:all:** pass (`test`, `test:stories`, `test:docs`, `build`, `lint`, `knip`, exit code `0`)
- **inspect:** exit code `0`
