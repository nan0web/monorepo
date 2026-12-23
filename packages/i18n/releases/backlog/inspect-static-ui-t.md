---
title: "Інспектор перевірки використання static UI у всіх викликах t(...)"
domain: "src/nan.web/packages/i18n"
status: "todo"
created: "2026-12-24"
---

# Інспектор перевірки використання `static UI` у всіх викликах `t(...)`

## Контекст
Під час відновлення `packages/calendar/src/domain/Calendar13.js` було виявлено прогалину:
`nan0inspect` перевіряє наявність словника `data/_/t.nan0` для `ModelAsApp / static UI`, але **не ловить** виклики `t('some.literal')` із рядковими літералами в обхід `static UI = { ... }`.

## Мета
Додати в `@nan0web/i18n` інспектор (та під'єднати його в цикл CoCoDev / `nan0inspect`), який перевіряє:
- що виклики `t(...)` у класах `Model` / `ModelAsApp` посилаються на ключі зі статичного поля `static UI = { ... }`;
- що всі ключі `static UI` присутні у словниках `data/_/t.nan0`, `data/uk/_/t.nan0`, `data/en/_/t.nan0`.

## Definition of Done
- [ ] Додано перевірку AST/сканер на літеральні виклики `t('...')` поза `static UI` у `@nan0web/i18n`.
- [ ] Покрито юніт-тестами (позитивний кейс через `Model.UI.key` та негативний кейс через сирий рядок).
- [ ] Інспектор під'єднано в `test:all` / `nan0inspect` для CoCoDev-циклу.
