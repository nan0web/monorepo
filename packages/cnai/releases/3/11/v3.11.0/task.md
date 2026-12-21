# Release v3.11.0: Fractal Search & Reference Integrity CLI (`cnai search`, `cnai index`, `cnai refs`)

## Мета
Підключити доменний функціонал `v3.10.0` (`FractalIndexer`, `CnaiSearchAgent`, `Projection`, `CallGraphIndex`) до консольного додатку `cnai` / `nan0ai` та додати перевірку цілісності посилань у Markdown-файлах.

## Контекст та архітектурні рішення
- `cnai index` індексує всі рівні за замовчуванням (`tier: 'all'` — `L0`, `L1`, `L2`) через `FractalIndexer`.
- `cnai search` використовує `CnaiSearchAgent` + `FractalIndexer` і підтримує `--tier L0|L1|L2|all` та `--json` з контрактом `Projection[]`.
- Нова команда `cnai refs <target>` поєднує:
  - AST-граф JS/TS (`CallGraphIndex` з `@nan0web/inspect`);
  - граф відносних посилань у Markdown (`@nan0web/markdown` + `db.statDocument`) для виявлення битих посилань та узгодженості при перенесенні файлів;
  - параметр `--include <glob>` (наприклад, `**/AGENTS.md` або `**/*.md`) для фільтрації файлів перевірки/індексації.

## Definition of Done (DoD)
1. **Контрактні тести (`task.spec.js`)**: описано сценарії для `cnai index --tier`, `cnai search --tier` (`Projection[]`), та `cnai refs` (JS/TS + Markdown + `--include`), пройдено цикл TDD Red → Green.
2. **`cnai index` (`IndexWorkspaceApp`)**: активовано `FractalIndexer` (дефолт `tier: 'all'`, підтримка `--include`).
3. **`cnai search` (`SearchSourcesIntent`)**: підключено `CnaiSearchAgent` + `FractalIndexer` з підтримкою `--tier` та виводом `Projection[]` у `--json`.
4. **`cnai refs` (`RefsIntent` / команда в `AiAppModel`)**: пошук референсів для JS/TS символів через `CallGraphIndex` (`import`, `export`, `call`).
5. **Markdown Link Integrity у `cnai refs`**: сканування директорії/файлів через `@nan0web/markdown` (лінки, зображення, frontmatter `parent:`), виявлення битих відносних посилань та перевірка узгодженості при перенесенні файлів.
6. **Параметризація `--include`**: фільтрація цільових файлів (наприклад, `**/AGENTS.md`) для `cnai refs` та `cnai index`.
7. **Повна верифікація**: `pnpm --filter @nan0web/cnai run release:spec`, `test:all` та `inspect` проходять без помилок.
