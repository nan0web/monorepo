# Внесок у проєкт (Contributing)

> 🇺🇸 [English version](../../CONTRIBUTING.md)

## 🗺️ Карта новачка

Ласкаво просимо до монорепозиторію **NaN•Web**! Щоб швидко увійти в контекст платформи, дотримуйся такого порядку читання та перевірки перед першим PR:

### 1. Правила та інваріанти платформи — [`AGENTS.md`](../../AGENTS.md)

Почни з головного документа репозиторію. Тут зафіксовані ключові принципи:

- **Model-as-Schema & ModelAsApp** — бізнес-логіка та CLI-команди описуються декларативно як класи `Model` або `ModelAsApp`.
- **Поліморфна VFS БД (`this.$db`)** — жодних `node:fs` чи `node:path` у доменних моделях; усі операції з даними йдуть через `@nan0web/db`.
- **OLMUI (One Logic — Multiple UI)** — доменна модель не залежить від конкретного шару відображення (CLI, Web, Chat, Mobile).
- **Детерміновані скрипти** — усі команди запускаються через `pnpm run <script>`.
- За потреби роботи в піддиректоріях читай також локальні [`packages/AGENTS.md`](../../packages/AGENTS.md) та [`apps/AGENTS.md`](../../apps/AGENTS.md).

### 2. Архітектура додатків (OLMUI) — [`docs/uk/workflows/model-as-app.md`](./workflows/model-as-app.md)

Дізнайся, як влаштований типовий додаток NaN•Web:

- мінімальна точка входу (`bootstrapApp`);
- головний контролер (`ModelAsApp`) і реєстрація підкоманд;
- моделі підкоманд (`Model`) та взаємодія з інтерфейсом через інтенції `@nan0web/ui` (`show`, `ask`, `progress`, `log`, `result`).

### 3. Канонічне тестування (TDD та User Stories) — [`docs/uk/workflows/olmui-scenario-test.md`](./workflows/olmui-scenario-test.md)

Кожен генератор `Model.run()` тестується на **In-Memory `@nan0web/db`**:

- **Unit** — перевірка окремих `yield`-інтенцій;
- **Integration** — `runGenerator(model.run(), handlers)`;
- **User Stories (`*.story.js`)** — повний сценарій з мутацією віртуального стану та UI-снапшотами для адаптерів.

### 4. Живі еталони коду та сніпети — [`docs/uk/recipes/README.md`](./recipes/README.md)

Перед написанням нового коду звіряйся з виконуваними рецептами та шаблонами:

- [`package-types-build.md`](./recipes/package-types-build.md) — стандарт типізації (`types/`), експортів та збірки;
- [`db-zero-fs.md`](./recipes/db-zero-fs.md) — Zero-FS доступ до даних через `$db`;
- [`model-as-app.js`](./recipes/model-as-app.js) — живий приклад OLMUI-додатка;
- генерація канонічних шаблонів: `pnpm run snippet <kind>` (`model`, `app`, `story`, `spec` тощо).

### 5. Цикл перевірки та інспекції

Після внесення змін проходь перевірку конвеєром:

- **Швидкий цикл під час розробки:** `pnpm run gate`
- **Фінальний гейт перед здачею PR:**
  ```bash
  pnpm run release:spec
  pnpm run test:all
  pnpm run inspect
  ```
