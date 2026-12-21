---
description: CoCoDev Orchestrator — протокол делегування субагентам, CNAI-First пошук та матриця інваріантів розробки NaN•Web
---

# 🎼 CoCoDev Orchestrator (`cocodev-orchestrator.md`)

> **Активація:** Запускається за командою Архітектора **«Запускай оркестратор»** або автоматично для будь-якої багатокрокової задачі / релізу (`releases/X/Y/vX.Y.Z/`).
> **Базовий цикл:** [cocodev.md](./cocodev.md) ($K \le 7$: `Intent → Knowledge → Model → Contract → Build → Inspect → Sync`).

---

## ⚡ Головний Інваріант Оркестратора (Zero-Waste Context)

Оркестратор (основна модель — **не вища, ніж обрана користувачем**) приймає архітектурні рішення, формує `targetFiles`, пише чистий код і формує фінальну відповідь Архітектору.

**Оркестратору ЗАБОРОНЕНО:**
- запускати напряму у своєму контексті довгі команди валідації (`release:spec`, `test:all`, `inspect`, `lint:fix`, `git diff`);
- масово читати або грепати `>= 2` файлів у незнайомих пакетах напряму.

---

## 🔍 Пріоритет Пошуку (CNAI-First Cascade)

Перед внутрішнім `grep` або читанням файлів завжди використовуй компактний каскад:

1. **CNAI Search & Refs (найвищий пріоритет, найменше токенів):**
   - `cnai search "<query>" --tier L0 --json` (карти/паспорти) або `--tier L1 --json` (API-картки, повертає компактні `Projection[]`);
   - `cnai refs <symbol|path> --include "**/AGENTS.md" --json` (AST `CallGraphIndex` для JS/TS + цілісність Markdown-посилань);
   - MCP `nan0web-knowledge` (`search_knowledge_base`, `get_snippet`) та `nan0web-inspect` (`inspect_api_contract`).
2. **API Card & Snippets:** `nan0inspect api <abs-path> --depth 2 --style card` або `pnpm run snippet <kind>`.
3. **Контракти та Доки:** `README.md`, `project.md`, `types/**/*.d.ts`.
4. **Вихідний код (`src/**/*.js`):** лише в останню чергу і через `research`-субагента (якщо `>= 2` файлів).

---

## 🤖 Класи Субагентів та Розподіл Моделей

| Роль | Тип (`TypeName`) | Модель (`Model`) | Зона відповідальності | Формат повернення |
| :--- | :--- | :--- | :--- | :--- |
| **Оркестратор** | `main` (поточний чат) | Основна (не вища за обрану користувачем) | План, `targetFiles`, архітектура, TDD-дизайн, правки коду, фінальна відповідь | Чистий diff + звіт |
| **Розвідник** | `research` (read-only) | `Gemini Helium (Low/Medium)` | CNAI/MCP/кодова розвідка по `>= 2` файлах, API сусідніх пакетів | Стислий фактаж (шляхи, сигнатури, рядки) |
| **Тест-раннер** | `self` (з `run_command`) | `Gemini Hydrogen (Low)` (або детермінований скрипт `\| nan0test parse --fail`) | `lint:fix`, `release:spec`, `test:all`, `inspect`, `cnai index/search/refs`, `git status/diff` | Лише помилки + статистика pass/fail |

---

## 🔄 Матриця Етапів та Інваріантів CoCoDev

| Крок | Інваріант етапу | Хто виконує | Модель | Вхід → Вихід / Гейт |
| :--- | :--- | :--- | :--- | :--- |
| **1. Intent** | Каскад `AGENTS.md` ($L_0 \dots L_3$), 1 чат = 1 реліз, $\le 7$ DoD у `task.md` | **Оркестратор** | Основна | `task.md`, `user.md` |
| **2. Knowledge** | CNAI-First пошук, zero-guessing API, фіксація `targetFiles` | **Розвідник** (`research`) + **Тест-раннер** (`self` для `cnai search/refs`) | `Gemini Helium Low/Medium` | Фактаж + білий список `targetFiles` |
| **3. Model** | `Model-as-Schema` / `ModelAsApp`, `this.$db`, без ES Class Fields і `node:fs` | **Оркестратор** | Основна | Проєкт схеми та контрактів |
| **4. Contract** | TDD Red: тест у `task.spec.js` / `*.story.js` на In-Memory `@nan0web/db` падає до коду | **Оркестратор** (пише) → **Тест-раннер** (`self`, запускає `release:spec`) | Основна → `Gemini Hydrogen (Low)` | Підтверджений Red |
| **5. Build** | Мінімальний код $\le 40$ рядків на метод, виключно в межах `targetFiles` | **Оркестратор** | Основна | Правки коду для TDD Green |
| **6. Inspect** | **Детермінований фінальний гейт:** тести (`test:all` / `release:spec`) + аудит коду (`pnpm inspect` / `nan0inspect`) | **Тест-раннер** (`self`) | `Gemini Hydrogen (Low)` | Усі гейти = exit `0`, `git diff` в межах `targetFiles` |
| **7. Sync** | Фіксація метрик у `user.md`, оновлення `cnai index --tier all`, релізний цикл (`release.md`) | **Оркестратор** (`user.md`) + **Тест-раннер** (`self` для `cnai index` / `release validate`) | Основна + `Gemini Hydrogen (Low)` | Готовий реліз |

---

## 📋 Шаблон Протоколу Запуску для Субагентів

- **Для `Test & Validation Runner` (`self`, `Gemini Hydrogen (Low)`):**
  Запускати `pnpm --filter <pkg> run lint:fix`, `release:spec`, `test:all`, `inspect`, `git status --short`, `git diff --name-only` (з `BypassSandbox: true`, якщо sandbox блокує `pnpm`). Не модифікувати логіку — повертати **лише помилки та кількість pass/fail** (за можливості через `| nan0test parse --fail`).
- **Аудит коду та DoD — детерміновані (без LLM):**
  - Архітектурний аудит виконується через `pnpm inspect` (`nan0inspect`).
  - Кожен пункт DoD мапиться на контрактні тести (`task.spec.js` / `*.story.js`), тому його невиконання автоматично падає в `release:spec` / `test:all`.
