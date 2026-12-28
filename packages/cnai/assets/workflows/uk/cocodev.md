---
description: CoCoDev v2 — Універсальне дерево 7 кроків (01-intent → 07-sync)
---

# CoCoDev v2 — Continuous Collaborative Development ($K \le 7$)

> **Парадигма:** Будь-яка задача описується функціоналом перетворення $T: (\mathcal{I}, \mathcal{P}, \mathcal{E}) \xrightarrow{\mathcal{R}} \mathcal{O}$ (Намір $\mathcal{I}$, Патерни/Протоколи $\mathcal{P}$, Середовище $\mathcal{E}$ через Ресурси $\mathcal{R}$ → Артефакт результату $\mathcal{O}$) і розгортається у фрактальне дерево рівно з **7 кроків** (`01-intent/` … `07-sync/`).

---

## Рівень 1: Універсальне дерево 7 кроків

Нумерація вузлів `01-intent/` … `07-sync/` забезпечує стабільне сортування у файловій системі та однозначну адресацію між воркфлоу, скілами (`~/.gemini/config/skills/cocodev/`) і ранерами (`llimo.v3`).

1. **`01-intent/` ($\mathcal{I}$ — Намір):** Людина або агент формулює ціль і $\le 7$ критеріїв прийомки (`task.md`, `user.md`, `plan.md`, специфікація).
2. **`02-knowledge/` ($\mathcal{K}$ — Знання через CNAI/MCP + `targetFiles`):** Перед будь-яким `grep` чи `read_file` агент запитує активні MCP-сервери (`search_knowledge_base`, `get_resource`, `inspect_api_contract`) або `cnai search` / `cnai refs`. На виході фіксується білий список `targetFiles` (`[NEW]` / `[MODIFY]`) до зміни коду.
   - *Fallback:* `nan0inspect api <path>` → `README.md` → `types/**/*.d.ts`.
3. **`03-model/` ($\mathcal{M}$ — Архітектура / Схема):** Кожен об'єкт на публічних межах має жорсткий контракт — `Model-as-Schema`, `ModelAsApp` або `@typedef` ([strict-contracts.md](./strict-contracts.md)). Залежності подаються через `this.$db` / `this.$UI`. Для мультиінтерфейсних проєктів використовується гілка **`03-model/ui-matrix/`** (`adapter`, `cli`, `chat`, `web`, `mobile`).
4. **`04-contract/` ($\mathcal{C}$ — Контракт / TDD):** Створення сценарного або контрактного тесту (`*.story.js`, `task.spec.js`) на In-Memory `@nan0web/db` **до** написання реалізації (**TDD Red**).
5. **`05-build/` ($\mathcal{B}$ — Реалізація):** Мінімальний чистий код або контент для проходження контракту (**TDD Green**). UI-адаптери реалізуються у підгілці `05-build/ui/` (`adapter`, `cli`, `chat`, `web`, `mobile`).
6. **`06-inspect/` ($\mathcal{V}$ — Аудит):** Детермінована перевірка: `gate` (`node bin/release-guard.js && nan0inspect gate`), `release:guard` (підтримує `--staged` та багатопозиційний фільтр пакетів/додатків: `node bin/release-guard.js apps/llimo.v3 packages/i18n`), `test`, `test:stories`, `test:all`, `release:spec`, `inspect`, `build`, а також скоуп-ізоляція `git diff --name-only` відносно `targetFiles`.
7. **`07-sync/` ($\mathcal{S}$ — Синхронізація):** Pre-commit хук `.husky/pre-commit` автоматично запускає `node bin/release-guard.js --staged`, блокуючи коміт без актуальних `releases/X/Y/vX.Y.Z/{task.md,user.md,task.spec.js}` і секції `## Target Files`. Далі — релізний цикл (`@nan0web/release`: `release:validate` / `release:seal` / `release:close` для `releases/X/Y/vX.Y.Z/`), оновлення індексу знань (`cnai index --tier all`), фіксація рішень Архітектора в `user.md` / `task.md` та виявлених прогалин у `releases/backlog.md`.

---

## Рівень 2: Мапа `cocodev` у `nan0web.nan0` та контракт `help`

Скрипти `package.json` зберігають **чисті ідіоматичні імена без цифр** (`test`, `test:stories`, `test:all`, `release:spec`, `inspect`, `build`, `release:validate`, `release:seal`, `release:close`).

Зв'язок між 7 вузлами CoCoDev та реальними npm-скриптами проєкту задається декларативною мапою `cocodev` у `nan0web.nan0` (двошарова конфігурація: глобальна `~/.nan0web/nan0web.nan0` + локальна `nan0web.nan0`):

```yaml
cocodev:
  01-intent:
    docs: ["releases/X/Y/vX.Y.Z/task.md", "releases/X/Y/vX.Y.Z/user.md"]
    maxCriteria: 7
  02-knowledge:
    mcp: ["nan0web-knowledge", "nan0web-inspect"]
    requireTargetFiles: true
  03-model:
    domainDir: "src/domain"
    models: ["Model-as-Schema", "ModelAsApp"]
    uiMatrix: ["adapter", "cli", "chat", "web", "mobile"] # повний список: packages/ui-*
  04-contract:
    scripts: ["release:spec", "test:stories"]
  05-build:
    scripts: ["build"]
    uiDir: "src/ui"
  06-inspect:
    scripts: ["release:guard", "gate", "test", "test:all", "inspect"]
  07-sync:
    scripts: ["release:validate", "release:seal", "release:close"]
    hooks: [".husky/pre-commit (node bin/release-guard.js --staged)"]
```

### Контракт команди `help`

Команда `help` (на рівні CLI/раннера `nan0web` або `llimo`) читає мапу `cocodev` із `nan0web.nan0` і виводить:
- поточний вузол циклу (`01-intent` … `07-sync`);
- прив'язані до кожного вузла реальні команди з `package.json` (`pnpm run <script>`);
- відсутні або необов'язкові скрипти (без вигадування неіснуючих команд);
- підказку щодо активних проєкцій `uiMatrix` для поточного пакета/додатка.

---

## Ліниве підключення спеціалізованих воркфлоу

Щоб не перевантажувати контекст на старті сесії, агент завантажує дочірні воркфлоу та піддиректорії скіла `~/.gemini/config/skills/cocodev/` **лише на відповідному кроці**:

| Вузол CoCoDev | Спеціалізовані воркфлоу | Скіл-піддиректорія |
| :--- | :--- | :--- |
| **`01-intent/`** | [seed-analysis.md](./seed-analysis.md), [release-pipeline.md](./release-pipeline.md) | `cocodev/01-intent/README.md` |
| **`02-knowledge/`** | [cnai-context.md](./cnai-context.md), [mcp-knowledge-base.md](./mcp-knowledge-base.md) | `cocodev/02-knowledge/README.md` |
| **`03-model/`** | [strict-contracts.md](./strict-contracts.md), [model-as-app.md](./model-as-app.md), [model-schema.md](./model-schema.md), [data-architecture.md](./data-architecture.md), [app-pipeline.md](./app-pipeline.md) | `cocodev/03-model/README.md`, `cocodev/03-model/ui-matrix/README.md` |
| **`04-contract/`** | [strict-contracts.md](./strict-contracts.md), [olmui-scenario-test.md](./olmui-scenario-test.md), [llm-measure-protocol.md](./llm-measure-protocol.md) | `cocodev/04-contract/README.md` |
| **`05-build/`** | [code-style.md](./code-style.md), [llimo.md](./llimo.md), [app-pipeline.md](./app-pipeline.md) | `cocodev/05-build/README.md` |
| **`06-inspect/`** | [self-audit-protocol.md](./self-audit-protocol.md), [check.md](./check.md) | `cocodev/06-inspect/README.md` |
| **`07-sync/`** | [release.md](./release.md), [task-pool.md](./task-pool.md) | `cocodev/07-sync/README.md` |

> **Оркестрація:** Для багатокрокових задач та релізів використовується [cocodev-orchestrator.md](./cocodev-orchestrator.md) (команда **«Запускай оркестратор»** або **«Запускай дирижера»**) та глобальний скіл `~/.gemini/config/skills/cocodev-orchestrator/SKILL.md`.

---

## Рівень 3: Проєкції за реальними доменами 7i

7-кроковий цикл CoCoDev працює однаково з агентами, у команді людей або індивідуально як чек-лист.
Точкою входу для маршрутизації наміру між доменами може слугувати щоденник (`arch/diary/YYYY/MM/DD/`): після розбору `story.md` / `rada.md` агент пропонує цільові домени й формує `01-intent/` у відповідному проєкті.

| Крок | `src/` → `software` | `env/` → `horod` / `home` | `i/` → `work` / `body` | `we/` → `cases` | `arch/` → `books` / `business` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`01-intent/`** | `task.md`, $\le 7$ DoD | Мета сезону, грядки, енергосистеми | Ціль проєкту, здоров'я, режим дня | Мета позову, звернення або захисту | Ключова теза, читач, бізнес-ціль |
| **`02-knowledge/`** | CNAI, MCP, `targetFiles` | Стан ґрунту, погода, наявне залізо | Медичні/робочі факти, ресурси | Факти, докази, норми права | Джерела, архіви, ринок, розділи |
| **`03-model/`** | `Model-as-Schema`, `ui-matrix/` | Схема грядок, проводки, резерву | План навантаження, розклад, ролі | Структура позиції, причинно-наслідкові зв'язки | Каркас книги, зміст, бізнес-модель |
| **`04-contract/`** | `*.story.js`, `task.spec.js` (TDD) | Dry-run навантаження, чек-лист безпеки | Контрольні показники та межі | Контрольний список доказів і ризиків | План перевірки фактів, стилю, юніт-економіки |
| **`05-build/`** | Мінімальний код, `05-build/ui/` | Посів, монтаж, підключення | Регулярна практика, виконання роботи | Текст документа, подання, листи | Написання розділу, запуск продукту |
| **`06-inspect/`** | `test:all`, `inspect`, `git diff` | Сенсори, фактичний вихід, безпека | Самопочуття, фактичний результат | Юридичний аудит, додатки, дати | Вичитка, перевірка фактів, фінанси |
| **`07-sync/`** | Реліз, `cnai index`, `backlog.md` | Журнал сезону, план на наступний | Підсумок циклу, корекція курсу | Реєстрація подання, календар засідань | Версія рукопису, звіт, наступний крок |

**Незмінний інваріант:** **`04-contract/` формулюється до `05-build/`**, незалежно від домену та наявності агентів.

---

## Рівень 4: Adaptive Depth (`L0 / L1 / L2`) — мінімізація накладних витрат

Замість одного важкого конвеєра для всіх задач на вході обирається мінімальний безпечний режим:

| Режим | Тригер (коли обирати) | Які кроки виконуються | Артефакти |
| :--- | :--- | :--- | :--- |
| **L0 — Micro (Direct Fix)** | 1 файл, ≤ ~10–15 рядків; без зміни публічного API, схеми даних чи безпеки (опечатка, 1-рядковий баг, локальний рефактор) | `01-intent` (1 рядок у чаті) → `05-build` → `06-inspect` (таргетний тест/лінтер) | Жодних нових тек `01..07`; лише diff + 1 рядок доказу перевірки |
| **L1 — Mini (Focused Change)** | 2–3 файли в одному пакеті/домені; локальна фіча або багфікс із відомою причиною | `01-intent` + `04-contract` (швидкий TDD-тест) → `05-build` → `06-inspect` → `07-sync` (короткий запис у чаті або `todo.md` / `releases/backlog.md`) | Компактний план у чаті (або 1 файл), без повного дерева |
| **L2 — Full (CoCoDev 7-step)** | Новий модуль/архітектура, крос-доменна задача (`arch` ↔ `src` ↔ `env`), зміна контракту/API, публікація, правові/фінансові рішення | Повні 7 кроків: `01-intent/` … `07-sync/` | Повна структура артефактів і детермінований `06-inspect/` |

**4 правила-запобіжники проти бюрократії:**
1. **Вибір мінімального безпечного режиму (Risk-Gated Entry):** стартувати з найлегшого режиму (`L0`/`L1`), а підвищувати до `L2` лише при спрацюванні тригера (API, безпека, крос-доменність, >3 файлів, невідома причина).
2. **Ескалація по факту (Fail-to-Full):** якщо `L0`-фікс не спрацював з першої спроби або зачепив сусідні файли — стоп і автоматичне підвищення до `L1` / `L2`.
3. **Жодних порожніх артефактів «для галочки»:** не створювати директорії `01-intent/`…`07-sync/`, якщо крок точно фіксується одним абзацом у чаті.
4. **Пакетний `07-sync/` (Batching):** мікрозадачі не оновлюють індекси й щоденник поодинці — вони згортаються в один підсумок наприкінці сесії або дня (`E_day`).

---

## Чек-лист $S_6$ (`07-sync/` → памʼять і зворотний звʼязок)

Щоб `07-sync/` працював як замкнена петля памʼяті ($S_6 = 9$ у формулі `EEF`), перевіряються 4 пункти:

- [ ] **Outcome Delta (`07-sync/` → `01-intent/`):** зафіксовано коротку дельту *«очікували X → отримали Y → причина розбіжності»* (3–5 рядків, без сирих логів) для повторного використання на старті схожих задач.
- [ ] **Sync-гейт (двосторонні посилання + індекс):** оновлено індекс домену (`cnai index`), `README.md` / `todo.md` (або `releases/backlog.md`) та перевірено двосторонні лінки (`arch/diary` ↔ `targetDomain`).
- [ ] **Запобіжник від «мертвих» рішень (TTL / Drift Check):** перевірено, чи не зависли `todo` / чернетки з `story.md` без руху понад 7–14 днів — кожна або переведена в дію, або свідомо закрита зі статусом `Skip` і причиною.
- [ ] **Зовнішній контур (`P_priv` + 1 канал publish):** для публічних матеріалів перевірено фільтр приватності `P_priv` та відпрацьовано принаймні один канал публікації (наприклад, чернетка SSG або Telegram).
