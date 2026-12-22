# User Feedback & Metrics — `@nan0web/db-fs` v3.6.5

## Метрики Виконання
- **Старт:** 2026-12-22
- **Ітерації:** 3
- **Статус:** Done (release:spec 26/26, test 267/267, fail 0, skipped 6)

## Лог рішень (Append-Only)
- Архітектор погодив винесення резолву розширення в `DBFSPath.location()` (`@nan0web/db-fs`), оскільки інші реалізації `DB` можуть не мати розширень файлів на диску.
- У `DBFSDoc.loadDocumentAs()` додано визначення `resolvedExt = ext || this.extname(path)` для збереження повної сумісності з авто-розширеннями `.nan0`/`.md`.
- У `DBFSPath.isPhysical()` уточнено межу порівняння `resolvedCwd` (`p === resolvedCwd || p.startsWith(resolvedCwd + '/')`) та обмежено перевірку існуючих предків глибиною `>= 2` або префіксом `/tmp`, щоб віртуальні `subUri` на кшталт `/bin/check-package.sh` не вважалися хостовими шляхами `/bin/*`.
