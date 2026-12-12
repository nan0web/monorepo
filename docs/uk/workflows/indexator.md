---
description: Швидка генерація структурованих індексів (packages/README.md та apps/README.md) без LLM на базі project.md та package.json
---

# 🗂 Ворклоу: Indexator (Екосистемний Індекс)

Цей workflow описує автоматизований і детермінований процес підтримки в актуальному стані центральних каталогів екосистеми: `packages/README.md` та `apps/README.md`.

## 1. Концепція Indexator (Zero-LLM)

Індексування пакетів **не використовує** мовні моделі (ніяких субагентів чи "вигадок" описів).
Замість цього, Indexator спирається на жорстко структуровані файли `project.md` у кожному пакеті/додатку і витягує дані за мілісекунди.

## 2. Вимога до `project.md` (Джерело правди)

Щоб Indexator міг працювати миттєво, кожен `project.md` в екосистемі **ОБОВ'ЯЗКОВО** повинен мати `YAML frontmatter` на самому початку файлу.

**Приклад `packages/my-module/project.md`:**

```markdown
---
description: Маршрутизатор UI для обробки подій з терміналу (CLI).
category: ui
status: active
tags: [ui, cli, router]
---

# 🏗️ Філософія my-module

...
```

## 3. Алгоритм Роботи (Execution Logic)

При виклику цього воркфлоу (`pnpm run test:index`), скрипт `bin/indexator.js` виконує наступне:

1. Сканує директорії `packages/` та `apps/` (рівень 1, без `3rdparty`).
2. Зчитує визначення розділів (`sections`) із YAML frontmatter у `packages/AGENTS.md` та `apps/AGENTS.md`.
3. Зчитує YAML frontmatter з `project.md` (або `README.md`) кожного модуля та метадані з `package.json` (`version`, `bin`, `description`).
4. Групує модулі за `category` і формує `packages/README.md`, `apps/README.md` та `nan0web_store.csv`.

## 4. Інтеграція та Виклик

Коли агент розробляє новий пакет або повністю змінює існуючий, він МАЄ:

1. Забезпечити наявність правильного frontmatter у `project.md`.
2. Запустити скрипт індексації (через `run_command` Node.js скрипту індексації, або через NPM-команду якщо така наявна).

Це гарантує, що наступні агенти, запускаючи `@[/seed-analysis]`, отримуватимуть 100% точний і компактний список усіх існуючих модулів у всій екосистемі, уникаючи дублювання та галюцинацій.
