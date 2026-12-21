# User Log — Release v3.12.1

## Ітерація 1 (2026-12-21)
- **Запит:** Реалізувати `packages/cnai/releases/3/12/v3.12.1/task.md`.
- **Рішення:**
  1. У `ModelProvider.js` експортовано `CacheConfig`, дефолтний шлях кешу перенесено з `chat/cache/{provider}.jsonl` на `@nan0/cache/models/{provider}.jsonl` (наявний home-маунт у `bin/nan0ai.js` → `~/.nan0web/cache/models/{provider}.jsonl`), додано опцію `cacheFile` у конструктор та `inspectCache()` / `onTrace` (`ProviderTrace`).
  2. У `ModelsModel.js` формат `table` переведено на `yield render('Table', ...)` з `interactive: false`, додано форматування чисел з роздільником тисяч (`Intl.NumberFormat('en-US')`) та форматування цін (`$0.20`, `$2.00`, `free` для `0`). Машиночитні формати `compact`, `tsv`, `json` збережено без змін.
  3. У `ModelsModel.js` додано поле `static verbose` і вивід діагностики джерел (`source`, `cacheFile`, `ttlStatus`, `updatedAt`, підказка `--no-cache`) через `yield show(...)` лише коли `--verbose` увімкнено.
  4. Написано контрактні тести `packages/cnai/releases/3/12/v3.12.1/task.spec.js` (TDD Red → Green).
- **Перевірки:** `release:spec`, `test:all` (`test`, `test:stories`, `test:docs`, `build`, `lint`, `knip`), `inspect` — зелені (0 помилок).

## Ітерація 2 (2026-12-21)
- **Зауваження користувача:**
  1. `cnai models --verbose` повернув `source=fallback` для всіх провайдерів (включно з `openrouter`, `hetzner`, `cerebras`, хоча API-ключі задані в `env`), а `~/.nan0web/cache/models/` не створився.
  2. У таблиці числові колонки `CONTEXT`, `PROMPT ($/1M)`, `COMPLETION ($/1M)` мають бути вирівняні по правому краю (ця можливість є в `Logger.table`).
  3. У виводі показувались лише старі захардкоджені моделі (`google`, `groq`, `mistral`, `llamacpp`) замість реальних моделей провайдерів із ключами.
- **Корінні причини:**
  1. `ModelProvider` викликав неіснуючі на `DB`/`DBFS` методи `fs.save()`/`fs.load()`/`fs.info()` замість `saveDocument()`/`loadDocument()`/`stat()`. Через це `writeCache()` кидав `TypeError`, а `catch` мовчки обнуляв `raw = []` і ставив `source=fallback`.
  2. `TableModel` і `table.js` у `@nan0web/ui-cli` не пробрасували `aligns` у `Logger.table(data, columns, { aligns })`.
  3. `ModelProvider.#resolveProvider` викликав `flatten([], name)` для провайдерів без API-ключа, через що `*.info.js` підмішували старі вбудовані списки.
- **Рішення:**
  1. У `ModelProvider.js` перейти на `saveDocument`/`loadDocument`/`stat` (із fallback на legacy `save`/`load`/`info` для старих mock-об'єктів у тестах), відокремити `try/catch` для `writeCache`, фіксувати `trace.error`, та не повертати фейкові списки для провайдерів без ключа (повертати `source: 'skipped'`).
  2. У `@nan0web/ui-cli` (`TableModel.js`, `table.js`) додати підтримку `aligns` і передавати `{ aligns }` у `logger.table`.
  3. У `ModelsModel.js` передавати `aligns: ['left', 'left', 'right', 'right', 'right']` та показувати `trace.error` у `--verbose`.

## Ітерація 3 (2026-12-21)
- **Зауваження користувача:**
  1. Дедуплікувати моделі Hetzner (прибрати дублі `baai/bge-m3` / `BAAI/bge-m3`, `qwen/qwen4-35b-a3b` / `Qwen/Qwen4-35B-A3B`, `z-ai/glm-5.3` / `zai-org/GLM-5.3`, `z-ai/glm-5.3-flash` / `zai-org/GLM-5.3-Flash`) та пояснити `BAAI/bge-m3` (embedding-модель).
  2. Виміряти реальну швидкість (`tokens/s`) на одному й тому ж простому запиті для всіх унікальних моделей Hetzner та додати бали/рейтинги з відкритих джерел.
  3. У `cnai models --format json` показувати ціну за кеш (`pricing.input_cache_read`), швидкість (`pricing.speed`) та бали якості/бенчмарків (`scores`).
  4. Виправити `supports_tools`: для чат-моделей Hetzner (`GLM-5.3`, `GLM-5.3-Flash`, `Qwen4-35B-A3B`, `Bienenelfe-1`, `Kolibri-1`) має бути `true`, а для embedding-моделі `BAAI/bge-m3` — `false`.
- **Рішення:**
  1. У `hetzner.info.js` додано `deduplicateModels` з нормалізацією регістру та аліас-префіксу `zai-org/` ↔ `z-ai/`, а також прокидання `scores` та `supports_tools` із `HETZNER_PRICING`.
  2. У `hetzner.pricing.js` зафіксовано емпірично виміряні `speed` (tok/s), `scores` (MMLU, MMLU-Pro, LiveCodeBench, SWE-Atlas, DeepSWE, Arena Elo, MTEB) та `supports_tools`.
  3. У `ModelInfo.js` додано `static scores`, у `AiProviderFactory.js` виправлено `baseURL` Hetzner на `https://inference.hetzner.com/v1`.
  4. У `ModelsModel.js` (`toModelRow`) додано `pricing.input_cache_read`, `pricing.speed` та `scores` у JSON-вивід.

## Ітерація 4 (2026-12-21)
- **Зауваження користувача:**
  1. У табличному виводі `cnai models "provider=hetzner"` таблиця залишилась такою ж самою — колонок для кешу, швидкості, підтримки інструментів та балів не додалося.
- **Рішення:**
  1. У `ModelsModel.js` розширено `TABLE_COLUMNS`, `TABLE_ALIGNS` та `toTableData()` колонками `CACHE ($/1M)`, `SPEED (t/s)`, `TOOLS`, `SCORE`.

## Ітерація 5 (2026-12-21)
- **Зауваження користувача:**
  1. Немає можливості порівнювати моделі по балу, бо в колонці `SCORE` виводяться різні бенчмарки (`Elo 1621`, `DeepSWE 63.4`, `MMLU-Pro 85.8`, `MTEB 63`). Потрібен спільний нормалізований бал.
  2. Скоротити заголовки таблиці до `PROVIDER MODEL CONTEXT IN $1/M OUT $1/M CACHE $1/M SPEED T/s SCORE`.
- **Рішення:**
  1. У `ModelsModel.js` оновлено `TABLE_COLUMNS` на `['PROVIDER', 'MODEL', 'CONTEXT', 'IN $1/M', 'OUT $1/M', 'CACHE $1/M', 'SPEED T/s', 'SCORE']` та `TABLE_ALIGNS` на `['left', 'left', 'right', 'right', 'right', 'right', 'right', 'right']` (колонку `TOOLS` прибрано з компактного табличного виводу; `supports_tools` лишається у JSON).
  2. Додано `normalizeScore(scores)` у `ModelsModel.js`: приводить наявні бенчмарки до єдиної шкали `0–100` (пріоритет: явний `scores.unified`/`scores.score` → нормалізований `arenaElo` → середнє наявних 0–100 LLM-бенчмарків; для `modality === 'embedding'` та моделей без метрик — `'-'`). Сирі бенчмарки зберігаються у JSON `scores`.

## Ітерація 6 (2026-12-21)
- **Зауваження користувача:**
  1. `cnai models "provider=cerebras" --noHeader` і `--no-header` усе одно виводять `Available AI Models` та рядок заголовків `PROVIDER MODEL ...`.
  2. `noHeader` має мати `alias: 'no-header'` і працювати для обох прапорців.
- **Рішення:**
  1. У `ModelsModel.js` додано `alias: 'no-header'` у `static noHeader`.
  2. При `this.noHeader === true` у форматі `table` передається `UI: ''` та `columns: []`, щоб `Table`/`Logger.table` не виводили ні заголовок секції, ні рядок заголовків колонок (зберігаючи `aligns` і порядок значень).

## Ітерація 7 (2026-12-21)
- **Зауваження користувача:**
  1. При об'єднанні виводів `cnai models "provider=hetzner" > models.txt` і `cnai models "provider=cerebras" --no-header >> models.txt` ширини колонок роз'їжджаються.
  2. Потрібні обидва рішення параметризовано:
     - **Варіант 1 (`--width`):** параметр ширини колонок таблиці. Якщо вказано `--width` без значення (`true`) — застосовуються стандартні ширини `[9, 32, 10, 8, 9, 11, 10, 6]`. Якщо вказано частковий або повний список, наприклад `--width 10,30,30,5` — значення перезаписуються, а решта колонок заповнюється останнім вказаним значенням (`[10, 30, 30, 5, 5, 5, 5, 5]`).
     - **Варіант 2 (OR-фільтрація через кому):** підтримка запуску для кількох значень через кому в операторному фільтрі, наприклад `cnai models "provider=hetzner,cerebras"`.
- **Рішення:**
  1. У `@nan0web/ui-cli` (`TableModel.js`, `table.js`) додано підтримку `widths` із передачею в `Logger.table(..., { aligns, widths })`.
  2. У `ModelsModel.js` додано `static width`, `resolveWidths()` та підтримку OR-списків через кому в `provider=` / `provider~` / `id=` / `id~`.

## Ітерація 8 (2026-12-21)
- **Зауваження користувача:**
  1. `cnai models "model=qwen/qwen*"` повертає порожній результат — `model` не підтримується як поле фільтра.
  2. Кома `,` має залишатися булевим `AND` (множина умов), а для `OR` слід використовувати `|` (наприклад, `provider=hetzner|cerebras`).
- **Рішення:**
  1. У `ModelsModel.js` додано `model` як аліас до `id` у `OP_TOKEN_RE`.
  2. Замінено роздільник `OR`-списків з `,` на `|` у `matchesToken()` (як для операторів `provider`/`id`/`model`, так і для простих glob-ів), а `,` залишено виключно для `AND`-токенів.
