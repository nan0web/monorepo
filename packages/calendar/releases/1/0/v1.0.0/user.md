# Release v1.0.0 — Відновлення `@nan0web/calendar`

Паспорт першого релізу пакета `@nan0web/calendar` для фіксації відновленого `src/`, 13-місячних словників перекладу та тестів.

## 🧑‍💻 User Stories (Сценарії Користувача)

### 1️⃣ Конвертація дат між трьома календарями
**Як користувач або додаток NaN•Web**, я хочу передати григоріанську дату у форматі `YYYY-MM-DD` та отримати точні відповідники у 13-місячному сонячному календарі та календарі Майя (Tzolkin, Haab, Long Count).

### 2️⃣ Локалізоване форматування 13 місяців
**Як користувач із обраною локаллю (`uk` або `en`)**, я хочу бачити назви усіх 13 місяців (включно з `Protalen` / «Проталень») та «День Поза Часом» через словники `@nan0web/i18n` (`data/<locale>/_/t.nan0`).

## 📊 Метрики Виконання

- **Версія:** `v1.0.0`
- **Ітерації:** `1`
- **Статус:** готово до коміту після проходження `release-guard` та `release:spec`

## 📝 Append-Only Фідбек

- **2026-12-24:** `git commit` заблоковано `bin/release-guard.js` через відсутність `packages/calendar/releases/X/Y/vX.Y.Z/` для `src/CalendarApp.js`. Створено паспорт релізу `v1.0.0` (`task.md`, `user.md`, `task.spec.js`).
- **2026-12-24:** `knip --production` помічав `@nan0web/i18n`, `@nan0web/types` і `@nan0web/ui` як невикористані (попри реальні імпорти у `src/CalendarApp.js` та `src/domain/Calendar13.js`), що є стандартною поведінкою для workspace-пакетів у цьому монорепо (як у `packages/ui/knip.json`, `packages/auth/knip.json`, `packages/core/knip.json`). Додано їх у `ignoreDependencies` в `packages/calendar/knip.json`. `pnpm --filter @nan0web/calendar run test:all` — зелений.
