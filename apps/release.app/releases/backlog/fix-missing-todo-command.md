---
title: "Виправити відсутній TodoCommand.js у ReleaseApp"
status: backlog
locale: uk
priority: high
---

# Задача: Відновити або прибрати `TodoCommand.js` у `apps/release.app`

## Проблема
При запуску `pnpm exec release seal --message="..."` з кореня монорепо виникає помилка:
```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/Users/i/src/nan.web/apps/release.app/src/domain/TodoCommand.js' imported from /Users/i/src/nan.web/apps/release.app/src/domain/app/ReleaseApp.js
```

## Цільові файли (орієнтовно)
- `apps/release.app/src/domain/app/ReleaseApp.js`
- `apps/release.app/src/domain/TodoCommand.js` (відновити або видалити імпорт/посилання)

## Критерій готовності
- `pnpm exec release seal --help` та `pnpm exec release seal --message="..."` виконуються без `ERR_MODULE_NOT_FOUND`.
