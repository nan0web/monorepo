---
status: backlog
priority: low
scope:
  - "@nan0web/types"
  - "@nan0web/ui"
  - "@nan0web/csv0"
  - "@nan0web/markdown"
  - "@nan0web/nan0web.app"
  - "@nan0web/share.app"
variant: B
sync: bidirectional-contract
---

# План: Markdown-as-Database + Поліморфна Модель Таблиці (`Table` / `TableView`)

> **Статус:** Backlog (заплановано, очікує пріоритету).  
> **Приклад використання (концепція):** [apps/share.app/releases/backlog/markdown-notes/README.md](../../apps/share.app/releases/backlog/markdown-notes/README.md).

## 🎯 Мета та Універсальність

Зробити `.md`-файли з `frontmatter` єдиним джерелом правди (**Data-as-Docs**), а парні коментар-директиви `<!-- table:csv0 ... --> ... <!-- /table -->` — декларативним поданням для **будь-якої документації** в монорепозиторії та додатках:

1. **Джерело даних не захардкоджене:** у директиві явно задається `content.read` (glob-маска або масив шляхів, напр. `providers/*.md`, `docs/**/*.md`, `packages/*/README.md`), що резолвиться через поліморфну VFS `this.$db` відносно поточного документа або кореня бази.
2. **Розділення Даних і Подання (`Table` vs `TableView`):**
   - Функціональна модель `Table` (`@nan0web/types`) відповідає лише за структуру даних і формули.
   - Шар подання `TableView` (`@nan0web/ui`) відповідає за стилістику (`align`, `fontWeight`, `width`, `color`).
3. **Пайплайн документації живе в `@nan0web/nan0web.app`:** універсальний механізм збірки та синхронізації для будь-якої документації. `@nan0web/share.app` лише споживає підготовлені документи для дистрибуції (`feed.xml`, Git, IPFS, Nostr).
4. **Безпечний скоуп релізів (80/20):**
   - **Ітерація 1 (MVP):** `Table` + 6 базових формул (`sum`, `min`, `max`, `avg`, `round`, `if`) + однонапрямний `build` у `nan0web.app`.
   - **Ітерація 2:** розширені формули (`count`, `countIf`, `median`, `concat`, `link`, `coalesce`) + повна зворотна синхронізація за закладеним контрактом.

---

## 🧱 Етап 0. Базова Модель `Table` (`@nan0web/types`) та Стилістика `TableView` (`@nan0web/ui`)

### 0.1. `@nan0web/types/src/domain/` — Функціональна модель `Table`
Містить виключно дані, схему колонок і результати обчислень (жодної візуальної стилістики):

```js
/**
 * @typedef {Object} TableColumn
 * @property {string} key
 * @property {string} [title]
 * @property {string} [format]  // 'number' | 'boolean' | 'string' | ...
 * @property {string} [formula] // напр. 'min(api, anti_ban, tor, md_repo, privacy, ux)'
 */

/**
 * Функціональна модель таблиці, не прив'язана до форматів (CSV0, Markdown, CLI, HTML, XLSX).
 * @typedef {Object} Table
 * @property {TableColumn[]} columns
 * @property {Array<Record<string, any>>} rows
 * @property {Record<string, any>} [totals]
 * @property {{ by: string, order: 'asc'|'desc' }} [sort]
 */
```

### 0.2. `@nan0web/ui` — Шар подання `TableView`
Розширює `Table` метаданими відображення (вирівнювання, акценти, ширина, колір):

```js
/**
 * @typedef {Object} TableColumnStyle
 * @property {'left'|'center'|'right'} [align]
 * @property {'normal'|'bold'} [fontWeight]
 * @property {string} [width]
 * @property {string} [color]
 */

/**
 * @typedef {Table & { styles?: Record<string, TableColumnStyle> }} TableView
 */
```

- Кожен рендерер бере лише те, що підтримує його формат:
  - `MDTable` (`@nan0web/markdown`): `align` (`:---`, `:---:`, `---:`) і `fontWeight: 'bold'` (`**...**`), ігнорує `color`/`width`.
  - `ui-cli`: `align`, `width`, `color`.
  - HTML / XLSX (майбутні адаптери): увесь `TableView`.
- За відсутності `styles` застосовуються розумні дефолти (напр. `format === 'number'` → `align: 'right'`).

---

## 🧱 Етап 1. `@nan0web/csv0` — Формули та Побудова `Table`

`@nan0web/csv0` не знає про Markdown і повертає чистий `Table` (та опційний `styles`-мапінг із `columns` у `frontmatter`).

### 1.1. Безпечний обчислювач формул (без `new Function`)
- **Ітерація 1 (MVP):** `sum(...)`, `min(...)`, `max(...)`, `avg(...)`, `round(x, n)`, `clamp(x, lo, hi)`, `if(cond, a, b)`, базова та мультиплікативна арифметика (`+`, `-`, `*`, `/`, `%`, степінь `**` / `pow(x, y)` — вкл. дробові степені та корені на кшталт `x ** 13`, `x ** 13.33`, `x ** 0.125`, порівняння `>`, `<`, `>=`, `<=`, `==`, `!=`).
- **Ітерація 2:** `count(...)`, `countIf(...)`, `median(...)`, `sqrt(x)`, `log(x, base)`, `floor`, `ceil`, `abs`, `and`, `or`, `not`, `coalesce(...)`, `concat(...)`, `len(x)`, `link(label, url)`.
- **Два режими адресації:**
  1. **Іменовані поля (канонічний):** `min(api, anti_ban, tor, md_repo, privacy, ux)`
  2. **XLSX-індекси (1-based):** `min(2, 3, 4, 5, 6, 7)` або діапазон `min(2:7)`.

### 1.2. Порядок колонок і `CSV0Format.toTable()`
- Підтримка `columns` як впорядкованого об'єкта або масиву.
- `CSV0Format.toTable(rows, schema)` повертає `{ table: Table, styles?: Record<string, TableColumnStyle> }`.

---

## 🧱 Етап 2. `@nan0web/markdown` — Директиви та Поліморфна `MDTable`

### 2.1. Поліморфізм `MDTable ↔ Table / TableView`
- `MDTable.from(tableOrView)` — приймає `Table` або `TableView` і будує Markdown-таблицю.
- `mdTable.toTable(columnsSchema?)` — парсить Markdown-таблицю назад у нейтральний `Table` (знімає `**...**`, приводить типи).

### 2.2. Елемент `MDDirective`
- Розпізнає парні блоки `<!-- table:csv0 ... --> ... <!-- /table -->`.
- Зберігає `kind`, `format`, `configRaw` (схема колонок + декларативне джерело `content.read`), `bodyRaw` і діапазон позицій для ідемпотентної заміни без торкання решти документа.

### 2.3. Універсальний екстрактор записів із `.md`
- Читає довільний набір документів за патерном `content.read`.
- Збирає `frontmatter` у об'єкт полів; якщо `title` відсутній — бере перший `MDHeading1`; додає службовий `__source` (відносний шлях у VFS).

---

## 🔁 Етап 3. Контракт Зворотної Синхронізації (Bidirectional Contract)

Закладається в Ітерації 1 як інтерфейс, реалізується в Ітерації 2:

```js
/**
 * @typedef {Object} SyncEntry
 * @property {string} sourcePath      // VFS шлях документа з content.read
 * @property {string} matchKey        // ключ зіставлення рядка з документом ('__source' або 'title')
 * @property {Record<string, any>} before
 * @property {Record<string, any>} after
 * @property {string[]} changedFields // лише редаговані поля; formula-колонки завжди read-only
 * @property {'create'|'update'|'conflict'|'noop'} status
 */
```

**Інваріанти контракту:**
1. **Computed = Read-Only:** колонки з `formula` ніколи не записуються назад у джерело.
2. **Source Matching:** зіставлення за `__source` (або посиланням `[Nostr](providers/nostr.md)`) з fallback на унікальний `title`.
3. **Dry-Run First:** `planSync(table, sourceDocs) → SyncEntry[]` не мутує дані; запис виконує `applySync(entries, db)`.
4. **Конфлікти:** неоднозначний рядок отримує статус `conflict` і не перезаписується автоматично.
5. **Ідемпотентність:** повторний `build` після `build` без змін дає `diff === 0`.

---

## 🧱 Етап 4. Інтеграція в `@nan0web/nan0web.app` (та зв'язок із `@nan0web/share.app`)

1. **`@nan0web/nan0web.app` (основний дім рушія):**
   - Обробка `MDDirective` (`content.read` → `CSV0Format.toTable()` → `MDTable.from(tableView)`) через `this.$db`.
   - Ітерація 1: однонапрямний `build` для будь-якої папки з `.md`-документами.
   - Ітерація 2: `sync --dry` / `sync`.
2. **`@nan0web/share.app` (споживач для дистрибуції):**
   - Бере згенеровані документи (`README.md`, `index.md`) і публікує в канали (`feed.xml`, Git, IPFS/IPNS, Nostr).
3. **Тестування (TDD на In-Memory `@nan0web/db`):**
   - Контрактні тести на формули (іменовані поля + XLSX-індекси `2:7`).
   - Поліморфні тести `Table / TableView ↔ MDTable` та `CSV0Format.toTable()`.
   - Сценарний тест `build` за довільним `content.read` + ідемпотентність + контракт `planSync`.
