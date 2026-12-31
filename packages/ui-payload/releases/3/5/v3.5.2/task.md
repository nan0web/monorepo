---
version: 3.5.2
type: patch
status: completed
locale: uk
createdAt: 2026-12-31T11:57:00+02:00
package: "@nan0web/ui-payload"
sourceRelease: "industrialbank/cms@v3.8.0"
---

# 🛠 Реліз v3.5.2 — Залежність `@nan0web/ui` та канонічний імпорт `CodeTemplate`

## 🔍 Контекст та Корінна Причина

Під час запуску `pnpm --filter @industrialbank/cms run release:spec` тест `releases/3/4/v3.4.0/task.spec.js` падав із помилкою:

```text
node_modules/.pnpm/@nan0web+ui-payload@3.5.1_.../node_modules/@nan0web/ui-payload/src/templates/PayloadCollectionTemplate.js:1
import { CodeTemplate } from '@nan0web/ui'
         ^^^^^^^^^^^^
SyntaxError: The requested module '@nan0web/ui' does not provide an export named 'CodeTemplate'
```

**Дві причини:**
1. `@nan0web/ui-payload@3.5.1` **не оголошує `@nan0web/ui`** у `dependencies` (`package.json`), хоча використовує його в `src/templates/PayloadCollectionTemplate.js`, `src/domain/SeedModel.js` та `src/domain/PayloadApp.js`. Через це в зовнішніх проєктах (`industrialbank`) pnpm резолвить hoisted `@nan0web/ui@3.1.0` (де `CodeTemplate` ще відсутній) замість `@nan0web/ui@3.5.0+`.
2. `PayloadCollectionTemplate.js` імпортує `CodeTemplate` із кореня `'@nan0web/ui'`, тоді як канонічний експорт у `@nan0web/ui@3.5.0` знаходиться в `'@nan0web/ui/domain'` (аналогічно `ModelAsApp` у `src/domain/PayloadApp.js`).

## 🎯 Scope — Задачі Релізу

- [x] **0. Перевірити експорти `@nan0web/ui@3.5.0`:** підтверджено, що `CodeTemplate` і `ModelAsApp` експортуються з `@nan0web/ui/domain`, а `ResultIntent` — з `@nan0web/ui/core`.
- [x] **1. Оголосити залежність у `package.json`:** додати `"@nan0web/ui": "workspace:*"` у `dependencies` `@nan0web/ui-payload`.
- [x] **2. Виправити імпорт `CodeTemplate`:** у `src/templates/PayloadCollectionTemplate.js` замінити `import { CodeTemplate } from '@nan0web/ui'` на `import { CodeTemplate } from '@nan0web/ui/domain'`, а JSDoc `ResultIntent` — на `'@nan0web/ui/core'`.
- [x] **3. Оновити решту імпортів `@nan0web/ui`:**
  - `src/domain/PayloadApp.js` — `ModelAsApp` і `ModelAsAppOptions` → `'@nan0web/ui/domain'`.
  - `src/domain/SeedModel.js` — JSDoc `ModelAsAppOptions` → `'@nan0web/ui/domain'`.
  - `src/test/releases/3/4/v3.4.4/task.test.js` та `releases/3/4/v3.4.4/task.spec.js` — `CodeTemplate` → `'@nan0web/ui/domain'`.
- [x] **4. TDD-контракт (Red → Green):** додати тест у `releases/3/5/v3.5.2/task.spec.js`.
- [x] **5. Верифікація:** `test:all` та `inspect` у `@nan0web/ui-payload`, підняти версію до `3.5.2`.

## Target Files

- `[NEW]` `releases/3/5/v3.5.2/task.md`
- `[NEW]` `releases/3/5/v3.5.2/task.spec.js`
- `[NEW]` `releases/3/5/v3.5.2/user.md`
- `[DELETE]` `releases/backlog/request-ui-payload-v3.5.2.md`
- `[MODIFY]` `package.json`
- `[MODIFY]` `src/templates/PayloadCollectionTemplate.js`
- `[MODIFY]` `src/domain/PayloadApp.js`
- `[MODIFY]` `src/domain/SeedModel.js`
- `[MODIFY]` `src/test/releases/3/4/v3.4.4/task.test.js`
- `[MODIFY]` `releases/3/4/v3.4.4/task.spec.js`
- `[MODIFY]` `types/domain/PayloadApp.d.ts`
- `[MODIFY]` `types/domain/SeedModel.d.ts`
- `[MODIFY]` `types/templates/PayloadCollectionTemplate.d.ts`

## 🔁 Зворотний зв'язок для `industrialbank/cms`

Після публікації `@nan0web/ui-payload@3.5.2`:
1. Оновити `"@nan0web/ui-payload": "^3.5.2"` у `industrialbank/cms/package.json` (`pnpm install`).
2. Видалити тимчасові `resolve`/`load`-перехопники для `PayloadCollectionTemplate.js` із `industrialbank/cms/bin/css-loader.js`.
3. Переконатися, що `pnpm --filter @industrialbank/cms run release:spec` проходить **180/180** без хуків.
