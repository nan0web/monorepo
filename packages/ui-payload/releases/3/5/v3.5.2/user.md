# Журнал та Метрики Релізу `@nan0web/ui-payload` v3.5.2

- **Дата:** 2026-12-31
- **Джерело:** `packages/ui-payload/releases/backlog/request-ui-payload-v3.5.2.md` (`industrialbank/cms@v3.8.0`)
- **Статус:** Виконано (`test:all` зелений; очікує коміту та публікації в npm)

## Історія рішень (Append-Only)

- **2026-12-31:** Перевірено експорти `@nan0web/ui@3.5.0`: `CodeTemplate` та `ModelAsApp` експортуються з `@nan0web/ui/domain`, `ResultIntent` — з `@nan0web/ui/core`. Додаємо `"@nan0web/ui": "workspace:*"` у `dependencies` та переводимо всі імпорти на канонічні subpath-експорти.
- **2026-12-31:** `pnpm --filter @nan0web/ui-payload run test:all` — **0 помилок** (`test` 12/12, `build` tsc OK, `test:release` OK, `release:spec` OK). `nan0inspect audit .` показав лише два давніх зауваження (`missing_i18n_dep`, `missing_i18n_data`), що не входять у scope v3.5.2.
