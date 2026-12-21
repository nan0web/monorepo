---
version: "3.11.0"
package: "@nan0web/cnai"
locale: "uk"
---

# Журнал рішень Архітектора (`v3.11.0`)

## Ітерація 0 — Ініціалізація
- Взято в роботу `packages/cnai/releases/3/11/v3.11.0/task.md`: підключення `FractalIndexer`, `CnaiSearchAgent`, `Projection`, `CallGraphIndex` до CLI (`cnai index`, `cnai search`, `cnai refs`) та додавання перевірки цілісності посилань у Markdown (`@nan0web/markdown`).
- Погоджено використання read-only субагентів `Gemini Helium` (Low/Medium) для збору фактажу.
- Задекларовано `targetFiles`: `package.json`, `releases/3/11/v3.11.0/{user.md,task.spec.js}`, `src/domain/{glob.js,MarkdownLinkChecker.js,RefsIntent.js,FractalIndexer.js,IndexWorkspaceApp.js,CnaiSearchAgent.js,SearchSourcesIntent.js,AiAppModel.js,index.js}`, `src/index.js`, `data/_/t.nan0`.

## Ітерація 1 — Контрактні тести (TDD Red) та імплементація
- Додано `"@nan0web/markdown": "workspace:*"` до `packages/cnai/package.json`.
- Формується `releases/3/11/v3.11.0/task.spec.js` на In-Memory `@nan0web/db`.
- Підтверджено TDD Red (`ERR_MODULE_NOT_FOUND: RefsIntent.js`), реалізовано `glob.js`, `MarkdownLinkChecker.js`, `RefsIntent.js`, оновлено `FractalIndexer.js`, `IndexWorkspaceApp.js`, `CnaiSearchAgent.js`, `SearchSourcesIntent.js`, `AiAppModel.js`, `src/domain/index.js`, `src/index.js`, `data/_/t.nan0`.
- `pnpm --filter @nan0web/cnai run release:spec` — 34 pass, 0 fail.

## Ітерація 2 — Зауваження Архітектора (паралельна валідація)
- Зауваження: «чому для тестів і валідації тИ не використовуєш субагентів?»
- Рішення: запущено паралельний аудит двома read-only субагентами `Gemini Helium` (`Architecture & Anti-Pattern Auditor` — Medium, `DoD & Spec Verifier` — Low) одночасно з прогоном `test:all` та `inspect`.
- Результат аудиторів:
  - `Architecture & Anti-Pattern Auditor`: додано `"Search Sources"` у `data/_/t.nan0`, розбито методи > 40 рядків у `FractalIndexer.js`, `SearchSourcesIntent.js`, `RefsIntent.js`.
  - `DoD & Spec Verifier`: додано тест `inbound` посилань через `RefsIntent` у `releases/3/11/v3.11.0/task.spec.js`.
- Розширено `targetFiles`: `src/test/releases/1/4/v1.4.1/index-full.story.js`, `src/test/releases/1/4/v1.4.1/search.story.js`, `knip.json`.

## Ітерація 3 — Зауваження Архітектора (делегування запуску тестів)
- Зауваження: «а чому в третій раз не користуєшся субагентами для тестів?»
- Рішення: фінальний прогін `lint:fix`, `release:spec`, `test:all`, `inspect`, `git status`/`diff` делеговано субагенту `self` (`Test & Validation Runner`, `Gemini Helium Low`) для ізоляції логів від основного контексту.
- Підсумкові результати перевірки (виконано субагентом `Test & Validation Runner`):
  - `lint:fix`: exit `0` (усі файли `unchanged`)
  - `release:spec`: exit `0` (`35 pass / 0 fail`)
  - `test:all`: exit `0` (`test`: `114/0`, `test:stories`: `33/0`, `test:docs`: `22/0`, `build`: OK, `lint`: OK, `knip --production`: `Excellent, Knip found no issues.`)
  - `inspect` (`nan0inspect`): exit `0` (`glob.js`, `MarkdownLinkChecker.js` — чисто; у `FractalIndexer.js`, `RefsIntent.js`, `SearchSourcesIntent.js` архітектурних/domain/hygiene зауважень немає, лише попередній пакетний `i18n Standard Audit` через відсутність `data/_/langs` та `en`-ключів).
  - Примітка: у `git diff` також присутні перегенеровані `types/**/*.d.ts` від `tsc` (`npm run build`).
