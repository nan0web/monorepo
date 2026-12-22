---
version: "3.12.0"
package: "@nan0web/inspect"
locale: "uk"
---

# Журнал рішень Архітектора (`v3.12.0`)

## Ітерація 0 — Ініціалізація
- Створено паспорт релізу як парний до `@nan0web/cnai@3.10.0` (`context-projection-and-caching.md`).
- Зафіксовано використання `ts.createSourceFile` (як у `FastApiDiscovery.js`) без `ts.createProgram` та без нових зовнішніх залежностей.

## Ітерація 1 — Реалізація (TDD)
- Створено контрактний тест `task.spec.js` (TDD Red → Green, 7/7 pass).
- Реалізовано `CallGraphIndex extends Model` у `src/domain/ast/CallGraphIndex.js` з методами `shouldIgnore`, `extractFile`, `buildIndex`, `findReferences` та потоковим звільненням `sourceFile`.
- Додано експорт `./domain/ast/CallGraphIndex` у `packages/inspect/package.json` з `.d.ts` контрактом (`types/domain/ast/CallGraphIndex.d.ts`).
- Пройдено `test`, `test:stories`, `test:release`, `test:docs`, `build`, `lint`, `release:validate`. Зафіксовано, що в `release:spec` залишилися не пов'язані зі зміною падіння в `v1.0.0`, `v3.9.0`, `v3.9.1`.

## Ітерація 2 — Полірування за `nan0inspect`
- Додано JSDoc-описи після `@type` для `this._files` та `this._refs` у `src/domain/ast/CallGraphIndex.js`, щоб прибрати зауваження `JsDomainAuditor`.
- Замінено `console.log(alpha)` у тестовій фікстурі `releases/3/12/v3.12.0/task.spec.js` на `export function run() { return alpha }`, щоб прибрати false-positive `Hygiene Leak` у `OLMUI Intent Hygiene Audit`.
- Повторно верифіковано `build`, `lint`, `test`, `test:stories`, `test:release`, `test:docs`, `release:validate`, `v3.12.0/task.spec.js` та `inspect`.
