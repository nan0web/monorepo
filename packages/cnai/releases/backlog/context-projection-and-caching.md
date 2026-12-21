---
version: backlog
package: "@nan0web/cnai"
locale: "uk"
status: "draft"
---

# Backlog: Оптимізація контексту (`Intent → Resolver → Projection`) та Prompt Caching

## Мета
Мінімізувати витрати input-токенів і дублювання між пакетами, перенісши екстракцію AST/контрактів у `@nan0web/inspect`, а в `@nan0web/cnai` залишивши векторний пошук, кешування промптів і роутинг моделей.

## Завдання

### 1. Дедуплікація та Call Graph (разом із `@nan0web/inspect`)
- [ ] **Прибрати дублікат L1-екстракції з `FractalIndexer.js`:** Витяг сигнатур, AST та L1-карток делегувати єдиному базовому API `@nan0web/inspect` замість окремого парсера в `cnai`.
- [ ] **Легкий AST Call Graph / `find-references` (без важкого type-checker):** Реалізувати у `@nan0web/inspect` (і споживати через `cnai`) детермінований індекс `import`/`export` та викликів символів на базі легкого синтаксичного AST-парсера (`oxc-parser` або поодинокий `ts.createSourceFile` без `createProgram`), з ігноруванням `node_modules` і потоковим звільненням AST (~30–80 МБ RAM).

### 2. Агент пошуку та `Projection`
- [ ] **Реалізувати `CnaiSearchAgent.js` (прибрати stub):** Підключити до реальної `VectorDB` + `Embedder` замість поточної заглушки `"Vector DB / RAG implementation pending..."`.
- [ ] **Контракт `Intent → Resolver → Projection`:** Стандартизувати відповідь пошуку/читання у вигляді `Projection` з метаданими (`source`, `totalLines`, `bytes`, `totalTokens`, `hash`) та точним діапазоном `slice: [startLine, endLine]`, щоб модель бачила обсяг ресурсу до повного читання.

### 3. API-оптимізація (Prompt Caching)
- [ ] **Активний `cacheControl` у провайдерах:** Додати явну розмітку кешованих блоків (`cacheControl` / `cache_control`) у запитах до провайдерів (Anthropic, OpenAI, Google, OpenRouter) для системного промпта та статичного контексту, узгодивши це з `Usage.cachedInputTokens`.
