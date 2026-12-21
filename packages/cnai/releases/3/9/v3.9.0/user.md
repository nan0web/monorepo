---
version: "3.9.0"
package: "@nan0web/cnai"
locale: "uk"
status: "completed"
---

# Журнал релізу v3.9.0 (`user.md`)

## Ітерація 1 — 2026-12-20
- Проведено каскадне ознайомлення з правилами (`AGENTS.md` $L_2 \to L_1 \to L_0$, `architechnomag.md`, `packages/AGENTS.md`) та API `@nan0web/cnai` / `@nan0web/ui-cli`.
- Створено контрактний тест [task.spec.js](./task.spec.js) (TDD Red: `ERR_MODULE_NOT_FOUND: ModelsModel.js`).
- Виправлено `bin/nan0ai.js` для динамічного визначення `appName` (`cnai` або `nan0ai`).
- Оновлено `AiAppModel.js`: використано `this._.appName` у помилці невідомої команди та підключено `ModelsModel` до `command.options`.
- Реалізовано `ModelsModel.js` (Model-as-Schema v2, `alias = 'models'`) з підтримкою `--filter` (glob + оператори), `--format` (`table`, `compact`, `tsv`, `json`), `--no-header`, `--no-cache` та чистого pipe-виводу.
- Уточнено очікуваний порядок `localeCompare` у `task.spec.js` (`meta-llama/...` перед `Qwen/...`).
