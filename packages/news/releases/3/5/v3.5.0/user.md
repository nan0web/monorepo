# Release v3.5.0 — Живий Трекінг та Фідбек

## Метрики Виконання
- **Статус:** Completed (TDD Green)
- **Ітерації:** 2
- **Перевірки:** `release:spec` (6/6), `test:all` (`test` 12/12, `tsc`, `knip`), `nan0inspect domain packages/news` (exit 0), `@nan0web/ai` `Embedder.test.js` (4/4) & `tsc`
- **Оновлено:** 2026-12-02

## Рішення та Фідбек Архітектора (Append-Only)
- **2026-12-02 (Code Review #1):**
  1. `EmbeddingProviderModel.js`: прибрати `= ...` після `super()` та додати описи до `@type` JSDoc.
  2. `NewsArticle.js`: прибрати ES Class Fields та `Object.assign`, перейти на чистий `Model-as-Schema` + `super({ keywords: [], blocks: [], ...data })`; додати `inspect.config.nan0` у `packages/news`.
  3. `data/matrix/**/*.md`: прибрати зайві `polarity: exclude`, `enabled: true`, `weight: 1`; у `MatrixNodeModel` зробити `disabled: false` за замовчуванням.
  4. `MatrixLoader.js`: використати `SHA-256` (`crypto.subtle`) для кешу, підтримати `.nan0` та інші формати документів, використати `@nan0web/markdown` для парсингу `.md`.
- **2026-12-02 (Clarify-First):**
  1. `EmbeddingProviderModel` створюється як базова модель і контракт у `@nan0web/ai` (розширюється під окремі потреби; `Embedder` наслідує/реалізує її).
  2. Стартові `.md` файли матриці зберігаються у `packages/news/data/matrix/`.
  3. Нормалізація raw cosine similarity $s \in [-1, 1]$ у $u \in [0, 1]$: `Math.max(0, s)` (обмежено `[0, 1]`).
  4. Поріг схожості дедуплікації (`dedupThreshold`) для 72-годинного вікна: `0.90`; у `NewsArticle` додаються перші пару блоків (`blocks`).
  5. `NewsArticle` розширюється полем `blocks`, а `SemanticRouter` інтегрується в `NewsCollectorApp`.
