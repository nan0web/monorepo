# Release v3.6.1 — Strategy Metrics, `total: { input, output, cached }`, and `strategy edit` Fixes

## Контекст та виявлені факти
1. **`totalTokens` → `total: { input, output, cached }`:** повна заміна у `aggregateLocalStats` та `--json` виводах `llimo3 models` і `llimo3 strategy`. У `SessionStreamLoop.js` `usage.cacheTokens` уже обчислюється, але не передається в `StatsLogger.log(...)`.
2. **`llimo3 strategy` (табличний вивід):** показувати таблицю (`Table`) для `cascadeQueue` з колонками `#`, `PROVIDER`, `MODEL`, `CONTEXT`, `IN $1/M`, `OUT $1/M`, `CACHE $1/M`, `SPEED T/s`, `LOCAL`, `PRIV`, а в `--json` — `queueDetails` з `total: { input, output, cached }`.
3. **Баг збереження в `llimo3 strategy edit`:**
   - `cat /Users/i/src/nan0web/.agent/strategy.nan0` не оновився, а в поточній директорії (`apps/3rdparty/industrialbank/.agent/strategy.nan0`) файл взагалі не існує.
   - Причина: `AiStrategyModel.loadWithSource(db)` не повертає `targetDb`, а `saveToDb(db)` використовує `db.set('.agent/strategy', ...)` без гарантованого запису у знайдений `.nan0` файл на диску.
   - Додатково: `/Users/i/src/nan0web/.agent/strategy.nan0` зараз збережений як JSON замість `.nan0` формату — потрібно збереження у коректному `.nan0` форматі через `saveDocument('.agent/strategy', ...)` на відповідному `targetDb`.
4. **Баг `+ Add model` у `llimo3 strategy edit`:**
   - `StrategyEditModel.pickModel()` не викликає `ai.refreshModels()`, коли `getModelsMap()` порожній, тому одразу падає на ручний `ask('text', ...)`.
   - Потрібен табличний автокомпліт (`table-select`), щоб при вводі фільтрувався список доступних моделей із метриками. У `@nan0web/ui-cli` вже є `InputAdapter.requestTableSelect(config)`, який треба підключити в `IntentDispatcher.js`.

## План реалізації (TDD)
- [x] **1. Реліз-артефакти та TDD Red (`apps/llimo.v3/releases/3/6/v3.6.1/`):** створити `user.md` та `task.spec.js` з контрактними тестами на `total: { input, output, cached }`, `StatsLogger.log({ cachedTokens })`, таблицю `llimo3 strategy`, збереження `strategy edit` у `targetDb` у форматі `.nan0` та `table-select` у `pickModel`.
- [x] **2. Контракт статистики (`total: { input, output, cached }`):** оновити `StatsLogger.js`, `SessionStreamLoop.js` (`cachedTokens: usage.cacheTokens ?? 0`), `LlimoApp.js` (`aggregateLocalStats`) та `releases/3/4/v3.4.5/task.spec.js`.
- [x] **3. Табличні метрики в `llimo3 strategy`:** винести спільні хелпери (`resolvePrivacyScore`, `aggregateLocalStats`, `formatLocalColumn`, `resolveModelMetrics`) і рендерити `Table` у `StrategyListModel.run()` + `queueDetails` у `--json`.
- [x] **4. Фікс збереження `strategy edit`:** `AiStrategyModel.loadWithSource(db)` повертає `{ strategy, source, isLocal, targetDb }`; `saveToDb(targetDb || db)` записує у `.nan0` через `saveDocument('.agent/strategy', this.toPayload())` і реально оновлює файл на диску.
- [x] **5. Табличний автокомпліт у `strategy edit`:** підключити `case 'TableSelect':` (`hint: 'table-select'`) у `packages/ui-cli/src/ui/core/IntentDispatcher.js`; у `StrategyEditModel.pickModel()` підвантажувати `await ai.refreshModels()` за потреби й викликати `ask('table-select', ...)`.
- [x] **6. Верифікація:** `pnpm --filter @nan0web/ui-cli run test`, `pnpm --filter @nan0web/llimo.v3 run release:spec`, `pnpm --filter @nan0web/llimo.v3 run test:all`, `pnpm --filter @nan0web/llimo.v3 run inspect`.
- [x] **7. Фікси з аналізу чату `f1fca255`:** `StrictBoundaryInterpreter.normalizeBoundaries()` (`---boundary—` / `---boundary–` -> `---boundary---`), захист від порожньої відповіді з самим `@validate` у `SessionStreamLoop.js`, вивід `Session logs:` і `🏷️ <title>` у `ChatShowModel` (`ChatHistoryCommands.js`), коректне підхоплення `~/.agent/strategy.nan0` у `AiStrategyModel.loadWithSource()`.

## Target Files
- `[NEW]` `releases/3/6/v3.6.1/{task.md,user.md,task.spec.js}`
- `[NEW]` `src/utils/ModelMetrics.js`
- `[NEW]` `src/utils/truncateOutput.js`
- `[MODIFY]` `package.json`
- `[MODIFY]` `src/utils/StatsLogger.js`
- `[MODIFY]` `src/utils/StrictBoundaryInterpreter.js`
- `[MODIFY]` `src/domain/app/LlimoApp.js`
- `[MODIFY]` `src/domain/app/chat/ChatHistoryCommands.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.test.js`
- `[MODIFY]` `src/domain/app/chat/TestRunner.js`
- `[MODIFY]` `src/domain/app/commands/LsCommand.js`
- `[MODIFY]` `src/domain/app/commands/SearchCommand.js`
- `[MODIFY]` `src/domain/app/commands/WorkflowCommand.js`
- `[MODIFY]` `src/domain/strategy/AiStrategyModel.js`
- `[MODIFY]` `releases/3/4/v3.4.5/task.spec.js`
