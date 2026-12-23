---
version: "3.5.0"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/log` v3.5.0 — Поліморфні `stdout` / `stderr` потоки

## Мета
Надати `LogConsole` та `Logger` єдиний поліморфний контракт роботи зі стандартними потоками (`stdout` та `stderr`), щоб вищі шари (`@nan0web/ui-cli`, `IntentDispatcher`, `bootstrapApp`) не зверталися напряму до глобальних `process.stdout` / `process.stderr` і могли легко інжектувати мок-потоки у тестах або браузерні адаптери.

## Контракт потоків
- `stdout` — корисні дані, відображення для користувача (`info`, `show`, `result`, `write`).
- `stderr` — діагностика, логи та індикатори прогресу (`debug`, `log`, `warn`, `error`, `writeErr`).
- У `new Logger({ stdout, stderr })` та `new LogConsole({ stdout, stderr })`:
  - За замовчуванням у Node.js використовуються `process.stdout` / `process.stderr` (або переданий `console`).
  - У браузері (коли `process` відсутній) — безпечний фолбек на `globalThis.console` / буфер без збоїв.
- Публічні властивості/гетери на `Logger` для термінальних адаптерів (щоб прибрати прямий `process.stderr` з `IntentDispatcher`):
  - `stdout` / `stderr` (або `isTTY`, `errIsTTY`, `columns`, `rows`, `write`, `writeErr`).

## Definition of Done
- [x] `LogConsole` приймає опціональні `stdout` і `stderr` та маршрутизує: `info` → `stdout`; `debug` / `log` / `warn` / `error` → `stderr` (або через `console`, якщо потоки не задані, для зворотної сумісності).
- [x] `Logger` прокидає `stdout` / `stderr` у `LogConsole`, додає `writeErr(str)` та прибирає жорсткі прямі посилання на `process.stdout` у методах `write()`, `isTTY`, `columns`, `rows`.
- [x] Контрактні тести (TDD Red → Green) у `releases/3/5/v3.5.0/task.spec.js` з in-memory `stdout` / `stderr` без мавпо-патчингу `process.*.write`.
- [x] `pnpm --filter @nan0web/log run test:all` проходить (`test`, `test:play`, `test:docs`, `build`, `knip`).
- [ ] Підготовка до наступного кроку: міграція `IntentDispatcher` у `@nan0web/ui-cli` на `this.adapter.console` без прямого `process.stdout`/`process.stderr`.

## Target Files
- `[NEW]` `releases/3/5/v3.5.0/{task.md,user.md,task.spec.js}`
- `[NEW]` `releases/backlog.md`
- `[MODIFY]` `src/Console.js`
- `[MODIFY]` `src/Logger.js`
- `[MODIFY]` `package.json`
- `[MODIFY]` `knip.json`
