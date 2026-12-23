---
fractal: "nan.web"
layer: "L2"
locale: "uk"
parent: "../AGENTS.md"
intent: "Протокол платформи NaN•Web: Model-as-Schema, $db, OLMUI, pnpm, nan0inspect та лінивий індекс workflows"
---

# 🕸️ Платформа NaN•Web ($L_2$)

> [!CRITICAL]
> **ОБОВ'ЯЗКОВИЙ СТАРТ СЕСІЇ (BEFORE ANY OTHER ACTION):**
> 1. **Мова:** Усі думки та відповіді користувачу — **ВИКЛЮЧНО українською мовою** (`locale: uk`).
> 2. **Перша дія:** Першим же викликом прочитай `../AGENTS.md` **відносно директорії ЦЬОГО файлу** (і далі каскадом вгору по `../AGENTS.md` до $L_0$) та `docs/uk/workflows/architechnomag.md`. За наявності MCP `nan0web-knowledge` також виклич `compose_agents_md` для цільового `AGENTS.md` (або `AGENTS.md` у поточній директорії) для детермінованої збірки каскаду `L0 → leaf`. Якщо задача стосується `apps/` або `packages/`, також прочитай `apps/AGENTS.md` / `packages/AGENTS.md` та локальний `AGENTS.md` у цільовому пакеті/додатку (якщо існує).
> 3. **Без цього старту продовжувати роботу заборонено.**

## ⚡ Інваріанти Платформи NaN•Web ($L_2$)

1. **Model-as-Schema & ModelAsApp:** Вся бізнес-логіка, схеми даних та CLI-команди реалізуються як класи `Model` або `ModelAsApp` (`static field = { help, default }`). Поля ініціалізуються через `super(data, options)` у конструкторі.
2. **Поліморфна VFS База Даних (`this.$db`) та Інжекція (`this.$`):** Усі операції з файлами/даними виконуються виключно через `this.$db` (`@nan0web/db`) без явних розширень у `saveDocument`/`loadDocument`. Усі інжектовані сервіси, порти та UI зберігаються з префіксом `this.$` (`this.$db`, `this.$UI`, `this.$service`).
3. **OLMUI (One Logic — Multiple UI):** Доменна модель не знає про React, Lit чи CLI.
4. **Маршрутизація Дослідження (MCP First → CLI → `.d.ts` → `src/`):** Дотримуйся строгого пріоритету:
   1) **MCP (найвищий пріоритет):** `nan0web-inspect` (`inspect_api_contract`, `inspect_architecture`, `inspect_domain`, `inspect_hygiene`, `inspect_phase`) та `nan0web-knowledge` (`search_knowledge_base`, `get_resource`, `get_snippet`). У `inspect_api_contract` завжди передавай **повний абсолютний шлях** до файлу (наприклад, `/Users/i/src/nan.web/packages/...`).
   2) **CLI (якщо MCP не працює):** `nan0inspect api <abs-path> --depth 2 --style card`.
   3) **Типи:** `.d.ts` файли.
   4) **Код (останній крок):** `src/**/*.js`.
5. **Snippets & Recipe Gate (Заборона Legacy Mimicry):** Перед створенням моделі, команди, тесту чи конфігу виклич MCP `get_snippet` (або `pnpm run snippet <kind>`, якщо MCP недоступний) для отримання канонічного шаблону $\le 40$ рядків (`model`, `app`, `app-options`, `story`, `spec`, `ui-component`, `adapter`, `config`). Для складних сценаріїв читай [`docs/uk/recipes/`](./docs/uk/recipes/). Брати приклад із сусідніх файлів у `apps/*` чи `packages/*` дозволено **лише** якщо немає відповідного сніпета чи рецепту.
6. **Ready-to-Code Gate (Декомпозиція, Знайомство перед Кодом та Spec-Audit):** Перед написанням першого рядка коду агент:
   - розбиває запит на **$\le 7$ кроків** за категоріями таблиці **Лінивий Індекс Воркфлоу** (`Ядро та Контекст`, `Релізи та Задачі`, `Моделі та Дані`, `UI/CLI та OLMUI`, `Тести, TDD та Галереї`, `Інспекція (nan0inspect)`, `i18n та Документація`);
   - для кожного кроку звіряється з цією ж таблицею і фізично читає релевантні інструкції **до першого рядка коду** (для UI/CLI та локалізації — обов'язково `docs/uk/workflows/i18n-standards.md`, `i18n-builder.md` та `data-architecture.md`);
   - проходить фазу знайомства (каскад `AGENTS.md` → релевантні рецепти `docs/uk/recipes/` → цільовий код і тести) та перевіряє список `targetFiles` із беклогу/ТЗ на відповідність стандартам (при конфлікті — виправляє у плані);
   - декларує Архітектору план кроків із прив'язкою до воркфлоу, `targetFiles` та архітектурні рішення зі словами **«Я готовий писати код»**, і лише потім переходить до імплементації.
7. **AI-Friendly Код (512-Token Budget):** Функції та методи (разом із лаконічним JSDoc) не повинні перевищувати **35–40 рядків** (~1200–1400 символів), щоб гарантовано поміщатися у 512-токенне вікно ембедінг-моделей без обрізання (деталі в [`code-style.md`](./docs/uk/workflows/code-style.md)).

8. **Strict Contracts (Жорсткі Контракти):** Кожен об'єкт, що передається між публічними функціями (особливо методами моделей), описується як `Model-as-Schema`, `ModelAsApp` або `@typedef`/`.d.ts`. Анонімні `Object`/`any`/літерали в публічних сигнатурах заборонені (деталі: [`strict-contracts.md`](./docs/uk/workflows/strict-contracts.md)).

## 🧪 Протокол Тестування та Інспекції ($L_2$)

- Усі сценарні (`*.story.js`) та контрактні (`task.spec.js`) тести працюють на **In-Memory `@nan0web/db`** з віртуальними маунтами.
- Усі команди запускаються **виключно через `pnpm run <script>`**.
- Швидкий fail-fast цикл ітерації: `pnpm run gate` (`Scope → release:spec → test:changed → nan0inspect`).
- Обов'язковий фінальний гейт перед здачею:
  `pnpm run release:spec` → `pnpm run test:all` → `pnpm run inspect` (`nan0inspect domain`, винятки лише декларативно у `inspect.config.nan0` через `skip: { alias: reason }`).
- **Паралельний аудит (за наявності субагентів):** на фінальному гейті допускається паралельний запуск read-only субагента для перевірки `Model-as-Schema` та антипатернів одночасно з прогоном `pnpm run test:all` (без дублювання кроків, які вже входять у `test:all`).

## 🚫 ЗАБОРОНЕНО ($L_2$)

- Викликати `node` напряму в терміналі або через `pnpm exec node` (лише детерміновані `pnpm run <script>` або `pnpm --filter <pkg> run <script>`).
- Використовувати процедурні імпорти `node:fs`, `node:path`, `node:os`, `process` у доменних моделях.
- Оголошувати ES Class Fields (`field = defaultValue`) у підкласах `Model` (затирає дані з `super(data)`).
- Передавати явні розширення (`.nan0`, `.yaml`, `.json`) у `this.$db.saveDocument()` / `loadDocument()`.
- Хардкодити рядки в UI замість словників `@nan0web/i18n` та метаданих моделей.
- Створювати саморобні JS-словники перекладів (`src/i18n/*.js`, `locales/*.js`) в обхід `data/_/t.nan0`, `data/<locale>/_/t.nan0` та `@nan0web/i18n` (`I18nDb`, `t()`).
- Використовувати тернарники чи умови локалі у коді (`locale === 'en' ? ... : ...`, `dict[loc]`) замість резолву через `I18nDb` / `t()`.
- Конструювати сирі об'єкти інтенцій (`{ type: 'show', ... }`, `{ type: 'log', ... }`, `{ type: 'progress', ... }`) замість виклику хелперів з `@nan0web/ui` (`show()`, `log()`, `progress()`, `ask()`, `render()`, `result()`).

## 🗂 Лінивий Індекс Воркфлоу (`docs/uk/workflows/*.md`)

Читай через `read_file` **лише** релевантний до поточної задачі воркфлоу (повний каталог 93 файлів: [`docs/uk/workflows/README.md`](./docs/uk/workflows/README.md)):

| Категорія задачі | Ключові воркфлоу (`docs/uk/workflows/`) |
| :--- | :--- |
| **1. Ядро та Контекст** | `cocodev-orchestrator.md` (**«Запускай оркестратор»**), `architechnomag.md`, `cocodev.md`, `cnai-context.md`, `llm-measure-protocol.md`, `mcp-knowledge-base.md` |
| **2. Релізи та Задачі** | `release.md`, `release-pipeline.md`, `seed-analysis.md`, `task-pool.md`, `npm-release.md`, `commit.md` |
| **3. Моделі та Дані** | `model-as-app.md`, `model-schema.md`, `data-architecture.md`, `code-style.md` |
| **4. UI/CLI та OLMUI** | `app-pipeline.md` (`01`..`09`), `olm-ui-architecture-core.md`, `ui-cli-standards.md`, `model-as-app-cli.md`, `payload-cms-models.md` |
| **5. Тести, TDD та Галереї** | `olmui-scenario-test.md`, `fix.md`, `test-fast.md`, `sandbox-verify.md`, `snapshot.md` |
| **6. Інспекція (`nan0inspect`)** | `self-audit-protocol.md`, `check.md`, `package-hygiene.md`, `inspect-models.md`, `inspect-anti-pattern.md` |
| **7. i18n та Документація** | `i18n-standards.md`, `i18n-builder.md`, `provendocs.md`, `project.md` |

- Дочірні контури платформи: [`./packages/AGENTS.md`](./packages/AGENTS.md), [`./apps/AGENTS.md`](./apps/AGENTS.md).
