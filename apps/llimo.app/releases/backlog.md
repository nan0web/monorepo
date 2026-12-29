---
version: backlog
type: roadmap
status: active
locale: uk
---

# Backlog: `llimo.v3` (пріоритезований план)

## Пріоритети (визначено Архітектором)

1. **Уніфікація в єдину версію (`llimo.v3` ↔ `llimo.app`)** — залишити одну канонічну версію додатку (без двох паралельних реалізацій), щоб уже через неї виконувати задачі.
2. **Економія токенів та інформативний пошук** — максимальна ефективність кожного запиту: `Intent → Resolver → Projection`, Prompt Caching, обрізання виводів, фікс `@search` через векторний індекс `@nan0web/cnai`, спрощений `@workflow` (лише ім'я), фікс склейки `---boundary------boundary:`.
3. **Рефакторинг під ліміти `nan0inspect`** — `<= 300` рядків на файл, `<= 40` рядків на метод, чистий `Model-as-Schema` v2, фікс fallback провайдера `<model>@<provider>`.
4. **Веб-пошук (`@web`)** — SearXNG (self-hosted на локальній машині без ключів), Brave/Tavily API, видимий Playwright-браузер з ручним проходженням капчі.
5. **Інтерактивний UX (`@title`, прикріплення файлів)** — гарантований вивід заголовка чату одразу після отримання (з підсвіткою), зручне підкріплення файлів в інтерактивному режимі.
6. **Self-healing loop & Quality gates** (`LLMAgent` із `packages/ai/src/domain/process/logic.js`).
7. **MCP Server** (`bin/mcp-server.js` — інтеграція з Vibe та IDE).

---

## 1. Уніфікація в єдину версію (`llimo.v3` → єдиний канонічний `llimo`)

- [x] Зафіксувати єдину точку входу (`llimo`) без дублювання двох окремих додатків `llimo.app` і `llimo.v3`.
- [x] Перенести `llimo.v3` у `apps/llimo.app@3.6.3` (legacy збережено в git-тезі `llimo.app-legacy-3.1.1`).
- [x] Перенести `SecurityGateModel` (декларативні правила в `data/security.nan0` + `.llimo/security.nan0`) та тонкі команди `pack` / `unpack` поверх `boundary` (для `pbcopy` / `pbpaste`).
- [x] Винести `WebShopperModel` у фрактально-агностичний рецепт `docs/uk/recipes/web-shopper.md`.
- [ ] **VS Code як OLMUI-адаптер (`ui-vscode`):** при поверненні до голосового раннера реалізувати його як тонкий UI-адаптер над єдиним ядром `llimo.app`, без дублювання бізнес-логіки.
- [ ] **Інтеграція `SubagentModel` у `LLMAgent`:** використати концепт headless JSON-воркера (через `this.$db`, без `node:fs`) у п. 6.
- [ ] **Примітка по `InitProjectModel` та `TranslateDocsModel`:** ініціалізація проєктів належить `nan0web init`, масовий переклад документації — `apps/mova.app`, релізи — `apps/release.app`.

---

## 2. Економія токенів та фікси протоколу

### 2.1. Інформативний векторний `@search` (`@nan0web/cnai`)
- [ ] Замінити deprecated-імпорт `@nan0web/ai` у `SearchCommand.js` на `@nan0web/cnai`.
- [ ] Виводити реальні поля контракту `Projection` (`source`, `slice`, `totalTokens`, `content`) замість `r.file` / `r.score`.
- [ ] Прибрати `json: true` придушення прогресу — явно показувати користувачу, **де** (`workspaceRoot`) і **як** (`vector` / `fallback`) виконується пошук.
- [ ] Заборонити тихий рекурсивний обхід домашньої теки (`~`): при відсутності векторного індексу явно повідомляти про це або обмежувати текстовий fallback `workspaceRoot` із лічильником прогресу та таймаутом.

### 2.2. Протокол `@workflow` і склейка boundary
- [ ] Спростити `---boundary:@workflow---`: передавати лише ім'я файлу (`code-style.md`), локаль підставляється з налаштувань (`--lang` / `--llm-lang`).
- [ ] Виправити склейку `---boundary------boundary:` у виводі `llimo chat show` / формуванні повідомлень.

### 2.3. Перенос сильних механізмів економії токенів
- [ ] **Каскадний пошук із хеш-кешем та Smart Early Stop (`KBSearchModel`)**: `cwd → local → deps`.
- [ ] **One-shot пакування контексту (`pack`)**: єдиний стартовий контекст за 1 запит (`.llimorc` aliases, `@ls`).
- [ ] **Авто-стиснення при переповненні (`L2 → L1`)**: згортання другорядних файлів до L1-карток `@nan0web/inspect`.
- [ ] **Модель `Intent → Resolver → Projection`**: каскад `AST/Inspect (0 tok) → VectorDB/HashCache (0 tok) → Grep/FS (0 tok) → Subagent`, повернення метаданих та `slice [start..end]`, правило `Batch-First`.
- [ ] **Чистий Fix-Context Builder**: при провалі `autoVerify` формувати нове коротке повідомлення (лише проблемні файли, L1-контракти, стиснутий `stderr`).
- [ ] **Активний Prompt Caching (`cachingMode`)**: передача `cacheControl` із `AiStrategyModel.cachingMode` у `@nan0web/cnai`.
- [ ] **Жорстке обрізання `stdout/stderr` (head + tail)** та **авто-компакція історії (`messages[]`)** у `@summary`.

---

## 3. Рефакторинг під ліміти `nan0inspect`

- [ ] Усунути всі зауваження `pnpm --filter @nan0web/llimo.v3 run inspect` (`Model-as-Schema` JSDoc, `super(data, options)`, `path`/`fs` імпорти в домені, явні `.json` розширення у `loadDocument`, словник `data/_/t`).
- [ ] Декомпозувати `ChatSessionModel.js` та інші файли `> 300` рядків (ліміт методу `<= 40` рядків).
- [ ] Виправити резолвер моделей `<model>@<provider>`: парсити провайдера з суфікса замість безумовного fallback на `openrouter`.
- [ ] Зафіксувати `pnpm run inspect` як обов'язковий крок конвеєра перевірок.

---

## 4. Веб-пошук (`@web`)

- [ ] **API-адаптер (основний, мінімум токенів):**
  - **SearXNG** (self-hosted на локальній машині, наприклад `http://localhost:8080`, без ключів; увімкнути `format: json` у `settings.yml`).
  - Опційно **Brave Search API** / **Tavily API**.
  - Повертати компактні проєкції `{ title, url, snippet }` у `---boundary:@web---`.
- [ ] **Видимий браузер (Playwright) для інтерактивного пошуку:**
  - Відкривати пошук / сторінку у видимому вікні.
  - За появи капчі — зупинятися й передавати керування людині (без авто-обходу), після проходження зчитувати результати.
- [ ] **Fetch + очищення сторінки в Markdown** із жорстким лімітом `maxTokens` / `slice`.

---

## 5. Інтерактивний UX (`@title`, підкріплення файлів)

- [ ] Перевірити, чому LLM не завжди повертає `---boundary:@title---` на першій відповіді (промпт / парсинг / формат).
- [ ] Як тільки приходить `@title`, одразу виводити заголовок користувачу в CLI окремим кольором.
- [ ] Продумати зручний спосіб підкріплення файлів у інтерактивному режимі.

---

## 6. LLMAgent Self-Healing Loop & Quality Gates Engine

Інтеграція доменного процесу `packages/ai/src/domain/process/logic.js` (`LLMAgent` на базі `ModelAsApp`) у `llimo.v3`:
- [ ] Pre-flight Baseline Gate (перевірка, чи репозиторій зелений до старту).
- [ ] Fast Per-File Gates (`node --check`, `prettier --check`, `node --test`, `tsc --noEmit`).
- [ ] Context Integration Gate (`testContext`) та Full Project Test Gate (`testProject`).
- [ ] Architectural Inspection Gate (`inspectProject` через `@nan0web/inspect`).
- [ ] Self-Healing Iteration Loop із `yield ask('autoContinue')` після `maxRetries`.
- [ ] Команда `llimo3 agent run <task>`.

---

## 7. MCP Server & Інтеграція з Vibe / IDE

- [ ] Створити `bin/mcp-server.js` (stdio JSON-RPC, експорт `run_pipeline`, `run_phase`, `detect_phase`, `run_inspector`).
- [ ] Додати `[[mcp_servers]]` у конфіг Vibe та перевірити `/mcp`.
- [ ] Опційно: Custom Tool `~/.vibe/tools/llimo_pipeline.py` (швидкий fallback).
- [ ] Опційно: суверенна мультимодельна стратегія (`Architect / Coder / Auditor`) та ізольований `git worktree` hill-climbing.
- [ ] Опційно: feature request для кастомних субагентів у `mistralai/mistral-vibe`.

---

## Посилання

- `packages/cnai/src/domain/intents/SearchSourcesIntent.js` — фрактальний векторний пошук
- `packages/ai/src/domain/process/logic.js` — `LLMAgent` OLMUI Model
- `src/domain/pipeline/PipelineRunner.js` — запуск pipeline
- `src/domain/pipeline/pipelines/AppPipelineModel.js` — 9-фазний конвеєр
- `docs/uk/workflows/subagent.md` — Zero-Hallucination протокол
- [x] **Models Cache TTL & `--refresh-models`:** Кешувати список моделей на кілька годин і не робити мережевий запит при кожному запуску `llimo3 strategy edit`; додати прапорець `--refresh-models` для примусового оновлення.
- [x] **Strategy Summary Metrics in Selector:** При виборі стратегії (`selectActiveStrategy`) показувати мінімальний бал приватності (`PRIV`), мінімальну швидкість (`SPEED`) та мінімальний контекст із множниками (`256 KT`, `1 MT`).
- [ ] **Local Models Energy Cost & `lms` Discovery:** Замість `free` для локальних моделей (`llamacpp`, `lmstudio`, `ollama`) рахувати оціночну вартість електроенергії (від швидкості ток/с та споживання ноутбука); підтягувати локальні моделі (напр. `google/gemma-4-12b` через `lms ls` / API) з їхньою швидкістю.
