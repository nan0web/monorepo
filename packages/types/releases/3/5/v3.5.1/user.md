---
version: "3.5.1"
locale: "uk"
---

# Журнал ітерацій `@nan0web/types` v3.5.1

## Ітерація 1
- **Запит:** Виправити порушення round-trip інваріанта `saveDocument` → `loadDocument` (`.nan0`) для масивів зі складними елементами.
- **Дія:** Оновлено `NaN0.addArrayItemToNode()` для об'єктів із `isSubComplex && rest.length > 0` та додано регресійний тест у `NaN0.test.js`.
- **Результат:** `pnpm --filter @nan0web/types run test:all` та `release:spec` пройдено успішно.
