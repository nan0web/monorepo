# План дій: `@nan0web/cnai` + фіксація змін у монорепо

## Поточний стан (що вже зроблено)
- Історію git очищено від `apps/share.app/Users` (`filter-branch`, перетеговано 9 тегів, видалено `refs/original`, старі `stash`, `backup/pre-filter`, виконано `git gc`).
- Видалено зайві `next.md` і тимчасові артефакти, додано `next.md` та `**/next.md` у `.gitignore`.
- `apps/learn.app/` вже зафіксовано на гілці `feat/learn-app` (на `main` чисто).
- Пакет `@nan0web/cnai` витягнуто з `HEAD:packages/ai` у `packages/cnai/`, налаштовано `packages/cnai/package.json` (`@nan0web/cnai`), злінковано через `pnpm install`.
- У `packages/cnai/src/agents/AgentOrchestrator.js:25` виправлено `this.intent`.
- Тести `@nan0web/cnai`: **114 / 114 pass**.
- `@nan0web/ai`: `test:docs` (22 / 22) та `build` (`tsc`) pass.

---

## Частина 1: Усунення legacy-боргу в `packages/cnai` (до зеленого `nan0inspect`)

### Фаза 1 — Hygiene, Phase & Exports
- Додати відсутні файли: `CONTRIBUTING.md`, `.editorconfig`, `knip.json`, `play/main.js`, `data/_/t.nan0`, `src/domain/index.js`.
- Оновити `packages/cnai/package.json`: додати `typescript`, `c8`, `@nan0web/i18n`, скрипти `play`, `test:release`, `test:coverage`.

### Фаза 2 — Models & Domain (`Model-as-Schema`)
- **`BoundaryParser.js`**: перетворити на клас `Model` (з `t()` та `ModelError` у `apply()` замість `throw new Error(...)` на рядку 108), зберігши експорти `parseBoundaries` / `applyBoundaries` для зворотної сумісності.
- **Конструктори та JSDoc**: виправити `hardcoded_field_init` (`CnaiRefactorAgent.js`, `CheckIntent.js`, `Usage.js`, `VectorDB.js`), `missing_constructor`, `missing_constructor_field`, `missing_jsdoc_description`.
- **Доменна чистота**: прибрати прямі імпорти `node:fs` / `node:path` з доменних файлів (`AI.js`, `AiAppModel.js`, `ChatSession.js`, `CheckIntent.js`, `TaskIntent.js`, `VectorDB.js`, `WhisperEngine.js`, `batch.js`, `discovery.js`) — перевести на `this.$db` або порти в `src/ports/`.

### Фаза 3 — Verification & Final Gate
- `packages/cnai/src/domain/process/logic.story.js`: замінити плоский `test()` на `describe()` / `it()`.
- `packages/cnai/src/test/releases/1/4/v1.4.2/task.test.js`: замінити `DBFS` на In-Memory `@nan0web/db`.
- Перевірка:
  ```bash
  pnpm --filter @nan0web/cnai run test:all
  pnpm run inspect packages/cnai
  ```

---

## Частина 2: По-блокова фіксація на `main` (після готовності `cnai`)

1. `.gitignore`: `git add .gitignore && git commit -m "chore(git): ignore generated next.md files"`
2. `packages/cnai` + `packages/ai`: `git add -A packages/cnai packages/ai && git commit -m "refactor(cnai,ai): extract @nan0web/cnai and deprecate @nan0web/ai"`
3. `apps/share.app`: `git add -A apps/share.app && git commit -m "feat(share.app): add transcription/OCR services and clean up generated types"`
4. `packages/inspect` + `packages/i18n`: `git add -A packages/inspect packages/i18n && git commit -m "fix(inspect,i18n): update DomainAuditor, JsDomainAuditor, and I18nInspector"`
5. `packages/markdown/src`: `git add -A packages/markdown && git commit -m "fix(markdown): ..."` (перевірити `test:all`)
6. `packages/editor`, `packages/comment`, `packages/db-server`, `packages/db-fs`
7. `apps/communication.app`, `apps/nan0web.app`, `apps/release.app`, інші `apps/*`
8. `package.json` + `pnpm-lock.yaml`
9. `README.md` та `project.md` по пакетах (з винятком `':!packages/vlog/project.md'`)
10. Кореневі файли (`AGENTS.md`, `docs/`, `bin/`, `src/`, `types/`, `releases/`)

## Частина 3: Фінальний гейт і Push
1. `pnpm run release:spec && pnpm run test:all && pnpm run inspect`
2. Після явного підтвердження:
   ```bash
   git fetch origin
   git push --force-with-lease origin main feature/payload-cms
   git push origin '+refs/tags/v3.3.0' '+refs/tags/v3.4.0' '+refs/tags/v3.5.0' \
     '+refs/tags/@nan0web/csv0@3.6.0' '+refs/tags/@nan0web/db@3.6.0' \
     '+refs/tags/@nan0web/inspect@3.8.0' '+refs/tags/@nan0web/logos@3.4.0' \
     '+refs/tags/@nan0web/release@3.6.0' '+refs/tags/@nan0web/release@3.7.0'
   ```
   (та перевірити інші переписані теги через `git ls-remote --tags origin`).
