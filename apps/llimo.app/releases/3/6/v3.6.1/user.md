---
version: "3.6.1"
locale: "uk"
---

# Журнал ітерацій `@nan0web/llimo.v3` v3.6.1

## Ітерація 1 — 2026-12-24
- Запит Архітектора: реалізувати реліз `v3.6.1` за паспортом `task.md`.
- Досліджено цільові файли:
  - `StatsLogger.js` та `SessionStreamLoop.js`: `usage.cacheTokens` обчислюється у `computeAndLogUsage()`, але не передається в `StatsLogger.log()`.
  - `LlimoApp.js`: `aggregateLocalStats()` повертає `totalTokens` замість `total: { input, output, cached }`.
  - `AiStrategyModel.js`: `StrategyListModel.run()` виводить текстовий список замість `Table` з метриками; `loadWithSource(db)` не повертає `targetDb`, а `saveToDb(db)` викликає `db.set()` замість `saveDocument('.agent/strategy', ...)`.
  - `StrategyEditModel.pickModel()`: не викликає `ai.refreshModels()`, коли `getModelsMap()` порожній, і використовує `select` замість `table-select`.
  - `packages/ui-cli/src/ui/core/IntentDispatcher.js`: відсутній мапінг `hint: 'table-select'` → `TableSelect` → `adapter.requestTableSelect(config)`.
- Створено `user.md` та контрактні тести `task.spec.js` (TDD Red).

## Ітерація 2 — Реалізація та Верифікація (2026-12-24)
- Винесено спільні хелпери метрик у `src/utils/ModelMetrics.js` (`resolvePrivacyScore`, `aggregateLocalStats`, `formatLocalColumn`, `formatModelPrice`, `resolveModelMetrics`).
- Оновлено `SessionStreamLoop.js` (`cachedTokens: usage.cacheTokens ?? 0`), `StatsLogger.js`, `LlimoApp.js`, `releases/3/4/v3.4.5/task.spec.js`.
- Оновлено `AiStrategyModel.js`: `StrategyListModel.run()` рендерить `Table` та повертає `queueDetails`; `loadWithSource()` повертає `targetDb`; `saveToDb()` використовує `saveDocument('.agent/strategy', ...)`; `StrategyEditModel.pickModel()` оновлює моделі за потреби та викликає `ask('model', { hint: 'table-select', ... })`.
- Підключено `TableSelect` (`hint: 'table-select'`) у `packages/ui-cli/src/ui/core/IntentDispatcher.js`.
- Результати перевірок:
  - `pnpm --filter @nan0web/ui-cli run test`: 214/214 pass.
  - `pnpm --filter @nan0web/llimo.v3 exec node --test releases/3/6/v3.6.1/task.spec.js releases/3/4/v3.4.5/task.spec.js`: 10/10 pass.
  - `pnpm --filter @nan0web/llimo.v3 run test:all`: 120/120 unit, 3/3 stories, `tsc` build OK.
  - `pnpm --filter @nan0web/llimo.v3 run inspect`: `Domain/UI separation: OK`.
  - Примітка: у повному `release:spec` наявний сторонній pre-existing збій у `releases/3/3/v3.3.0/task.spec.js` (`SessionStreamLoop.js` має 370 LOC при ліміті 300 LOC).

## Ітерація 3 — Зауваження Архітектора (2026-12-24 16:31)
1. `table-select` у `InputAdapter.requestTableSelect` вилізає за межі ширини терміналу (`process.stdout.columns`). Потрібно обмежувати ширину колонок під ширину екрана з обрізанням `…`.
2. У головному меню `StrategyEditModel.run()` моделі мають відображатися з метриками (`CONTEXT`, `IN $1/M`, `OUT $1/M`, `CACHE $1/M`, `SPEED T/s`, `LOCAL`, `PRIV`), булеві поля — з чекбоксами (`☑` / `☐`), а також мають бути доступні для редагування всі поля стратегії (`budgetLimitUsd`, `timeoutMs`, `failoverLimit`, `retryCount`, `fallbackCodes`, `concurrencyLimit`, `cachingMode`, `maxHallucinationRate`, `hallucinationMaxRetries`, `hallucinationAction`, `skipValidate`).
3. У `StrategyEditModel.editItem()` потрібна дія переміщення моделі на конкретну позицію (`Move to position...`), а не лише крок вгору/вниз.
4. На підрівнях (`editItem`, `pickModel`) скасування (`Escape` / `Backspace` / `Delete`) повертає на рівень вище (`Back`), а не завершує програму.


## Ітерація 4 — Фікси за аналізом чату `f1fca255-a13a-4461-b1b9-528244077f9e` (2026-12-24 17:04)
- Включено в реліз `v3.6.1` за рішенням Архітектора:
  1. `StrictBoundaryInterpreter.normalizeBoundaries()`: нормалізація `---boundary—` (em-dash) та `---boundary–` (en-dash) у `---boundary---`.
  2. `SessionStreamLoop.js`: захист від мовчазного завершення діалогу, коли на ітерації після `@ls`/`@search` модель повертає лише `@validate` без `@answer` чи змінених файлів.
  3. `ChatHistoryCommands.js` (`ChatShowModel`): вивід `Session logs: <path>` та `🏷️ <title>` з `meta.nan0` перед списком повідомлень.
  4. `AiStrategyModel.loadWithSource()`: виправлення підхоплення глобальної стратегії `~/.agent/strategy.nan0` через `new DBFS({ cwd: homeDir, root: '' })` та `connect()`.
- Оновлено `Target Files` у `task.md` (і в `packages/ui-cli/releases/3/5/v3.5.6/task.md` для `InputAdapter.js`) під вимоги `Release Guard`.
- Додано 4 контрактні тести (TDD Red) у `task.spec.js`.

## Ітерація 5 — Зауваження щодо `table-select` у `strategy edit` (2026-12-24 17:20)
- Скасовано передчасний коміт і тег `@nan0web/llimo.v3@3.6.1` (`git tag -d` + `git reset --soft HEAD~1`).
- Зафіксовано зауваження Архітектора:
  1. `InputAdapter.requestTableSelect`: `prompts({ type: 'autocomplete' })` без `suggest` фільтрував лише по початку першої колонки (`PROVIDER`), через що `*gpt*` і `g` не знаходили моделі. Додати розумний фільтр `filterTableChoices` (підтримка glob `*...*`, багатослівного пошуку по всіх колонках і `value`).
  2. Вирівнювання заголовка таблиці: додати 4-пробільний лівий відступ (`'    '`) перед `headerRow` та `divider`, щоб вони збігалися з префіксами `prompts` (`❯   ` / `    ` / `  ↑ `).
  3. Дії `✎ Custom model@provider...` та `← Back` у `StrategyEditModel.pickModel()` позначити як `isAction: true`, щоб вони не рендерилися як табличні рядки з `- │ ... │ -` і залишалися доступними під списком.
