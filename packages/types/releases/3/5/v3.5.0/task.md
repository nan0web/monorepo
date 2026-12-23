---
version: "3.5.0"
package: "@nan0web/types"
locale: "uk"
status: "done"
---

# Реліз v3.5.0: Параметризований фільтр `createFilter` та автогенерація з `Model`

## Мета
Додати в `@nan0web/types` (zero-dependencies ядро) універсальну, жорстко типізовану утиліту фільтрації об'єктів і моделей (`createFilter`) з автогенерацією полів із `Model-as-Schema` (`getMetadata`) та підтримкою glob/regex/операторів.

## Архітектурне рішення щодо `FilterString`
- Існуючий `FilterString` (`src/domain/Object/FilterString.js`) розширює нативний `String` (`inIncludes`, `inStarts`, `inEnds`, `trim*`).
- Його **не змішуємо** з парсером запитів до колекцій, але можна опціонально додати `FilterString.prototype.matches(pattern)` (glob/regex), якщо знадобиться для поодиноких рядків.
- Нову логіку фільтрації колекцій виділяємо у `src/utils/filter.js` з експортом **`createFilter`** (плюс допоміжні **`globToRegExp`**, **`FilterQuery`** за потреби).

## Жорсткі контракти (`@typedef`)

```js
/**
 * Supported primitive types for filter comparisons.
 * @typedef {'string' | 'number' | 'boolean'} FilterFieldType
 */

/**
 * Extractor contract for a single filterable field.
 * @typedef {Object} FilterFieldConfig
 * @property {string} [path] - Dotted property path (e.g. 'pricing.prompt').
 * @property {(row: any) => any} [get] - Custom value extractor function.
 * @property {FilterFieldType} [type] - Coercion & comparison mode ('string' | 'number' | 'boolean').
 * @property {string} [alias] - Optional short field alias (e.g. 'p' for 'provider').
 */

/**
 * Value extractor for bare (operator-less) glob/regex search tokens.
 * Either a dotted field path string or a pure selector function.
 * @typedef {string | ((row: any) => string)} FilterSearchTarget
 */

/**
 * Transforms an entire row/object into a single searchable string
 * used by bare (operator-less) substring, glob, or regex tokens.
 * @typedef {(row: any) => string} FilterStringify
 */

/**
 * Strict contract for `createFilter(expression, options)`.
 * @typedef {Object} FilterOptions
 * @property {typeof import('../domain/Model.js').Model} [model] - Optional Model-as-Schema class for auto-generating `fields` via `getMetadata(model)`.
 * @property {Record<string, FilterFieldConfig | string>} [fields] - Explicit field definitions or dotted paths (merged on top of auto-generated `model` fields).
 * @property {FilterSearchTarget[]} [search] - Target strings/paths matched by bare glob or regex tokens (OR logic across targets).
 * @property {FilterStringify} [stringify] - Custom object-to-string serializer matched by bare substring, glob, or regex tokens (overrides default `row.toString()`).
 * @property {string} [separator=','] - Delimiter between filter tokens (AND logic across tokens).
 * @property {boolean} [caseSensitive=false] - Enables case-sensitive string, glob, and regex matching.
 * @property {boolean} [allowRegex=true] - Allows `/pattern/flags` regex literals in tokens and after `~`.
 */
```

### Як працює `options` (детальна семантика)
1. **Автогенерація з `options.model`:**
   - Викликає `getMetadata(options.model)`.
   - Для кожного ключа, який має `default` або `help` (крім `UI`, `help`, `args`), визначає `type`:
     - `typeof default === 'number'` → `'number'`
     - `typeof default === 'boolean'` → `'boolean'`
     - інакше → `'string'`
   - Створює запис `{ path: key, type, alias: descriptor.alias }`.
   - Якщо додатково передано `options.fields`, вони **перекривають / розширюють** автогенеровані поля (наприклад, додають аліас `$: { path: 'pricing.prompt', type: 'number', alias: '$' }`).
2. **Взаємовиключний пріоритет для вільних токенів (`stringify` → `search` → default):**
   - Якщо токен не містить оператора (`p=openai`, `$<=1` тощо) — вважається вільним пошуком (підрядок `includes`, glob `*`/`?` з `^...$` або regex `/.../i`).
   - **Пріоритет:**
     1. Якщо передано `options.stringify` → шукає **тільки** в `String(options.stringify(row) ?? '')`.
     2. Інакше, якщо передано `options.search` → шукає **тільки** по таргетах із `search` (**OR**, `row.toString()` не викликається).
     3. Інакше → якщо `row` має власний `toString` (відмінний від `Object.prototype.toString`), використовує `row.toString()`, а для plain object — усі `'string'` поля з `fields`.
3. **Оператори:**
   - `=`, `!=` — точне або glob-співпадіння (для `string`), рівність (для `number`/`boolean`).
   - `~` — підрядок (case-insensitive за замовчуванням) або regex literal `/pattern/flags`.
   - `<`, `<=`, `>`, `>=` — числове порівняння з підтримкою суфіксів `k` (1000) та `m` (1 000 000).
4. **Комбінування (`options.separator`):**
   - Токени, розділені `,` (або власним `separator`), об'єднуються через **AND**.

## Target Files
- `[NEW] packages/types/src/utils/filter.js`
- `[NEW] packages/types/src/utils/filter.test.js`
- `[MODIFY] packages/types/src/index.js` (експорт `createFilter`, `globToRegExp`, типів)
- `[NEW] packages/types/releases/3/5/v3.5.0/task.spec.js`

## Definition of Done
- [x] Реалізовано `createFilter(expression, options)` з жорсткими JSDoc `@typedef` контрактами (`FilterFieldType`, `FilterFieldConfig`, `FilterSearchTarget`, `FilterStringify`, `FilterOptions`).
- [x] Підтримано автогенерацію полів із `options.model` через `getMetadata(model)` та мердж із явним `options.fields` і довільними аліасами (`p`, `$`, `ctx`).
- [x] Підтримано glob-паттерни (`*`, `?`), regex-літерали (`/pattern/flags`), оператори `=`, `!=`, `~`, `<`, `<=`, `>`, `>=` і суфікси `k`/`m`.
- [x] Реалізовано dotted-path геттери (`pricing.prompt`), кастомні функції `get(row)` та `options.stringify` (з дефолтним `row.toString()`).
- [x] Повне покриття контрактними тестами `task.spec.js` та юніт-тестами `filter.test.js`.
- [x] Зелені `build` (`tsc`), `test`, `test:all` у `@nan0web/types` (0 зовнішніх залежностей).
