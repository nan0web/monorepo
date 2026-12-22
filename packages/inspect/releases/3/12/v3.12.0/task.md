---
version: "3.12.0"
package: "@nan0web/inspect"
locale: "uk"
status: "completed"
---

# Реліз v3.12.0: Легкий AST Call Graph (`CallGraphIndex`)

## Мета
Реалізувати детермінований індекс `import`/`export` та викликів/посилань символів (`findReferences`) на базі поодинокого `ts.createSourceFile` без важкого `ts.createProgram` (з ігноруванням `node_modules` і потоковим звільненням AST), щоб споживати його у `@nan0web/cnai` та інших пакетах.

## Target Files
- `[NEW] packages/inspect/releases/3/12/v3.12.0/task.md`
- `[NEW] packages/inspect/releases/3/12/v3.12.0/user.md`
- `[NEW] packages/inspect/releases/3/12/v3.12.0/task.spec.js`
- `[NEW] packages/inspect/src/domain/ast/CallGraphIndex.js`
- `[MODIFY] packages/inspect/package.json` (додати експорт `./domain/ast/CallGraphIndex`)

## Definition of Done
- [x] **Модель `CallGraphIndex`:** Реалізовано `CallGraphIndex extends Model` у `packages/inspect/src/domain/ast/CallGraphIndex.js` з методами `extractFile(relPath, content)`, `buildIndex(files)` та `findReferences(symbolName)`.
- [x] **Легкий AST-парсинг:** Використовується лише поодинокий `ts.createSourceFile` без `ts.createProgram`, із потоковим звільненням AST після обробки кожного файлу.
- [x] **Фільтрація сміття:** `node_modules`, `.git`, `dist`, `coverage` ігноруються.
- [x] **Експорт пакета:** `./domain/ast/CallGraphIndex` додано до `exports` у `packages/inspect/package.json` з `.d.ts` контрактом.
- [x] **Верифікація:** `v3.12.0/task.spec.js` (7/7), `test`, `test:stories`, `test:release`, `test:docs`, `build`, `lint`, `release:validate` проходять без помилок. (У загальному `release:spec` зафіксовано 7 існуючих до змін падінь у старих спеках `v1.0.0`, `v3.9.0`, `v3.9.1`.)
