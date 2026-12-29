---
version: "3.6.0"
locale: "uk"
---

# Журнал ітерацій `@nan0web/llimo.v3` v3.6.0

## Ітерація 1 — 2026-12-24
- Запит Архітектора: «Давай тепер реалізуємо версію 3.6.0, запускай режисера.»
- Виконано паралельну розвідку через `CoCoDev Orchestrator` (`research` субагенти):
  - `SearchCommand.js`: використовує deprecated `@nan0web/ai`, читає неіснуючі поля `r.file`/`r.score` замість `Projection` (`source`, `slice`, `totalTokens`, `content`), передає `json: true` й мовчки ковтає помилки, FS fallback не захищений від обходу `~`.
  - `WorkflowCommand.js`: не нормалізує префікс/розширення імені файлу, має розсинхрон `this.chat?.locale || this.chat?.lang || 'uk'` і не передає локаль у `loadWorkflow()`.
  - Склейка `---boundary------boundary:`: `StrictBoundaryInterpreter.parse()` ремонтує склейку лише в локальній змінній, а сирий `tempAnswer` зберігається і виводиться в `ChatHistoryCommands.js`; також `agentCommandOutputs.join('\n---\n')` вставляє зайвий `---`.
  - `@title`: `system.md` формулює правило м'яко та конфліктує з правилом «emit ONLY read cmd + @validate»; у `SessionStreamLoop.js` заголовок виводиться лише після `processFileChanges` через plain `show(title, 'info')` без кольору.
  - `stdout`/`stderr`: у `llimo.v3` відсутня утиліта `head + tail` обрізання.
- Зафіксовано `targetFiles` та підготовлено контрактні тести TDD Red (`task.spec.js`).

## Ітерація 2 — Верифікація (2026-12-24)
- Виконано повний цикл `CoCoDev Orchestrator`:
  - `SessionStreamLoop.js` оптимізовано (`emitTitleIfNew()`), дотримано ліміт `<= 300 LOC`.
  - `SearchCommand.js` очищено від `import('node:os')` у домені (`homeDir` береться з `_`).
  - `task.spec.js` оновлено під `drainGenerator()` для перевірки `return`-значень async generator.
- Фінальний верифікаційний гейт (0 помилок, 0 попереджень):
  - `pnpm --filter @nan0web/llimo.v3 run release:spec` — `77/77 pass` (19 suites, `v3.6.0`: `7/7`).
  - `pnpm --filter @nan0web/llimo.v3 run test:all` — `118/118` unit, `3/3` stories, `tsc` build OK.
  - `pnpm --filter @nan0web/llimo.v3 run inspect` — `Domain/UI separation: OK`.
  - `pnpm run release:guard -- apps/llimo.v3` — passed (6 guarded src files).
- Статус релізу: `ready`.
