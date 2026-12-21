# Release v3.12.0 — User Feedback & Metrics

## Метрики Виконання
- **Статус:** done
- **Дата старту:** 2026-12-21
- **Ітерації:** 3
- **Фінальний гейт:** GREEN (`release:spec` 40/40, `test` 119/119, `test:stories` 33/33, `test:docs` 22/22, `build` OK, `lint` OK, `knip` OK)
- **2026-12-21 (Фідбек Архітектора):** Переведено `McpServerApp.js` на `src/ports/system.js`, перекладено `AgentsDocument.test.js` повністю на англійську, замінено `saveDocument` на `new DB({ predefined })` + `await db.connect()`, додано контрактний тест для `#testing+` із тією ж роллю (`system`).
- **2026-12-21 (Live Smoke Fix):** `cnai agents AGENTS.md` повертав порожній результат, бо `bootstrapApp` без `config.root` автоматично монтував `''` → `data/` замість `cwd`. Додано `root: cwd` у `packages/cnai/bin/nan0ai.js` — тепер `node ./packages/cnai/bin/nan0ai.js agents AGENTS.md` повертає `Loaded L2: AGENTS.md` з усіма правилами.
- **2026-12-21 (Знахідка поза скоупом):** `pnpm exec release seal` падає в `apps/release.app/src/domain/app/ReleaseApp.js` через відсутній `apps/release.app/src/domain/TodoCommand.js` (`ERR_MODULE_NOT_FOUND`). Зафіксувати як окрему задачу для `apps/release.app`.

## Target Files
- `[NEW]` `packages/cnai/releases/3/12/v3.12.0/user.md`
- `[NEW]` `packages/cnai/releases/3/12/v3.12.0/task.spec.js`
- `[NEW]` `packages/cnai/src/domain/agents/AgentsRule.js`
- `[NEW]` `packages/cnai/src/domain/agents/AgentsRule.test.js`
- `[NEW]` `packages/cnai/src/domain/agents/AgentsDocument.js`
- `[NEW]` `packages/cnai/src/domain/agents/AgentsDocument.test.js`
- `[NEW]` `packages/cnai/src/domain/apps/McpServerApp.js`
- `[MODIFY]` `packages/cnai/src/domain/apps/AiAppModel.js` (переміщено з `src/domain/AiAppModel.js`)
- `[MODIFY]` `packages/cnai/src/domain/index.js`
- `[MODIFY]` `packages/cnai/src/index.js`
- `[MODIFY]` `packages/cnai/bin/mcp-server.js`
- `[MODIFY]` `packages/cnai/bin/nan0ai.js`
- `[MODIFY]` `packages/cnai/bin/batch-runner.js`
- `[MODIFY]` `packages/cnai/bin/index-workspace.js`
- `[MODIFY]` `packages/cnai/bin/search-workspace.js`
- `[MODIFY]` `packages/cnai/package.json`
- `[MODIFY]` `packages/cnai/src/test/mcp-server.test.js`
- `[MOVE]` решта файлів `packages/cnai/src/domain/*` → `{core,index,agents,intents,apps,utils}/` + оновлення відносних імпортів у `src/`, `src/test/`, `releases/`.
- `[DELETE]` `packages/cnai/src/domain/AGENTS.md.js`
- `[DELETE]` `packages/cnai/src/domain/AGENTS.md.test.js`

## Рішення та Журнал (Append-Only)
- **2026-12-21:** Активовано `cocodev-orchestrator`. Розвідник підтвердив 79 файлів у `src/domain/` та відсутність зовнішніх імпортів `@nan0web/cnai/AGENTS.md.js`.
- **2026-12-21:** `static tags` у `AgentsRule` переводимо на `type: 'string[]', default: []` (без фабрики `() => []`). `static layer` отримує `options` + `validate`. `static role` залишаємо `'system' | 'user'`.
- **2026-12-21:** Переведення `missing_model_options_jsdoc` та `missing_field_description` у `'error'` в `nan0inspect` зафіксовано як окреме опціональне рішення (поза цим релізом, щоб не змінювати сусідній пакет `@nan0web/inspect`).
