# User Feedback & Metrics — `@nan0web/db-fs` v3.6.5

## Метрики Виконання
- **Старт:** 2026-12-22
- **Ітерації:** 2
- **Статус:** Done (release:spec 25/25, test 266/266, build exit 0)

## Лог рішень (Append-Only)
- Архітектор погодив винесення резолву розширення в `DBFSPath.location()` (`@nan0web/db-fs`), оскільки інші реалізації `DB` можуть не мати розширень файлів на диску.
- У `DBFSDoc.loadDocumentAs()` додано визначення `resolvedExt = ext || this.extname(path)` для збереження повної сумісності з авто-розширеннями `.nan0`/`.md`.
