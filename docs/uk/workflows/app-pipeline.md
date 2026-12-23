---
description: 🏭 Проєкція Software/OLMUI у циклі CoCoDev v2 (01-intent → 07-sync) для побудови додатків «One Logic — Many UI».
---

# 🏭 `app-pipeline` (OLMUI Software Projection for CoCoDev v2)

> **Призначення:** Описує еталонну структуру NaN•Web додатка («One Logic — Many UI») і мапить її розробку на єдиний 7-кроковий цикл **[CoCoDev v2](./cocodev.md)** (`01-intent/` → `07-sync/`). Окремі застарілі 5- та 9-крокові конвеєри і файл `seed.md` замінені цим стандартом.

---

## 🏗️ Еталонна структура NaN•Web додатка

```text
Папка Додатка/
 ├── .datasets/           # Локальна база векторного пошуку (у .gitignore)
 ├── bin/                 # Бінарні точки входу
 ├── data/                # Джерело правди (.md/.nan0/.yaml/.csv/.json): контент, i18n, навігація
 │   ├── _/               # Спільні дані (langs.nan0, nav.nan0)
 │   ├── en/
 │   ├── uk/
 │   └── index.nan0
 ├── dist/                # Білд додатка (у .gitignore)
 ├── docs/
 │   ├── en/
 │   └── uk/
 ├── play/                # Пісочниця для локальних експериментів
 ├── releases/            # Паспорти релізів (releases/X/Y/vX.Y.Z/{task.md, user.md, task.spec.js})
 ├── snapshots/           # (опційно / legacy) Снапшоти; переважно покривається швидкими in-memory тестами
 ├── src/
 │   ├── domain/          # Бізнес-логіка, Model-as-Schema / ModelAsApp (без UI/CSS/node:fs)
 │   ├── ui/              # Чисті рендерери за матрицею ui-matrix
 │   │   ├── theme.js
 │   │   ├── cli/
 │   │   ├── chat/
 │   │   ├── web/
 │   │   └── mobile/
 │   ├── utils/
 │   └── README.md.js     # ProvenDocs
 ├── nan0web.nan0         # Конфігурація додатка (включає мапу `cocodev`)
 ├── package.json         # Чисті ідіоматичні скрипти (без цифр)
 ├── project.md           # Архітектурний паспорт
 └── user-stories.md      # Канонічні сценарії поведінки
```

---

## 🧭 Мапінг на 7 кроків CoCoDev v2

| Вузол CoCoDev | Що відбувається для додатка OLMUI | Артефакти / Скрипти |
| :--- | :--- | :--- |
| **`01-intent/`** | Формулювання мети додатка, $\le 7$ критеріїв прийомки (DoD) і сценаріїв; **перевірка відповідності мети додатка меті в `AGENTS.md`** (захист від роботи не в тій директорії/гілці). | `releases/X/Y/vX.Y.Z/task.md`, `user.md`, `user-stories.md` |
| **`02-knowledge/`** | CNAI-First та MCP-пошук **локальних моделей/компонентів `nan.web`** (а не стандартних бібліотек із памʼяті LLM), фіксація `targetFiles`. | `cnai search`, `mcp_nan0web-knowledge`, білий список `targetFiles` |
| **`03-model/`** | Проєктування чистого `src/domain/` (`Model-as-Schema` / `ModelAsApp`, `this.$db`) та вибір активних інтерфейсів у **`03-model/ui-matrix/`** (`adapter`, `cli`, `chat`, `web`, `mobile`). | `src/domain/*.js`, `project.md`, секція `cocodev.03-model.uiMatrix` |
| **`04-contract/`** | TDD Red: сценарні та контрактні тести (`*.story.js`, `task.spec.js`) на In-Memory `@nan0web/db` до коду. | `pnpm run release:spec`, `pnpm run test:stories` |
| **`05-build/`** | TDD Green: мінімальний код домену та реалізація обраних UI-проєкцій у **`05-build/ui/`** (`src/ui/{adapter,cli,chat,web,mobile}/`) виключно через дизайн-токени. | `src/domain/`, `src/ui/`, `pnpm run build` |
| **`06-inspect/`** | Детерміновані гейти: `test`, `test:all`, `inspect`, перевірка `git diff --name-only` у межах `targetFiles`. | `pnpm run test:all`, `pnpm run inspect` |
| **`07-sync/`** | Релізний цикл `@nan0web/release`, **publish**, оновлення `cnai index`, запис метрик і висновків у `user.md` та `releases/backlog.md`. | `pnpm run release:validate`, `pnpm run release:seal`, `pnpm run release:close`, `npm publish` |

---

## 🧩 Матриця UI-проєкцій (`03-model/ui-matrix/` → `05-build/ui/`)

Інтерфейсні адаптери більше не є окремими пронумерованими фазами пайплайна — це **паралельні або вибіркові проєкції** однієї доменної моделі. Нижче наведені **5 базових проєкцій ядра**; повний перелік наявних пакетів у монорепо (`ls packages/ui-*`: `ui-cgi`, `ui-chat`, `ui-cli`, `ui-lit`, `ui-next`, `ui-payload`, `ui-react`, `ui-react-bootstrap`, `ui-robo`, `ui-swift`, `ui-telegram`, `ui-voice`, `ui-web`) варто винести в окремий каталог/workflow `ui-matrix.md`.

- **`adapter`** — базові сліпі «Dumb Components» та прив'язка дизайн-токенів (`src/ui/`).
- **`cli`** — термінальний адаптер (`src/ui/cli/`).
- **`chat`** — діалоговий / AI-агентський адаптер (`src/ui/chat/`).
- **`web`** — веб-рендерер (`src/ui/web/`, Lit / HTML, без примусу до важких фреймворків).
- **`mobile`** — мобільний адаптер (`src/ui/mobile/`).

---

## 🛑 Правило ініціалізації (Fail-Fast & Zero-Undefined)

Перед зверненням до зовнішнього API, сервісу чи БД код перевіряє наявність необхідних ключів/конфігурацій і падає швидко з чітким повідомленням до запиту.

---

## 🛡️ Архітектурний щит

За будь-якого сумніву щодо розміщення логіки чи UI запускається детермінована перевірка:

```bash
pnpm run inspect
```
