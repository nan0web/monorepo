# User Feedback & Metrics — `@nan0web/db` v3.6.2

## Метрики Виконання
- **Статус:** `done`
- **Ітерації:** `1`
- **Виправлені модулі:** `DBDoc.js` (`set`, `saveFile`, `writeDocument`)
- **Базова версія на NPM:** `3.6.1`
- **Цільова версія патча:** `3.6.2`

## Історія Запитів та Зауважень (Append-Only)

### 2026-12-21 — Ітерація 1
- **Контекст:** У `apps/llimo.v3` (`AiStrategyModel.test.js`) після `db.fetch('.agent/strategy.json')` і подальшого `db.set('.agent/strategy.json', ...)` повторний `db.fetch('.agent/strategy.json')` повертав застарілий запис із `this._fetchCache`.
- **Рішення:** Оскільки `3.6.1` уже опублікована на NPM, створюється окремий патч-реліз `v3.6.2` у `@nan0web/db`. Виправлення вноситься в корінь проблеми — у `DBDoc.js` (`set`, `saveFile`, `writeDocument`) з викликом `_invalidateDataCache` / `_invalidateDirCache` до `this.data.set(...)`.
- **TDD Red:** `pnpm --filter @nan0web/db run release:spec` — 32 тести, 30 pass, 2 fail (`set`, `setAll`).
- **TDD Green / Inspect:** `pnpm --filter @nan0web/db run release:spec` — 32/32 pass (exit `0`); `pnpm --filter @nan0web/db run test:all` — exit `0` (`test`, `test:docs`, `build`, `lint`, `knip`, `audit`).
