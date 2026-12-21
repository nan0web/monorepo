---
title: "Release v3.12.0: AgentsRule / AgentsDocument Refactor, Domain Categorization & Thin MCP Bootstrap"
status: ready
locale: uk
priority: high
sources:
  - "packages/cnai/releases/backlog/agents-document-and-rules.md"
  - "packages/cnai/releases/backlog/domain-categorization.md"
---

# Release v3.12.0: `AgentsRule` / `AgentsDocument`, категоризація `domain/` та тонкий `mcp-server`

## Мета
Довести реалізацію каскаду `AGENTS.md` до повної відповідності інваріантам NaN•Web, розкласти `packages/cnai/src/domain/` за фракталом $K \le 7$, і перевести `bin/mcp-server.js` на тонку обгортку `bootstrapApp` без прив'язки до монорепо.

---

## Контекст та рішення з ревʼю

### 1. `AgentsRule` та `AgentsDocument` (один клас — один файл, без `AgentMD`)
- Розділити [AGENTS.md.js](file:///Users/i/src/nan.web/packages/cnai/src/domain/AGENTS.md.js) на два окремі файли у `packages/cnai/src/domain/agents/`:
  - `AgentsRule.js` — `Model`
  - `AgentsDocument.js` — `ModelAsApp` (`static alias = 'agents'`)
- Видалити зайвий аліас `export const AgentMD = AgentsDocument`.
- Оновити `exports["./AGENTS.md.js"]` у [package.json](file:///Users/i/src/nan.web/packages/cnai/package.json) (або прибрати, якщо не потрібен) та оновити тести `AgentsDocument.test.js` / `AgentsRule.test.js`.
- **Замінити `resolveParentPath`** на методи `this.$db`: `this.$db.dirname()`, `this.$db.normalize()` / `this.$db.relative()` (див. [DBBase.js](file:///Users/i/src/nan.web/packages/db/src/DB/parts/DBBase.js#L745-L1182)).
- **`static tags`**: `type: 'string[]', default: []` — **НЕ** функція `() => []`! У [resolveDefaults.js](file:///Users/i/src/nan.web/packages/types/src/utils/resolveDefaults.js#L20) виконується пряме присвоєння `target[key] = meta.default` (фабрика не викликається). Прибрати милицю `Array.isArray(this.tags) ? this.tags : []` з конструктора.
- **`static layer`**: жорстко типізований через `options` + `validate` (напр. `options: ['L0', 'L1', 'L2', 'L3', 'L4']`, або `''` для необов'язкового).
- **`static role`**: наразі залишаємо **`'system' | 'user'`** (ідею `#mcp`, `#cmd`, `#os` не додаємо, зафіксовано як опціональне майбутнє обговорення).
- **Вивід через `show()` замість `log()`**: у `AgentsDocument.run()` використовувати `yield show(...)` (зверніть увагу на сигнатуру `show(message, level = 'info', data = {})` в [Intent.js](file:///Users/i/src/nan.web/packages/ui/src/core/Intent.js#L386)).
- **Жодних захардкоджених шаблонних рядків** у `show()` — винести в `static UI` із плейсхолдерами `{layer}`, `{path}`, `{command}`, `{appName}`, `{name}` (включно з [AiAppModel.js](file:///Users/i/src/nan.web/packages/cnai/src/domain/AiAppModel.js#L83-L96)).
- **Повний JSDoc конструкторів і полів** (у `AgentsRule`, `AgentsDocument`, `AiAppModel`):
  - `@param {Partial<ClassName>} [data]`
  - `@param {Partial<import('@nan0web/types').ModelOptions>} [options]` (або `ModelAsAppOptions` для `ModelAsApp`)
  - Опис після кожного `@type {...}` на всіх `this.<field>`.

### 2. Категоризація `packages/cnai/src/domain/` ($K \le 7$)
За беклогом [domain-categorization.md](file:///Users/i/src/nan.web/packages/cnai/releases/backlog/domain-categorization.md) перенести 76+ файлів у 6 директорій + `index.js`:
```text
packages/cnai/src/domain/
├── core/      (AI, AiFallback, AiModelScoring, AiProviderFactory, AiStrategy, Architecture, ChatSession, Limits, ModelInfo, ModelProvider, ModelsModel, Pricing, TestAI, TopProvider, Usage, WhisperEngine)
├── index/     (Embedder, EmbeddingProviderModel, FractalIndexer, IndexCacheModel, MarkdownIndexer, MarkdownLinkChecker, Projection, VectorDB)
├── agents/    (AgentsDocument, AgentsRule, AgentOrchestrator, CnaiRefactorAgent, CnaiSearchAgent, SkillManifest, SysBuildAgent, WorkflowSync, process/)
├── intents/   (CheckIntent, GetSourceIntent, ListIndexIntent, RefsIntent, SearchSourcesIntent, ShowIndexIntent, TaskIntent)
├── apps/      (AiAppModel, BatchTaskModel, IndexWorkspaceApp, InstallApp, PipelineApp, StoreApp, SyncWorkspaceApp, UpdateApp, WorkspaceInspectorModel)
├── utils/     (BoundaryParser, EditorDetector, VaultContext, batch, discovery, glob, projectFilter)
└── index.js   (єдиний barrel re-export для зворотної сумісності)
```
Перемістити файли разом з їхніми `*.test.js` та `*.story.js`, оновити відносні імпорти у `src/`, `bin/`, `releases/`, `package.json`.

### 3. Рефакторинг `bin/mcp-server.js`
- Перетворити [mcp-server.js](file:///Users/i/src/nan.web/packages/cnai/bin/mcp-server.js) на коротку обгортку для `bootstrapApp` (аналогічно до [nan0ai.js](file:///Users/i/src/nan.web/packages/cnai/bin/nan0ai.js)).
- Винести доменну логіку (пошук, індексацію, `compose_agents_md`, логування MCP-викликів) у доменні моделі/класи під `src/domain/`, без процедурних `node:fs`/`node:os`/`node:path` у точці входу та без хардкоду `defaultWorkspaceRoot = path.join(pkgRoot, '../../')` — робота має коректно стартувати від `cwd` (`new DBFS({ root: cwd })`) навіть поза монорепо.

### 4. Аудит `nan0inspect` (суміжна нотатка)
- У [JsDomainAuditor.js](file:///Users/i/src/nan.web/packages/inspect/src/domain/app/js/JsDomainAuditor.js#L15-L73) правила `missing_model_options_jsdoc` та `missing_field_description` зараз мають рівень `'warn'` замість `'error'`, через що `Domain Auditor` проходить як `OK` навіть при порушеннях.
- Окремо розглянути переведення цих правил у `'error'` (у `inspect.config.nan0` або в самому `@nan0web/inspect`).

---

## Definition of Done (DoD)
1. **Контрактні тести (`task.spec.js`)**: TDD-контракти для `AgentsRule`, `AgentsDocument` (каскад `L0 → leaf`, `#tag`, `#tag+`, `#system`/`#user`, `unknown`, `duplicates`, `show()`), та smoke-тест standalone MCP без монорепо.
2. **`AgentsRule` та `AgentsDocument` в окремих файлах**: без `AgentMD`, `type: 'string[]', default: []`, `options`+`validate` для `layer`, `this.$db.dirname/normalize/relative`, `show()`, ключі `static UI` без хардкоду, повний JSDoc конструкторів і полів.
3. **`AiAppModel.js`**: виправлено JSDoc `options` (`Partial<ModelAsAppOptions>`) та прибрано захардкоджені рядки у `show()`.
4. **Категоризація `src/domain/`**: усі файли розкладено у 6 категорій + `index.js` ($K \le 7$), імпорти та `exports` оновлено.
5. **Тонкий `bin/mcp-server.js`**: коротка обгортка навколо `bootstrapApp`, робота від `cwd` без вимоги монорепо.
6. **Опціонально / окремо**: зафіксувати рішення щодо переведення `missing_model_options_jsdoc` та `missing_field_description` у `'error'` в `nan0inspect`.
7. **Верифікація**: `pnpm --filter @nan0web/cnai run release:spec && pnpm --filter @nan0web/cnai run test:all && pnpm --filter @nan0web/cnai run inspect` — зелені (без попереджень по нових/змінених файлах).
