---
title: "Відновити src/ для packages/calendar/ із наявних .d.ts типів"
domain: "src/nan.web/packages/calendar"
status: "todo"
created: "2026-12-24"
---

# Відновити `src/` для `packages/calendar/` із наявних `.d.ts` типів

## Контекст
У `packages/calendar/` зараз відсутні `src/` та `package.json`, наявні лише `node_modules/` і готові TypeScript-декларації в `types/`:

- `types/index.d.ts` — реекспорти `CalendarApp`, `Calendar13`, `GregorianDate`, `MayaDate`, `gregorianToJdn`, `jdnToGregorian`, `isGregorianLeapYear`
- `types/jdn.d.ts` — чиста цілочисельна арифметика JDN (`isGregorianLeapYear`, `gregorianToJdn`, `jdnToGregorian`) без `Date`/`Intl`
- `types/domain/index.d.ts` — реекспорти доменних моделей
- `types/domain/Calendar13.d.ts` — `Calendar13 extends Model` (13×28 днів + 1–2 Дні Поза Часом, початок року 21 березня; `fromJdn`, `fromGregorian`, `toJdn`, `toGregorian`, `toMaya`, `format(t)`)
- `types/domain/GregorianDate.d.ts` — `GregorianDate extends Model` (`isLeapYear`, `parse`, `fromJdn`, `toJdn`, `toCalendar13`, `toMaya`)
- `types/domain/MayaDate.d.ts` — `MayaDate extends Model` (Tzolkin 260 + Haab 365 + Long Count, GMT `584283`; `EPOCH_JDN`, `TZOLKIN_DAYS`, `HAAB_MONTHS`, `fromJdn`, `fromGregorian`)
- `types/CalendarApp.d.ts` — `CalendarApp extends ModelAsApp` (`alias`, `UI`, `date`, `locale: 'uk' | 'en'`, `_resolveT`, `run` генератор інтенцій OLMUI)

Пов'язана згадка в беклозі: `releases/backlog/communication-plan.md` (маршрутизація структурованих блоків у `packages/calendar/`).

## Обмеження та Інваріанти
- Дотримуватись `Model-as-Schema` / `ModelAsApp` (без ES Class Fields — ініціалізація через `super(data, options)`).
- Локалізація `format(t)` та `_resolveT()` — через `@nan0web/i18n` (`I18nDb` / `t()`), без хардкоду перекладів у коді.
- TDD-підхід: спершу контрактні та сценарні тести (`*.test.js` / `*.story.js`) на In-Memory `@nan0web/db`.
- Уникати `Date` та `Intl` у `src/jdn.js`.

## Definition of Done
- [ ] Створено `packages/calendar/package.json` (та конфіг перевірок/експортів за стандартом монорепо).
- [ ] Реалізовано всі модулі `src/` у точній відповідності до наявних `.d.ts`:
  - `src/index.js`
  - `src/jdn.js`
  - `src/domain/index.js`
  - `src/domain/Calendar13.js`
  - `src/domain/GregorianDate.js`
  - `src/domain/MayaDate.js`
  - `src/CalendarApp.js`
- [ ] Наявні юніт- та OLMUI-сценарні тести (включно з високосними роками, Днями Поза Часом та граничними датами Maya GMT `584283`).
- [ ] `pnpm --filter @nan0web/calendar run test:all` (або еквівалентний скрипт пакету) та `nan0inspect` проходять без помилок.
- [ ] `types/` після регенерації сумісні з початковими контрактами.
