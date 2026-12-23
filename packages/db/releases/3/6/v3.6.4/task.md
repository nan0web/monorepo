# Release v3.6.4 — Patch: `fetchMerged` Clone Guard & `createRootUp` Delta

## Intent
Fix two bugs surfaced by `@nan0web/nan0web.app` SSR tests and `@nan0web/db` release specs:
1. `DBFetch.fetchMerged()` throws `DOMException [DataCloneError]` when caching non-cloneable documents (such as parsed Markdown AST containing serializer functions).
2. `DBBase.createRootUp()` returns `found.root === '/root/a/b'` instead of the relative delta `'a/b'` when `foundDir === '/root'` and `target === '/root/a/b'`.

## Target Files
- `[MODIFY]` `packages/db/src/DB/parts/DBFetch.js` (done — `try/catch` around `structuredClone(result)`)
- `[MODIFY]` `packages/db/src/DB/parts/DBBase.js` (done — normalized `foundDir`/`target` as directories with trailing `/` before calling `relative()`)
- `[MODIFY]` `packages/db/releases/3/6/v3.6.1/task.spec.js` (done — English descriptions + `DataCloneError` regression test)
- `[MODIFY]` `packages/db/releases/3/6/v3.6.3/task.spec.js` (done — fixed `DB` import path)
- `[NEW]` `packages/db/src/test/releases/3/6/v3.6.3/task.test.js` (done — migrated `v3.6.3` regression test)

## Definition of Done
- [x] `DBFetch.fetchMerged()` does not throw `DataCloneError` for documents containing functions.
- [x] `v3.6.1/task.spec.js` test descriptions are in English.
- [x] `v3.6.3/task.spec.js` import path fixed and regression test added under `src/test/releases/3/6/v3.6.3/task.test.js`.
- [x] `DBBase.createRootUp()` returns `found.root === 'a/b'` for `foundDir = '/root'`, `target = '/root/a/b'`.
- [x] `pnpm --filter @nan0web/db run release:spec` passes 100%.
- [x] `pnpm --filter @nan0web/db run test` passes 100%.
- [x] `pnpm --filter @nan0web/nan0web.app run test:all` passes 100%.
