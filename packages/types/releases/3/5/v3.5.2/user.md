---
version: "3.5.2"
locale: "uk"
---

# Журнал ітерацій `@nan0web/types` v3.5.2

## Ітерація 1
- **Запит:** Реалізувати `releases/backlog/fix-quoted-key.md` — виправити парсинг ключів у лапках із `: `.
- **Дія:** Додано `NaN0.parseKeyValue(content)` і юніт-тести у `NaN0.test.js` за TDD (Red → Green).
- **Результат:** `pnpm --filter @nan0web/types run test:all` пройдено успішно.

## Ітерація 2
- **Зауваження Архітектора:**
  1. Додати екранування/лапки для таких ключів у `NaN0.stringify` (round-trip) та підготувати реліз.
  2. Створити паспорт релізу замість беклог-документа (`+ release passport? - backlog document`).
  3. Декомпозувати `NaN0.js` (935 LOC) і `NaN0.test.js` (545 LOC), оскільки обидва перевищують 300 LOC.
- **Рішення:** Перенесено задачу з `releases/backlog/fix-quoted-key.md` у `releases/3/5/v3.5.2/`, додано `NaN0.formatKey()` для round-trip, розбито `NaN0.js` і `NaN0.test.js` на модулі $\le 300$ рядків.
