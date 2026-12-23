---
title: "Закрити залишок release-guard у nan.web"
domain: "src/nan.web"
status: "done"
created: "2026-12-23"
---

# Закрити залишок `release-guard` у `nan.web`

## Контекст
Після впровадження `bin/release-guard.js` та закриття паспортів для `packages/ui-cli` (`v3.5.5`) і `packages/cnai` (`v3.12.3`) у робочому дереві `src/nan.web` лишилися незакриті зміни у `src/` інших пакетів/додатків:

- `apps/communication.app`: `src/domain/ChatRepoModel.js`, `src/domain/CommunicationApp.js`, `src/domain/CommunicationApp.test.js` (не внесені в `releases/0/2/v0.2.0/task.md`)
- `apps/hosting.app`: `src/domain/commands/AppCommand.js` (не внесений у `releases/1/1/v1.1.0/task.md`)
- `apps/llimo.v3`: відсутні `user.md`, `task.spec.js` у `releases/3/5/v3.5.0/` та 10 файлів `src/` поза `Target Files`
- `apps/nan0web.app`: `src/domain/NaN0WebConfig.js`, `src/runner.js` (не внесені в `releases/3/3/v3.3.0/task.md`)
- `apps/release.app`: відсутній `task.spec.js` у `releases/0/3/v0.3.0/` та `src/domain/app/ReleaseApp.js` поза `Target Files`
- `packages/i18n`: `src/inspect/I18nInspector.js` (не внесений у `releases/3/4/v3.4.1/task.md`)

## Definition of Done
- [x] Для кожного з перелічених пакетів/додатків оформлено актуальний паспорт `releases/X/Y/vX.Y.Z/{task.md,user.md,task.spec.js}` або відкочено зайві зміни.
- [x] `pnpm --dir /Users/i/src/nan.web run release:guard` проходить з кодом `0`.
