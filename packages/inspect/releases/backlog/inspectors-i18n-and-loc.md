# Вдосконалення інспекторів (`@nan0web/inspect` + `@nan0web/i18n`)

## Цілі
1. **I18nInspector за замовчуванням**: інтегрувати `I18nInspector` (`@nan0web/i18n/inspect`) у базовий прогін `nan0inspect` (`packages/inspect`).
2. **Виявлення нелокалізованих інтенцій**: розширити `extract` у `@nan0web/i18n`, щоб відловлювати сирі рядки в `yield progress(...)`, `yield show(...)`, `yield log(...)`, `yield ask(...)`, `result({ message: ... })`.
3. **Ліміт розміру файлів домену (`> 300 LOC`)**: додати перевірку розміру файлів у `JsDomainAuditor` (`src/domain/*.js`).
4. **Чесний статус `OLMUI Intent Hygiene Audit`**: зважувати знайдені `Hygiene Leak` (`console.log` / `console.error`) у `bin/` та `README.md.js` як `Warning` або `Fail` у підсумковій таблиці (замість `OK`).
