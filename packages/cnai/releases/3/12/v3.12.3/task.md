---
version: "3.12.3"
status: "done"
locale: "uk"
---

# Реліз `@nan0web/cnai` v3.12.3

## Мета
Розширити `WorkflowSync` для синхронізації вкладеного дерева скілів (`cocodev/SKILL.md` + `01-intent/README.md … 07-sync/README.md`).

## Definition of Done
- [x] `WorkflowSync`: підтримує рекурсивну синхронізацію вкладених директорій скілів.
- [x] Покрито тестами у `src/domain/agents/WorkflowSync.test.js` та `task.spec.js`.

## Target Files
- `[NEW]` `releases/3/12/v3.12.3/{task.md,user.md,task.spec.js}`
- `[MODIFY]` `src/domain/agents/WorkflowSync.js`
- `[NEW]` `src/domain/agents/WorkflowSync.test.js`
