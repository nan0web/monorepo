---
version: 1.0.0
type: feature
status: active
locale: uk
models:
  - CalendarApp
  - Calendar13
  - GregorianDate
  - MayaDate
---

# Завдання Релізу v1.0.0 — Відновлення `@nan0web/calendar`

## Мета (Scope)

Відновлення вихідного коду `src/`, чистих доменних моделей конвертації дат (Григоріанський календар, 13-місячний сонячний календар із Проталенем та Дні Поза Часом, календар Майя: Tzolkin / Haab / Long Count), OLMUI-додатка `CalendarApp`, словників локалізації (`data/_/t.nan0`, `data/en/_/t.nan0`, `data/uk/_/t.nan0`) та тестів.

## Target Files

- `[NEW]` `src/index.js` — публічні експорти пакета
- `[NEW]` `src/jdn.js` — конвертація Julian Day Number та перевірка високосного року
- `[NEW]` `src/jdn.test.js` — юніт-тести для JDN
- `[NEW]` `src/domain/index.js` — експорти доменних моделей
- `[NEW]` `src/domain/GregorianDate.js` — модель григоріанської дати
- `[NEW]` `src/domain/Calendar13.js` — модель 13-місячного сонячного календаря
- `[NEW]` `src/domain/MayaDate.js` — модель календаря Майя
- `[NEW]` `src/domain/domain.test.js` — юніт-тести доменних моделей
- `[NEW]` `src/CalendarApp.js` — OLMUI `ModelAsApp` для конвертації дат
- `[NEW]` `src/CalendarApp.story.js` — сценарний тест `CalendarApp`

## Критерії Прийомки (Definition of Done)

- [x] Відновлено публічний API (`CalendarApp`, `Calendar13`, `GregorianDate`, `MayaDate`, `gregorianToJdn`, `jdnToGregorian`, `isGregorianLeapYear`).
- [x] Реалізовано 13-місячний сонячний календар (13×28 днів + День Поза Часом, 13-й місяць `Protalen`).
- [x] Реалізовано словники локалізації `data/_/t.nan0`, `data/en/_/t.nan0`, `data/uk/_/t.nan0` (17 ключів).
- [x] `CalendarApp` працює через інжектований `@nan0web/db` та `I18nDb` без хардкоду локалі.
- [x] Усі юніт-тести, сценарні тести та контрактні тести (`release:spec`) проходять (Green).
- [x] Декларації типів `types/*.d.ts` збираються через `tsc` без помилок.
