---
title: "Залишки гігієни packages/cnai/src/domain/ (динамічні імпорти node:fs)"
status: backlog
locale: uk
priority: low
---

# Залишки гігієни `@nan0web/cnai`

> Більшість пунктів виконано (екстракція `@nan0web/cnai`, `CONTRIBUTING.md`, `.editorconfig`, `knip.json`, `play/main.js`, `data/_/t.nan0`, `src/domain/index.js`, рефакторинг `BoundaryParser` на `extends Model`, категоризація `domain/` у `v3.12.0`).

## Залишилось

- [ ] Прибрати 3 динамічні імпорти `node:fs` / `node:fs/promises` із доменних файлів (перевести на `this.$db` або порти):
  - `packages/cnai/src/domain/apps/IndexWorkspaceApp.js:382`
  - `packages/cnai/src/domain/apps/StoreApp.js:202`
  - `packages/cnai/src/domain/intents/CheckIntent.js:267`
- [ ] Перевірити фінальний гейт:
  ```bash
  pnpm --filter @nan0web/cnai run test:all
  pnpm run inspect packages/cnai
  ```
