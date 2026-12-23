# `cnai install`: підтримка каскаду `AGENTS.md` для сторонніх CLI (Vibe / Codex)

> Статус: **Backlog** (відкладено, пріоритет на власному харнесі `llimo.v3`).
> Перенесено з `packages/cnai/next.md` (пункт інтеграції з `llimo.v3` та Hetzner Inference API вже реалізовано у `v3.12.0` / `v3.12.1`).

## 🎯 Контекст та Вимоги

1. **Vibe (`.vibe/instructions.md`):**
   - Генерувати `instructions.md` з інструкцією рекурсивного читання `AGENTS.md` до кореня (`../AGENTS.md`).
   - Вибір місця встановлення — через параметр (`--global` → `@vibe/instructions.md` у `~/.vibe/instructions.md`, інакше локально → `@vibe-local/instructions.md` у `.vibe/instructions.md`), аналогічно до `skills`.
2. **Codex та інші CLI-агенти:**
   - Дублювати тригер каскадного читання `AGENTS.md` у простому тексті (не лише у YAML `frontmatter`), щоб CLI-агенти бачили його з першого токена.
   - Уточнити канонічний цільовий шлях для Codex (наприклад, `~/.codex/AGENTS.md`) та по можливості звести всі редактори/CLI до єдиного джерела істини (symlink або посилання на один канонічний файл правила).

## 📁 Орієнтовні `targetFiles`

- `packages/cnai/bin/nan0ai.js` (маунти `@vibe`, `@vibe-local`, `@codex`, `@codex-local`)
- `packages/cnai/src/domain/utils/EditorDetector.js` (дефініції `vibe`, `codex` у `EDITORS`)
- `packages/cnai/src/domain/apps/InstallApp.js` (`localRuleUri` + `globalRuleUri` залежно від `--global`, plain-text тригер)
- `packages/cnai/src/domain/apps/InstallApp.test.js`
