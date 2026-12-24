---
version: "3.6.6"
locale: "uk"
---

# Журнал ітерацій `@nan0web/db-fs` v3.6.6

## Ітерація 1
- **Запит:** Додати контрактний тест у `@nan0web/db-fs` для `saveDocument` → `loadDocument` (без розширення, `.nan0`) для `Array<[string, object]>` та `Array<object>` зі вкладеними об'єктами.
- **Дія:** Створено `src/DBFS.nan0-roundtrip.test.js` із порівнянням `DBFS` та in-memory `@nan0web/db`.
- **Результат:** `pnpm --filter @nan0web/db-fs run test:all` та `release:spec` пройдено успішно.
