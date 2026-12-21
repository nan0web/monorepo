---
title: "Release v3.12.1: ModelProvider Home Cache & ModelsModel Table/Verbose"
status: published
locale: uk
priority: high
---

# Release v3.12.1: Кеш провайдерів у домашній директорії та `ModelsModel` (`Table` + `--verbose`)

## Мета
Прибрати забруднення проєктних директорій кешем `chat/cache/{provider}.jsonl`, перенести кеш у домашню директорію користувача, перевести таблицю `ModelsModel` на стандартний UI-рендер із коректним форматуванням чисел і цін, а також додати `--verbose` трасування джерел.

---

## Задачі

### 1. Кеш провайдерів у домашню директорію (`ModelProvider`)
- Замість локального `chat/cache/{provider}.jsonl` (який засмічує кожен робочий проєкт) зберігати кеш моделей провайдерів у домашній директорії (наприклад через маунт `~` → `~/.nan0web/cache/models/{provider}.jsonl` або `cache/{provider}.jsonl` у home-маунті).
- Забезпечити зворотну сумісність для тестів із переданим In-Memory `fs` / `db` (можливість явно перевизначати `cacheFile` / `mounts`).

### 2. Стандартна таблиця та форматування чисел (`ModelsModel`)
- Замінити ручний `r.provider | r.id | ...` у `formatRows` (формат `table`) на стандартний табличний вивід (`TableModel` / `render('Table', ...)` або `ask('table', { interactive: false })` із `@nan0web/ui` / `@nan0web/ui-cli`), щоб колонки були вирівняні.
- Зберегти машиночитні формати `compact`, `tsv`, `json` для пайпів (`>` / `>>`).
- Форматувати числові значення з розділенням тисячних комами (`en-US` або універсальний форматер, напр. `32,768`, `1,048,576`).
- Коректно форматувати ціни (`PROMPT ($/1M)`, `COMPLETION ($/1M)`): відображати реальну ціну (`$0.20`, `$2.00`), а для безкоштовних/відсутніх цін — зрозумілу позначку (`free` або `—` / `$0.00` залежно від контракту провайдера) замість сирого `0`.

### 3. Діагностика джерел `--verbose` (`ModelsModel`)
- Додати поле `static verbose = { help: 'Show model sources and cache trace', type: 'boolean', default: false }`.
- При `--verbose` показувати для кожного провайдера:
  - звідки завантажено список моделей (локальний кеш, API провайдера чи вбудований fallback `*.info.js`);
  - шлях до файлу кешу;
  - час останнього оновлення та статус TTL (актуальний / застарілий / відсутній);
  - коротку підказку, як примусово оновити кеш (`--no-cache`).

---

## Target Files
- `[MODIFY] packages/cnai/src/domain/core/ModelProvider.js`
- `[MODIFY] packages/cnai/src/domain/core/ModelsModel.js`
- `[NEW] packages/cnai/releases/3/12/v3.12.1/task.spec.js`

---

## Definition of Done
- [x] Кеш моделей не створюється в робочій директорії проєкту (`chat/cache/`), а зберігається в домашній директорії.
- [x] `cnai models` / `llimo3 models` рендерить вирівняну стандартну таблицю з комами у тисячних (`1,048,576`) та зрозумілим форматом цін.
- [x] `cnai models --verbose` / `llimo3 models --verbose` виводить джерело, шлях до кешу та час оновлення для провайдерів.
- [x] Контрактні тести `task.spec.js` і `pnpm --filter @nan0web/cnai run test:all` зелені.
