# Release v3.8.0: EmbeddingProviderModel & Normalized Thresholds (`@nan0web/ai`)

## Objective
Реалізувати поліморфну інфраструктуру векторних ембедингів у `@nan0web/ai` на базі `Model-as-Schema` (`@nan0web/types`) для використання в семантичному роутингу та пошуку без залежності від конкретної моделі чи провайдера.

## Scope & Architecture
1. **`EmbeddingProviderModel`** (усі `help` англійською мовою):
   - `id`: унікальний ідентифікатор провайдера (`e5-large`, `e5-small`, `bge-m3`, `openai-3-small`).
   - `endpoint`: за замовчуванням `'http://127.0.0.1:8000'` (локальний сервер), конфігурується на віддалений сервіс (напр. `https://glodov-embeddings.hf.space` — `intfloat/multilingual-e5-large`, 1024d).
   - `dimensions`: розмірність вектора (`1024`, `384`, `1536`).
   - `queryPrefix` / `passagePrefix`: префікси для вузлів матриці та текстів новин (напр. `'query: '` та `'passage: '` для сімейства `E5`, порожні для `BGE-M3`).
   - `noiseFloor` ($\mu_0$) та `matchCeiling` ($\mu_1$): калібрувальні межі векторного простору моделі.
   - `defaultBanLevel`, `defaultIncludeLevel`, `dedupLevel`: нормалізовані пороги $u \in [0, 1]$.
2. **Методи спільного знаменника порогів:**
   - `toRawThreshold(u)`: проєкція $\tau_{\text{provider}}(u) = \mu_0 + u \cdot (\mu_1 - \mu_0)$.
   - `normalizeScore(cos)`: зворотна нормалізація $\text{clamp}((\cos - \mu_0) / (\mu_1 - \mu_0), 0, 1)$.
3. **Клієнт та Fallback:**
   - HTTP-драйвер з підтримкою пакетних JSON-масивів (Gradio/HF Space API та локальний `127.0.0.1` API).
   - Опціональний локальний fallback на `@xenova/transformers` (`q8` ONNX, ~200–350 MB RAM для `e5-small` / ~750–950 MB RAM для `e5-large`) у разі недоступності HTTP-сервера.

## Definition of Done (TDD First)
- [ ] Написано контрактні тести `task.spec.js` (Red -> Green) для `EmbeddingProviderModel` (`127.0.0.1` дефолт, конфігурування HF Space, `toRawThreshold`, `normalizeScore`, префікси `E5` vs `BGE-M3`).
- [ ] Реалізовано `EmbeddingProviderModel` та `EmbeddingClient` (HTTP + fallback-інтерфейс).
- [ ] Пройдено `pnpm --filter @nan0web/ai run test:all` та `nan0inspect`.
