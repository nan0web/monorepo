---
description: 🤖 LLiMo — ранер та емулятор розробки OLMUI всередині циклу CoCoDev v2 (01-intent → 07-sync)
---

# 🎼 LLiMo Runner (`/llimo`)

> **Призначення:** Описує режим виконання розробки (як через `apps/llimo.v3` — цільовий стандартний `llimo.app` без відновлення старої версії, так і через IDE-агента) у межах єдиного 7-крокового циклу **[CoCoDev v2](./cocodev.md)** (`01-intent/` → `07-sync/`). LLiMo реалізує практичне проходження кроків **Knowledge → Model → Build → Inspect** із циклами самовідновлення та шлюзами якості.

---

## 🔗 Прив'язка фаз LLiMo до CoCoDev v2

| Фаза LLiMo | Вузол CoCoDev v2 | Дія |
| :--- | :--- | :--- |
| **RAG / Knowledge Fetch** | **`02-knowledge/`** | Пошук у CNAI / MCP (`search_knowledge_base`, `inspect_api_contract`), читання `.d.ts` та `README.md`, фіксація `targetFiles`. |
| **Domain Core** | **`03-model/`** | Оновлення `project.md`, генерація `Model-as-Schema` / `ModelAsApp` без хардкодженого UI; вибір цільових інтерфейсів у `03-model/ui-matrix/`. |
| **UI Generation** | **`05-build/`** | Підключення потрібних рендерерів із `05-build/ui/` (`adapter`, `cli`, `chat`, `web`, `mobile`) для `nan0web.app` ранера. |
| **Quality Gates Loop** | **`06-inspect/`** | Послідовні гейти якості, самовідновлення (`Self-Healing Loop`), перевірка `git diff` відносно `targetFiles`. |

> Для формування наміру (**`01-intent/`**), TDD-контрактів (**`04-contract/`**) і закриття релізу (**`07-sync/`**) використовуються відповідні вузли [cocodev.md](./cocodev.md) та [cocodev-orchestrator.md](./cocodev-orchestrator.md).

---

## 🛡️ Шлюзи якості (`06-inspect/` — Quality Gates Loop)

1. **Передпольотний базовий шлюз (Pre-flight Baseline Gate):** Перевірка `git status -s`, версій пакетів (`bin/package-versions.sh`) та базової зеленості тестів до внесення змін.
2. **Швидкі пофайлові шлюзи (Fast Per-File Gates — кандидати на скрипти `package.json`):**
   - `node --check <file>` — синтаксис JS/MJS;
   - `prettier --check <file>` — форматування (якщо налаштовано);
   - `node --test <test_file>` — пов'язаний unit-тест;
   - `tsc --noEmit` — перевірка типів/JSDoc.
3. **Контекстний інтеграційний шлюз (Context Integration Gate):** Запуск тестів усіх файлів із контексту задачі після успіху пофайлових шлюзів.
4. **Повний шлюз тестів проєкту (Full Project Test Gate):** `pnpm test:all`.
5. **Шлюз архітектурної інспекції (Architectural Inspection Gate):** `pnpm run inspect` (або `inspect:all`).
6. **Цикл самовідновлення (Self-Healing Loop):** При помилці — локальне виправлення до `maxRetries`; після вичерпання спроб — запит рішення Архітектора.

---

## 🎙️ Протокол голосового зв'язку (Voice Feedback Protocol)

За увімкненого голосового режиму на переходах між етапами (`02-knowledge` → `03-model` → `05-build` → `06-inspect`) можна надсилати короткі голосові сигнали згідно з [voice-feedback-protocol.md](./voice-feedback-protocol.md). Відповідь у чаті залишається лаконічною — деталі живуть у файлах.

---

## 📚 Пов'язані протоколи

- **Єдиний 7-кроковий цикл:** [cocodev.md](./cocodev.md)
- **Оркестратор субагентів:** [cocodev-orchestrator.md](./cocodev-orchestrator.md)
- **OLMUI структура та UI-матриця:** [app-pipeline.md](./app-pipeline.md)
- **Доменні моделі:** [model-schema.md](./model-schema.md), [model-as-app.md](./model-as-app.md)
- **Сценарні тести (TDD First):** [olmui-scenario-test.md](./olmui-scenario-test.md)
- **Самоаудит:** [self-audit-protocol.md](./self-audit-protocol.md)
