---
title: "Release v3.12.2: AgentsDocument Explicit Parent Boundary Warning"
status: ready
locale: uk
priority: medium
---

# Release v3.12.2: Явне попередження при виході `parent` за межі кореня (`AgentsDocument`)

## Мета
Коли `AgentsDocument` (`llimo3 agents` / `cnai agents`) зустрічає у frontmatter поле `parent: ../AGENTS.md`, яке вказує вище поточного кореня VFS (`this.$db`), він не повинен мовчки обривати ланцюжок без пояснення. Потрібно явно повідомляти користувача, що є посилання на батьківський `AGENTS.md` вище поточного рівня.

---

## Задачі

### 1. Виявлення виходу `parent` за межі поточного кореня VFS
- У `AgentsDocument.run()` перед зупинкою циклу перевіряти: якщо `this.cascade && parsed.parent`, але `this.$db.normalize(...)` обмежується коренем VFS або `loadDocumentAs('.txt', ...)` не може дістати батьківський файл вище `cwd` — зафіксувати це як явне обмеження межі.
- Вивести попередження через `yield show(msg, 'warn')` з локалізованим шаблоном у `AgentsDocument.UI`:
  - Наприклад: `Parent AGENTS.md ({parent}) is above the current working root. Move up to apply the full cascade.` / укр. еквівалент у словнику (`Перемістись на рівень вище для того, щоб застосувати батьківський {parent}`).
- Зафіксувати недосягнутий `parent` у `trace` (`trace.unresolvedParent` або `trace.warnings`), щоб це було видно і в `--raw` JSON-виводі.

---

## Target Files
- `[MODIFY] packages/cnai/src/domain/agents/AgentsDocument.js`
- `[NEW] packages/cnai/releases/3/12/v3.12.2/task.spec.js`

---

## Definition of Done
- [ ] При наявності `parent: ../AGENTS.md` за межами поточного `cwd` маунту `AgentsDocument` видає чітке `warn`-повідомлення з підказкою перейти на рівень вище.
- [ ] У `--raw` JSON-результаті (`trace`) зафіксовано інформацію про пропущений батьківський документ.
- [ ] Повідомлення винесене в `AgentsDocument.UI` без хардкоду.
- [ ] Контрактні тести `task.spec.js` і `pnpm --filter @nan0web/cnai run test:all` зелені.
