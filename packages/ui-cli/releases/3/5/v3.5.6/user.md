---
version: "3.5.6"
locale: "uk"
---

# Що нового у `@nan0web/ui-cli` v3.5.6

- У `IntentDispatcher` (використовується `bootstrapApp`) інтенції `log` та `progress` (включно з завершенням у non-TTY, `#stopIndicator`, `clearActiveProgress` та потоковим виводом) тепер виводяться у `process.stderr`.
- `process.stdout` залишається чистим для корисних даних (`show`, `result`, `--json`) при перенаправленні виводу (`> file.json`).

## Зауваження та рішення для наступної ітерації
- **Поліморфізм `stdout`/`stderr` (`@nan0web/log`):** підготовлено паспорт релізу `packages/log/releases/3/5/v3.5.0/{task.md,user.md}` (Варіант B: `stdout`/`stderr` у `LogConsole` та `Logger`). Локально оновлено `@nan0web/log@3.5.0`.
- **`bin/versions.js`:**
  - Залишити лише `bootstrapApp(VersionsApp, { appName: 'versions', root: '.' })`.
  - Модель винесено в `src/domain/app/VersionsApp.js`, форматування — у `src/domain/app/VersionsFormat.js` з кольорами з `Logger` (`@nan0web/log`).
  - Кольори ввімкнено за замовчуванням у TTY (`--no-color` для вимкнення); прогрес завершується через `stop: 'hide'`.
- **Рев'ю `VersionsApp.js` / `VersionsFormat.js` (до виконання в новому чаті):**
  1. Винести `execFile` / `gitStatus` / `gitTags` / `npmVersion` у `src/ports/` (передавати через порти в `VersionsApp`, не імпортувати `node:child_process` у доменну модель).
  2. Прибрати оборонні перевірки `typeof db.readDir === 'function'` ($db має жорсткий контракт).
  3. Перевірити `this.$db.browse(...)` — перейти з `readDir` на `browse`, лише якщо це лаконічніше.
  4. Перенести хардкод рядків із `VersionsFormat.js` у `VersionsApp.UI` та використовувати `const { t } = this._; t(...)` (замість `this.$t`) + `yield show(...)`, щоб i18n-інспектор бачив усі ключі.
  5. Замінити `@param {Record<string, any>} [options={}]` у `VersionsApp.js` на суворий `@typedef`.
  6. Додати `&& npm run inspect` у кореневий `package.json` (`scripts.test:all`).

## Виконання рев'ю `VersionsApp.js` / `VersionsFormat.js`
- Створено порт [`src/ports/VersionsPort.js`](../../../../src/ports/VersionsPort.js) та адаптер [`src/infra/NodeVersionsAdapter.js`](../../../../src/infra/NodeVersionsAdapter.js); із `VersionsApp.js` прибрано імпорти `node:child_process` і `node:util`.
- `bin/versions.js` передає `port: new NodeVersionsAdapter()` у `bootstrapApp`.
- У `VersionsApp.js` прибрано оборонні перевірки `typeof db.readDir === 'function'` та `typeof db.relative === 'function'`.
- Перевірено `DBDir.browse()` (`packages/db/src/DB/parts/DBDir.js`): це тонка обгортка над `readDir()`, тому залишено `db.readDir`.
- Усі текстові шаблони винесено з `VersionsFormat.js` у `VersionsApp.UI`; `run()` використовує `const { t } = this._` та `yield show(...)`.
- `@param {Record<string, any>} [options={}]` замінено на суворі `@typedef` (`VersionsAppOptions`, `PackageMeta`, `PackageReport`, `VersionsReport`, `FormatPackageOptions` тощо) та додано описи до `@type` полів.
- У кореневий `package.json` (`scripts.test:all`) додано `&& npm run inspect`.
- Перевірено: `pnpm run test:versions` (10/10 pass) і `pnpm -s versions ui-cli --offline` (OK).
