---
status: done
version: "3.6.2"
locale: "uk"
---

# Release v3.6.2 — Fetch Cache Invalidation on `DB.set`, `saveFile`, `writeDocument`

## Причина
У `@nan0web/db` v3.6.1 `DBDoc.set()`, `saveFile()` та `writeDocument()` оновлювали `this.data` та `this.meta`, але не інвалідували `this._fetchCache`, `this._inheritanceCache` та `this._dirCache`. Через це повторний виклик `db.fetch(uri)` після `db.set(uri, newData)` повертав застарілий запис із `_fetchCache` (відтворено в `apps/llimo.v3` у `AiStrategyModel.test.js`).

## Target Files
- `[NEW]` `packages/db/releases/3/6/v3.6.2/task.md`
- `[NEW]` `packages/db/releases/3/6/v3.6.2/user.md`
- `[NEW]` `packages/db/releases/3/6/v3.6.2/task.spec.js`
- `[MODIFY]` `packages/db/src/DB/parts/DBDoc.js`
- `[MODIFY]` `packages/db/package.json`

## Definition of Done
- [x] `DBDoc.set(uri, data)` інвалідує `_fetchCache`, `_inheritanceCache` та `_dirCache` перед записом у `this.data`.
- [x] `DBDoc.setAll(entries)` забезпечує актуальність наступних `db.fetch()`.
- [x] `DBDoc.saveFile(uri, content)` інвалідує кеші для `uri` та `abs` перед записом у `this.data`.
- [x] `DBDoc.writeDocument(uri, chunk)` інвалідує кеші для `uri` перед записом у `this.data`.
- [x] `DBDoc.set()` не затирає щойно записані дані у `this.data` після інвалідації.
- [x] Версія `@nan0web/db` у `package.json` піднята до `3.6.2`.
- [x] Усі перевірки `release:spec` та `test:all` у `@nan0web/db` проходять.
