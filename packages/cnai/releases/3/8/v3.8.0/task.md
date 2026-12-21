---
version: "3.8.0"
package: "@nan0web/cnai"
locale: "uk"
status: "in_progress"
source: "../../backlog/workflows-sync.md"
---

# Реліз v3.8.0: Автоматична синхронізація воркфлоу та скілів у `cnai install` / `cnai update`

## Мета
Зробити `cnai install [--remote]` та `cnai update` єдиним штатним механізмом оновлення скілів для всіх середовищ (`@gemini`, `@cursor`, `@vscode`, `@claude`) із підтримкою локалей, автономної роботи та автоматичного видалення застарілих скілів.

## Target Files
- `[NEW] packages/cnai/releases/3/8/v3.8.0/task.md`
- `[NEW] packages/cnai/releases/3/8/v3.8.0/user.md`
- `[NEW] packages/cnai/releases/3/8/v3.8.0/task.spec.js`
- `[MODIFY] packages/cnai/src/domain/EditorDetector.js`
- `[MODIFY] packages/cnai/bin/nan0ai.js`
- `[NEW] packages/cnai/src/domain/SkillManifest.js`
- `[NEW] packages/cnai/src/domain/WorkflowSync.js`
- `[MODIFY] packages/cnai/src/domain/InstallApp.js`
- `[NEW] packages/cnai/src/domain/UpdateApp.js`
- `[MODIFY] packages/cnai/src/domain/AiAppModel.js`
- `[NEW] packages/cnai/bin/pack-workflows.js`
- `[MODIFY] packages/cnai/package.json`

## Definition of Done
- [x] **Мовна маршрутизація (`--lang`):** визначає локаль з `--lang`, `locale:` у `@ws/AGENTS.md`, `LANG` або fallback `'en'`; читає `docs/<locale>/workflows/*.md` з fallback на `en` для відсутніх файлів.
- [x] **Каскад джерел:** монорепо (`@ws/docs/<locale>/workflows`) → завантажений кеш (`assets/`) → вбудовані асети пакета (`@app/assets/workflows/<locale>`).
- [x] **Remote (`--remote` / `cnai update`):** завантажує свіжі воркфлоу з GitHub за URL із `package.json` (`repository`) без клонування монорепо у кеш `.nan0web/cnai/assets/` (або `~/.nan0web/cnai/assets/` при `--global`).
- [x] **Маніфест та очищення:** веде `manifest.jsonl` (список керованих скілів, локаль, хеш, дата); автоматично видаляє застарілі скіли за замовчуванням і зберігає їх при `--store-legacy`.
- [x] **Середовища (`@gemini`, `@cursor`, `@vscode`, `@claude`):** плоскі `*.md` у `skillsDir` кожного виявленого редактора, включно з `@claude/skills` та `@claude-local/skills`.
- [x] **Prepack пакування:** `prepack` скрипт збирає актуальний зріз `docs/<locale>/workflows/*.md` у `assets/workflows/<locale>/`.
- [x] **Верифікація:** `task.spec.js`, юніт-тести та `test:all` / `inspect` проходять без помилок.
