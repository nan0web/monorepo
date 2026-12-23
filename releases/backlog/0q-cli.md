---
status: backlog
priority: low
scope:
  - "@nan0web/q"
  - "@nan0web/types"
  - "@nan0web/csv0"
  - "@nan0web/db"
  - "@nan0web/db-fs"
variants:
  - A (minimal CLI bridge)
  - B (full ModelAsApp with aggregations & schema validation)
distribution:
  - npm
  - brew
  - apt
---

# План: `0q` (`@nan0web/q`) — CLI-запити, фільтрація та конвертація документів

> **Статус:** Backlog (заплановано, не пріоритетно зараз).  
> **Залежність (готово):** [`@nan0web/types` v3.5.0](../../packages/types/releases/3/5/v3.5.0/task.md) (`createFilter`, `globToRegExp`, `options.stringify`, автоаліаси `p`, `$`, `ctx`).

## 🎯 Мета та позиціонування (чому не дублікат)

У світі вже є `yq` (JSON/YAML/TOML), `dasel` (універсальний селектор), `mlr` (CSV/JSONL) та `duckdb` (SQL для великих даних).  
**`0q` не дублює їхню важку аналітику**, а закриває 4 унікальні потреби екосистеми NaN•Web:

1. **Нативні `.nan0` та `csv0`** (CSV з FrontMatter).
2. **Один синтаксис** у коді (`createFilter`) і в терміналі (`0q`): `p=openai, $<=5, ctx>=128k`, glob `*`/`?`, regex `/.../`.
3. **`Model-as-Schema` валідація та автоаліаси** (`--model`).
4. **Самодокументований bash-скрипт (`test/examples.sh`)** — одночасно і читабельна документація, і набір E2E-тестів.

---

## 📦 Дистрибуція (`npm`, `brew`, `apt`)

| Канал | Як постачати | Коли |
| :--- | :--- | :--- |
| **`npm`** | `npm i -g @nan0web/q` / `npx @nan0web/q` (`"bin": { "0q": "./bin/0q.js" }`) | Одразу в MVP (Варіант А) |
| **`brew`** | Homebrew Tap (`brew install nan0web/tap/0q`) на базі Node SEA / tarball | Після стабілізації Варіанту А |
| **`apt`** | `.deb` пакет із GitHub Releases (опціонально для Linux без Node через Node SEA) | Після стабілізації Варіанту Б |

---

## 🧱 Варіант А — Мінімалістичний CLI-місток (`0q` MVP)

Ультратонка обгортка (~100–150 рядків логіки) без власної аналітики — лише пайп:

`read (json / jsonl / yaml / toml / nan0 / csv0)` → `createFilter()` → `--sort` / `--pick` / `--limit` → `write`

### Можливості
- Читання з файлу, glob-шляху або `stdin` (автовизначення формату або `--in`).
- Фільтрація через `createFilter` (`-f` / `--filter`, `--separator`, `--case-sensitive`, `--no-regex`).
- Сортування (`-s` / `--sort 'ctx:desc,$:asc'`).
- Проєкція / перейменування полів (`--pick 'id,provider,pricing.prompt:price'`).
- Пагінація (`--limit`, `--offset`).
- Запис у `stdout` або файл (`--out json|jsonl|yaml|toml|nan0|csv|table`).
- Живий `test/examples.sh` як документація та перевірка.

```bash
# Базова фільтрація + сортування + ліміт
cat models.json | 0q -f 'p=openai, $<=5, ctx>=128k' -s 'ctx:desc,$:asc' --limit 5

# Конвертація форматів на льоту (CSV → YAML / .nan0 / JSONL)
0q users.csv --out yaml -f 'role=admin, active=true'

# Проєкція полів
cat models.jsonl | 0q -f '*flash*' --pick 'id,provider,pricing.prompt:price'
```

---

## 🚀 Варіант Б — Повноцінний `apps/q.app` (`ModelAsApp`)

Розширення Варіанту А до повноцінного додатку на архітектурі `ModelAsApp` / OLMUI:

### Додаткові можливості
- **Групування та агрегація:** `--group 'currency' --sum 'amount' --count` (також `--min`, `--max`, `--avg`).
- **Валідація за `Model-as-Schema`:** `--model ./UserModel.js --strict` (відсіювання/підсвітка невалідних рядків і автоаліаси з метаданих моделі).
- **Пакетний пошук по директорії документів** через `@nan0web/db-fs`.
- **Форматоване виведення таблиць** у термінал (та/або перевикористання `Table` / `TableView` із [markdown-as-db.md](./markdown-as-db.md)).
- **Повноцінний набір `test/examples.sh`** для всіх команд і форматів.

```bash
# Групування та агрегація
0q orders.csv --group 'currency' --sum 'amount' --count

# Валідація документів через Model-as-Schema
0q import.csv --model ./UserModel.js --strict

# Пакетний пошук по директорії документів
0q ./data/**/*.yaml -f 'status=draft, author=yaro' --out jsonl
```

---

## ✅ Definition of Done (коли повернемось до реалізації)
- [ ] **Варіант А:** створено `@nan0web/q` з бінарником `0q`, підтримкою `json`/`jsonl`/`yaml`/`nan0`/`csv0`, `-f`/`-s`/`--pick`/`--limit`/`--out` та `test/examples.sh`.
- [ ] **Варіант Б:** додано `--group`, `--sum`, `--count`, `--model --strict`, пошук через `@nan0web/db-fs` і табличне виведення.
- [ ] **Дистрибуція:** перевірено запуск через `npx @nan0web/q` (`npm`), описано формулу `brew` та (за потреби) `.deb` для `apt`.
- [ ] Усі тести (`test:all` + `test/examples.sh`) зелені, код і коментарі — англійською.
