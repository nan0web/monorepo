---
version: "3.9.1"
package: "@nan0web/cnai"
locale: "uk"
status: "planned"
depends_on:
  - "@nan0web/types@3.5.0"
  - "@nan0web/csv0@3.7.0"
---

# Реліз v3.9.1: Рефакторинг `ModelsModel` на `@nan0web/types` (`createFilter`) та `@nan0web/csv0` (`formatTable`)

## Мета
Прибрати локальні утиліти фільтрації та табличного форматування з `packages/cnai/src/domain/ModelsModel.js`, перевівши команду `cnai models` на спільні контракти екосистеми:
- `createFilter` із `@nan0web/types` (v3.5.0)
- `formatTable` / `stringifyCSV` (`skipHeader`) із `@nan0web/csv0` (v3.7.0)

## Очікуваний вигляд `ModelsModel.js`
Замість власних `globToRegExp`, `parseThreshold`, `compareNumber`, `matchesToken`, `filterRows`, `formatRows` — лише декларативна схема моделі:

```js
const matchModel = createFilter(this.filter, {
	model: ModelInfo,
	search: [(r) => `${r.provider}/${r.id}`, 'id'],
	fields: {
		price: { path: 'pricing.prompt', type: 'number' },
		context: { path: 'context_length', type: 'number' },
	},
})

const output = formatTable(rows, {
	format: this.format,
	skipHeader: Boolean(this.noHeader),
	columns: MODEL_COLUMNS[this.format],
})
```

## Target Files
- `[MODIFY] packages/cnai/package.json` (додати/оновити залежності `@nan0web/types` і `@nan0web/csv0`, якщо ще не вказані)
- `[MODIFY] packages/cnai/src/domain/ModelsModel.js`
- `[NEW] packages/cnai/releases/3/9/v3.9.1/task.spec.js`

## Definition of Done
- [ ] Видалено локальні `globToRegExp`, `parseThreshold`, `compareNumber`, `matchesToken`, `filterRows`, `formatRows` з `ModelsModel.js`.
- [ ] Фільтрація делегується `createFilter` з `@nan0web/types` (з `model: ModelInfo`).
- [ ] Форматування `table`, `compact`, `tsv` делегується `formatTable` з `@nan0web/csv0` (`skipHeader: Boolean(this.noHeader)`).
- [ ] Усі контрактні тести `v3.9.0` та `v3.9.1` залишаються зеленими.
- [ ] Пройдено `test:all` та `inspect` у `@nan0web/cnai`.
