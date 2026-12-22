# User Feedback & Metrics — `@nan0web/llimo.v3` v3.4.1

## Метрики Виконання
- **Старт:** 2026-12-22
- **Ітерації:** 4
- **Статус:** Done (release:spec 26/26, test 76/76, test:stories 3/3, build exit 0)

## Лог рішень (Append-Only)
- Архітектор: дослідити `response.md` з `b09ed698`, перевірити шлях `llimo3`, додати прогрес перед формуванням промпта і виправити парсинг inline boundary.
- Рішення: `StrictBoundaryInterpreter` розширено на дефіси/діапазони у inline boundary та відновлення `---boundary---\n@cmd args\n---boundary---`.
- Архітектор: задано точні тексти прогресу (`Packing messages...`, `Refreshing models info...` з інтервалом 12 год, `Packing system instructions...`) та чистий UI (`stderr` для прогресів, `stdout` для фінальних рядків, без дублювання LLM-інструкції `Re-emit...`).
- Архітектор: при `llimo3 --continue` після `@validate`-only відповіді сесія не повинна падати в `? Initial input prompt or path to file ›`, а має перевідправляти `prompt.md`.
