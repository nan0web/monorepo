# User Feedback & Metrics — `@nan0web/llimo.v3` v3.4.0

## Метрики Виконання
- **Старт:** 2026-12-22
- **Ітерації:** 3
- **Статус:** Done (release:spec 23/23, test 72/72, test:stories 3/3, build exit 0, inspect exit 0)

## Лог рішень (Append-Only)
- Архітектор затвердив реалізацію всіх 5 задач плану покращень `llimo3`.
- Резолв розширень винесено в `@nan0web/db-fs` (`v3.6.5`, `DBFSPath.location()`).
- `SEARCH/REPLACE` реалізується локально в `FileChangeProcessor.js` з перемиканням `applyBoundaries` на `@nan0web/cnai`.
- `AiStrategyModel.loadWithSource(db)` використовує каскад `db.createRootUp('.agent/strategy', startDir)` → fallback `~/.agent/strategy` → дефолти (симлінки профілів працюють через `realpath`).
- Правило `Zero-Value Defaults` зафіксовано в `/Users/i/src/AGENTS.md` та `docs/uk/workflows/model-schema.md`.
- Виправлено `createRootUp()` у `@nan0web/db` (`DBBase.js`): перевірка розширення ведеться по `baseName`, щоб крапка в `.agent` не вимикала `DATA_EXTNAMES`.
- `SessionStreamLoop.js` збережено в межах `<= 300 LOC` (297 рядків) шляхом виносу `evaluateValidation`/`buildValidationCorrectionPrompt` у `ValidateCommand.js`.
