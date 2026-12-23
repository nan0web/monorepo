# Release v3.6.4 — User Log

## 2026-12-23
- Fixed `DBBase.createRootUp()` relative delta computation so `foundDir = '/root'` and `target = '/root/a/b'` produce `found.root === 'a/b'`.
- Verified `DBFetch.fetchMerged()` handles non-cloneable documents (e.g. parsed Markdown AST with functions) without throwing `DataCloneError`.
- Added `task.spec.js` contract tests for `v3.6.4` and aligned `task.md` `Target Files` paths relative to `packages/db/`.
- Verified green checks:
  - `pnpm --filter @nan0web/db run release:spec` (30/30 pass)
  - `pnpm --filter @nan0web/db run test` (586/586 pass)
  - `pnpm --filter @nan0web/nan0web.app run test:all` (exit code 0)
