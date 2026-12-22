---
version: "3.4.0"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/llimo.v3` v3.4.0

## Мета
Перетворити `llimo3` на чистий, глобальний, токен-ефективний харнес без прив'язки ядра до `nan.web`, із детектором галюцинацій `@validate`, каскадним пошуком стратегії та надійними частковими правками `SEARCH/REPLACE`.

## Definition of Done
- [x] `AiStrategyModel`: каскад `.agent/strategy` (`createRootUp` → `~/.agent/strategy` → дефолти), `db.location()`/`realpath()` для `Source: ...`, поля `maxHallucinationRate` (`0.05`), `hallucinationMaxRetries` (`1`), `hallucinationAction` (`'retry_then_fallback'`), `skipValidate` (`false`).
- [x] `ValidateCommand` (`@validate`) та формула Жаккара `H_r` із політикою retry/fallback/abort у `SessionStreamLoop`.
- [x] Телеметрія `hallucinationRate`, `missingCount`, `unexpectedCount` у `StatsLogger` та `StatsReportModel`.
- [x] `FileChangeProcessor`: строгий `SEARCH/REPLACE` (рівно 1 збіг; 0 або >1 — помилка без запису файлу) + імпорт `applyBoundaries` з `@nan0web/cnai`.
- [x] Метадані `Command` (`alias`, `help`, `usage`, `example`) + `HelpCommand` (`@help`).
- [x] Чисті двомовні `data/en/system.md` і `data/uk/system.md` з Аксіомою Логосу, видалення `ARCH_HEADER_TEMPLATE`, автогенерація `<!--TOOLS_LIST-->` і `<!--TOOLS_MD-->`.
- [x] Детерміновані тести (bilingual parity, zero unresolved placeholders, platform neutrality, command sync, token budget, format consistency) + зелений `test:all`.

## Target Files
- `[NEW]` `releases/3/4/v3.4.0/{task.md,task.spec.js,user.md}`
- `[MODIFY]` `package.json`
- `[MODIFY]` `src/domain/strategy/AiStrategyModel.js`, `src/domain/strategy/AiStrategyModel.test.js`
- `[NEW]` `src/domain/app/commands/ValidateCommand.js`, `src/domain/app/commands/HelpCommand.js`
- `[MODIFY]` `src/domain/app/commands/{Command.js,GetCommand.js,LsCommand.js,SearchCommand.js,WorkflowCommand.js,index.js}`
- `[MODIFY]` `src/domain/app/ChatSessionModel.js`
- `[MODIFY]` `src/domain/app/chat/SessionStreamLoop.js`
- `[NEW]` `src/domain/app/chat/SessionStreamLoop.test.js`
- `[MODIFY]` `src/domain/app/chat/FileChangeProcessor.js`
- `[NEW]` `src/domain/app/chat/FileChangeProcessor.test.js`
- `[MODIFY]` `src/domain/app/chat/PromptBuilder.js`
- `[NEW]` `src/domain/app/chat/PromptBuilder.test.js`
- `[MODIFY]` `src/utils/StatsLogger.js`, `src/domain/stats/StatsReportModel.js`, `src/domain/stats/StatsReportModel.test.js`
- `[NEW]` `data/en/system.md`
- `[MODIFY]` `data/uk/system.md`
