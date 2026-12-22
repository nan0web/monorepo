---
version: "3.7.0"
package: "@nan0web/csv0"
locale: "uk"
status: "done"
---

# Реліз v3.7.0: `skipHeader` у `stringifyCSV` та універсальний `formatTable`

## Мета
Розширити `@nan0web/csv0` (єдине джерело правди для табличної серіалізації без залежностей) параметром `skipHeader = false` та жорстко типізованим контрактом для формування `csv`, `tsv`, `compact`, `table` і `csv0`.

## Жорсткі контракти (`@typedef`)

```js
/**
 * Column descriptor for tabular formatting.
 * @typedef {Object} TableColumn
 * @property {string} key - Property key or dotted path (e.g. 'pricing.prompt').
 * @property {string} [label] - Header display label (defaults to `key`).
 * @property {(row: Record<string, any>) => any} [get] - Custom cell value extractor.
 */

/**
 * Supported output formats for `formatTable`.
 * @typedef {'csv' | 'tsv' | 'compact' | 'table' | 'csv0'} TableFormat
 */

/**
 * Strict options contract for `formatTable(rows, options)`.
 * @typedef {Object} FormatTableOptions
 * @property {TableFormat} [format='csv'] - Target tabular format.
 * @property {boolean} [skipHeader=false] - Omit the header row when true.
 * @property {Array<string | TableColumn>} [columns] - Ordered column definitions (defaults to keys of first row).
 * @property {string} [delimiter] - Custom delimiter override (e.g. ',' for csv, '\t' for tsv).
 * @property {string} [separator] - Visual separator for `table` / `compact` (defaults to ' | ' / '\t').
 * @property {string} [quote='"'] - Quote character for CSV/TSV escaping.
 * @property {string} [eol='\n'] - Line terminator.
 */
```

## Зміни в публічному API

### 1. `stringifyCSV` (повна зворотна сумісність)
```js
/**
 * Stringifies an array of objects into CSV (header from the first row keys).
 * A string input is returned as is.
 * @param {any} rows
 * @param {string} [delimiter=',']
 * @param {string} [quote='"']
 * @param {string} [eol='\n']
 * @param {boolean} [skipHeader=false]
 * @returns {string}
 */
export function stringifyCSV(rows, delimiter = ',', quote = '"', eol = '\n', skipHeader = false)
```
- При `skipHeader = false` (дефолт) поведінка повністю ідентична поточній.
- При `skipHeader = true` рядок заголовка не додається.

### 2. `formatTable(rows, options)`
- Уніфікована чиста функція поверх `stringifyCSV` та `stringifyCSV0`:
  - `csv` → `stringifyCSV(projected, delimiter ?? ',', quote, eol, skipHeader)`
  - `tsv` → `stringifyCSV(projected, delimiter ?? '\t', quote, eol, skipHeader)`
  - `csv0` → `stringifyCSV0(projected, { head: !skipHeader, columns: schema })`
  - `compact` → рядки без рамок і лапок через `separator ?? '\t'` (з урахуванням `skipHeader`)
  - `table` → рядки через `separator ?? ' | '` (з урахуванням `skipHeader` та `label`)

## Target Files
- `[MODIFY] packages/csv0/src/csv.js` (додати 5-й параметр `skipHeader = false` до `stringifyCSV`, додати `formatTable` або винести у `src/table.js`)
- `[MODIFY] packages/csv0/src/index.js` (експорт `formatTable` та типів)
- `[NEW] packages/csv0/releases/3/7/v3.7.0/task.spec.js`

## Definition of Done
- [x] `stringifyCSV` приймає 5-й параметр `skipHeader = false` зі збереженням 100% зворотної сумісності.
- [x] Реалізовано `formatTable(rows, options)` з жорсткими JSDoc `@typedef` контрактами (`TableColumn`, `TableFormat`, `FormatTableOptions`).
- [x] Підтримано всі 5 форматів: `csv`, `tsv`, `compact`, `table`, `csv0`.
- [x] `skipHeader: true` коректно працює для кожного формату.
- [x] Колонки підтримують прості ключі, dotted-path (`pricing.prompt`) і функції `get(row)`.
- [x] Зелені `release:spec`, `test`, `build` (`tsc`), `knip` у `@nan0web/csv0`.
