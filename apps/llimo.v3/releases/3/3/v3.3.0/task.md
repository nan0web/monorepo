---
version: "3.3.0"
package: "@nan0web/llimo.v3"
locale: "uk"
status: "done"
---

# Реліз v3.3.0: Декомпозиція `ChatSessionModel`, інтеграція `@nan0web/cnai` (`agents` + `models`), `--verbose` та `@provider` fallback

## Мета
1. Розкласти `ChatSessionModel.js` (2257 LOC) на компактні модулі ≤ 300 LOC кожен.
2. **Не дублювати** `AgentsDocument`, `AgentsRule` та `ModelsModel` — підключити готові реалізації з `@nan0web/cnai`.
3. Виправити fallback провайдера `<modelId>@<provider>` замість жорсткого `'openrouter'`.
4. Реалізувати контрактний `--verbose` через `VerboseMetric` (`Model-as-Schema`) у `stderr` з чистим `stdout` (`> response.md`).
5. Додати глобальний бінарник `llimo` і скрипт `inspect` (`nan0inspect domain`).

---

## Що вже готово в `@nan0web/cnai` (перевикористовуємо)

| Клас у `@nan0web/cnai` | Файл | Можливості |
| :--- | :--- | :--- |
| `AgentsRule` | `packages/cnai/src/domain/agents/AgentsRule.js` | `Model-as-Schema`: `key`, `title`, `tags`, `role` (`system\|user`), `mode` (`replace\|append`), `content`, `source`, `layer` (`L0..L4`) |
| `AgentsDocument` | `packages/cnai/src/domain/agents/AgentsDocument.js` | `ModelAsApp` (`alias = 'agents'`), `AgentsDocument.parse(raw, docPath)` через `@nan0web/markdown`, `AgentsDocument.compose(layers)` → `{ system, user, rules, trace }`, каскадний обхід `parent` через `this.$db` |
| `ModelsModel` | `packages/cnai/src/domain/core/ModelsModel.js` | `ModelAsApp` (`alias = 'models'`), glob-фільтри (`"hetzner/*"`, `"openai/gpt-luna*"`), оператори (`provider=`, `id~`, `price<`, `context>`), формати (`table`, `compact`, `tsv`, `json`), `--no-header`, `--no-cache` |

Усі три класи вже експортуються з `packages/cnai/src/domain/index.js`.

> **Примітка про дублювання:** попередній пункт плану зі створенням `apps/llimo.v3/src/domain/agents/{AgentsRule,AgentsDocument,AgentsCascadeLoader}.js` **повністю знято** — замість нього використовуємо `@nan0web/cnai`.

---

## План реалізації за фазами

### Фаза 1 — Декомпозиція `ChatSessionModel.js` (2257 → ≤ 300 LOC) + `@provider` fallback

Орієнтовний розподіл методів поточного `ChatSessionModel.js`:

1. **`[NEW] apps/llimo.v3/src/domain/app/chat/PromptBuilder.js`** (≤ 260 LOC)
   - `buildSystemPrompt(locale)`, `loadWorkflow(name, locale)`, `getPlatformRegistry()`
   - Завантаження каскаду `AGENTS.md` делегується у `AgentsDocument` із `@nan0web/cnai`:
     ```js
     import { AgentsDocument } from '@nan0web/cnai'

     const app = new AgentsDocument({ path: 'AGENTS.md', cascade: true }, { db: this.$db })
     let composed = null
     for await (const intent of app.run()) {
     	if (intent?.type === 'result') composed = intent.data
     }
     // composed.system, composed.user, composed.trace
     ```
2. **`[NEW] apps/llimo.v3/src/domain/app/chat/InputPacker.js`** (≤ 170 LOC)
   - `resolvePaths(relativePath)`, `packInput(input)`
3. **`[NEW] apps/llimo.v3/src/domain/app/chat/TestRunner.js`** (≤ 280 LOC)
   - `runShortestPathTests(modifiedFiles)`, `getCorrespondingTestFiles(files)`, `detectTestRunner()`, `runTestFile(runner, file)`, `countFailures(output)`, `extractErrors(output)`, `isStackTraceOrErrorLine(line)`, `formatOneLineSummary(stdoutText)`
4. **`[NEW] apps/llimo.v3/src/domain/app/chat/FileChangeProcessor.js`** (≤ 180 LOC)
   - `processFileChanges(parsed)`
5. **`[NEW] apps/llimo.v3/src/domain/app/chat/SessionStreamLoop.js`** (≤ 260 LOC)
   - `processInput(ctx)`, `processRequests(parsed, modifiedFiles, ctx)`, `loadSessionHistory(sessionDb)`, `logTrace(event)`
   - **Фікс fallback провайдера** (замість рядків 1402–1404 у `ChatSessionModel.js`):
     ```js
     function resolveModelInfo(ai, modelId) {
     	const found = ai.findModel ? ai.findModel(modelId) : null
     	if (found) return found
     	const atIdx = String(modelId || '').lastIndexOf('@')
     	if (atIdx > 0 && atIdx < modelId.length - 1) {
     		return {
     			id: modelId.slice(0, atIdx),
     			provider: modelId.slice(atIdx + 1),
     		}
     	}
     	return { id: modelId, provider: 'openrouter' }
     }
     ```
     **Приклади:**
     - `openai/gpt-4o@hetzner` → `{ id: 'openai/gpt-4o', provider: 'hetzner' }`
     - `llama-3.3-70b@cerebras` → `{ id: 'llama-3.3-70b', provider: 'cerebras' }`
     - `unknown-model` (без `@`) → `{ id: 'unknown-model', provider: 'openrouter' }`
6. **`[MODIFY] apps/llimo.v3/src/domain/app/ChatSessionModel.js`** (≤ 260 LOC)
   - Тонкий оркестратор (`ModelAsApp`), який делегує модулям вище.

---

### Фаза 2 — Інтеграція `@nan0web/cnai` у `LlimoApp` та `package.json`

1. **`[MODIFY] apps/llimo.v3/package.json`**
   - Додати у `dependencies`: `"@nan0web/cnai": "workspace:*"`
   - Додати у `bin`: `"llimo": "bin/llimo.js"` (поруч із `"llimo3": "bin/llimo.js"`)
   - Додати у `scripts`: `"inspect": "nan0inspect domain"`
2. **`[MODIFY] apps/llimo.v3/src/domain/app/LlimoApp.js`**
   - Підключити `ModelsModel` та `AgentsDocument` із `@nan0web/cnai` у `LlimoApp.command.options`:
     ```js
     import { AgentsDocument, ModelsModel } from '@nan0web/cnai'

     static command = {
     	help: 'Command to execute',
     	options: [
     		ChatSessionModel,
     		ModelsModel,
     		AgentsDocument,
     		StrategyApp,
     		StatsReportModel,
     		WorkflowApp,
     		PipelineApp,
     		InspectorApp,
     	],
     	positional: true,
     	default: ChatSessionModel,
     }
     ```
   - Завдяки цьому без нового коду працюють:
     ```bash
     llimo models --filter "hetzner/*" --format compact > models.txt
     llimo models --filter "openai/gpt-luna*" --format compact --no-header >> models.txt
     llimo agents apps/llimo.v3/AGENTS.md --cascade
     ```

---

### Фаза 3 — Контрактний `--verbose` (`Model-as-Schema`) у `stderr`

1. **`[NEW] apps/llimo.v3/src/domain/stats/VerboseMetric.js`** (≤ 80 LOC)
   ```js
   import { Model } from '@nan0web/types'

   export class VerboseToken extends Model {
   	static text = { help: 'Formatted token text', default: '' }
   	static tone = {
   		help: 'Semantic visual tone: muted | accent | thought | success | value | cost',
   		default: 'value',
   	}
   }

   export class VerboseMetric extends Model {
   	static template = {
   		help: 'Translated template string with {key} placeholders',
   		default: '',
   	}
   	static tokens = {
   		help: 'Named map of VerboseToken instances for placeholders',
   		type: 'Record<string, VerboseToken>',
   		default: () => ({}),
   	}
   }
   ```
2. **`[NEW] apps/llimo.v3/src/domain/stats/VerboseReporter.js`** (≤ 160 LOC)
   - Використовує `Pricing.calc(usage, ctx)` / `Usage` / `Timing` із `@nan0web/cnai`.
   - Формує структуровані інтенції через `yield show(new VerboseMetric(...), 'debug', { component: 'VerboseMetric' })`.
   - Приклад виводу у `stderr`:
     ```text
     [input]   12.4kT | 1.2kT/s | $0.0031 | 10.3s
     [output]   1.8kT |   95T/s | $0.0090 | 18.9s
     ```
3. **`[NEW] packages/ui-cli/src/ui/impl/CliStyle.js`** (≤ 60 LOC)
   - Відповідає за ANSI-стилізацію семантичних тонів (`muted`, `accent`, `thought`, `success`, `value`, `cost`) та `CliStyle.formatTemplate(metric)`.
   - Автоматично вимикає ANSI, коли `!process.stderr.isTTY` або `NO_COLOR`.
4. **`[MODIFY] packages/ui-cli/src/ui/core/IntentDispatcher.js`**
   - У **`showIntent`** (рядки 207–264) розділяємо дві незалежні відповідальності:
     1. **Формат шаблону (`template` + `tokens`) — для всіх рівнів** (`info`, `warn`, `error`, `success`, `debug`), без дискримінації `debug`.
     2. **Канал і фільтрація рівня** (`debug` — лише якщо `this.adapter?.console?.level === 'debug'`, і в `process.stderr.write(...)` без рамки `alert`; решта рівнів — стандартний `stdout`/`alert`).
     ```js
     if (level === 'debug' && this.adapter?.console?.level !== 'debug') return

     let msg = typeof message === 'string' ? message : ''
     if (message && typeof message === 'object' && typeof message.template === 'string') {
     	const { CliStyle } = await import('../impl/CliStyle.js')
     	msg = CliStyle.formatTemplate(message)
     } else if (typeof message === 'string') {
     	try {
     		const translated = t(message)
     		if (translated) msg = translated
     	} catch (e) {}
     }

     if (level === 'debug') {
     	process.stderr.write(`${msg}\n`)
     	return
     }
     // ...далі стандартний рендер info / warn / error / success
     ```
   - `stdout` залишається повністю чистим для `llimo --verbose task.md > response.md`, а `CliStyle.formatTemplate` працює універсально на будь-якому рівні.

---

## Фаза 4: `StrategyListModel --verbose` (Джерело стратегії та підказка розширення)
1. Додати поле `static verbose = { help: 'Show strategy source and extension guide', type: 'boolean', default: false }` у `StrategyListModel` ([AiStrategyModel.js](file:///Users/i/src/nan.web/apps/llimo.v3/src/domain/strategy/AiStrategyModel.js)).
2. Оновити `AiStrategyModel.loadFromDb(db)` або додати метод метаданих завантаження, щоб знати точне джерело:
   - якщо знайдено `.agent/strategy.json` у `db` — показати джерело та резолвлений шлях/маунт (`AiStrategyModel.UI.loaded`);
   - якщо локального конфігу немає — показати, що використано вбудовані дефолти `AiStrategyModel` (`AiStrategyModel.UI.loadedGlobal`).
3. При `--verbose` додатково вивести коротку інструкцію, як змінити або розширити стратегію (команди `llimo3 strategy add/remove/move` або редагування `.agent/strategy.json` з переліком полів).

---

## Target Files (White List)
- `[NEW] apps/llimo.v3/src/domain/app/chat/PromptBuilder.js`
- `[NEW] apps/llimo.v3/src/domain/app/chat/InputPacker.js`
- `[NEW] apps/llimo.v3/src/domain/app/chat/TestRunner.js`
- `[NEW] apps/llimo.v3/src/domain/app/chat/FileChangeProcessor.js`
- `[NEW] apps/llimo.v3/src/domain/app/chat/SessionStreamLoop.js`
- `[MODIFY] apps/llimo.v3/src/domain/app/ChatSessionModel.js`
- `[MODIFY] apps/llimo.v3/src/domain/app/LlimoApp.js`
- `[MODIFY] apps/llimo.v3/package.json`
- `[NEW] apps/llimo.v3/src/domain/stats/VerboseMetric.js`
- `[NEW] apps/llimo.v3/src/domain/stats/VerboseReporter.js`
- `[NEW] packages/ui-cli/src/ui/impl/CliStyle.js`
- `[MODIFY] packages/ui-cli/src/ui/core/IntentDispatcher.js`
- `[NEW] apps/llimo.v3/releases/3/3/v3.3.0/task.spec.js`
- `[MODIFY] apps/llimo.v3/bin/llimo.js`
- `[MODIFY] apps/llimo.v3/src/domain/app/chat/SessionStreamLoop.js`
- `[MODIFY] apps/llimo.v3/src/domain/strategy/AiStrategyModel.js`

---

## Definition of Done
- [x] **Декомпозиція (LOC ≤ 300):** `ChatSessionModel.js` (291) і всі 5 модулів у `src/domain/app/chat/` мають ≤ 300 рядків кожен.
- [x] **Перевикористання `@nan0web/cnai`:** `AgentsDocument` та `ModelsModel` підключені з `@nan0web/cnai` у `LlimoApp.command.options`; власної копії `src/domain/agents/` у `llimo.v3` немає.
- [x] **Фікс `@provider` fallback:** `resolveModelInfo` парсить `<modelId>@<provider>` перед fallback на `'openrouter'`.
- [x] **Глобальний бінарник і `inspect`:** у `apps/llimo.v3/package.json` додано `"llimo": "bin/llimo.js"` та `"inspect": "nan0inspect domain"`.
- [x] **Контрактний `--verbose`:** `VerboseMetric` рендериться через `showIntent` (універсально для всіх рівнів; `debug` → `stderr`, чистий `stdout`).
- [x] **TDD-контракт (`task.spec.js`):** 19/19 тестів зелені на In-Memory `@nan0web/db` (`predefined`), включно з контрактом лінивого `ai.refreshModels()`.
- [x] **Фінальний гейт:** `llimo.v3 run test` (`64/64`), `build` (`tsc`, exit 0) та `inspect` (`nan0inspect domain`, exit 0) — зелені. (У `test:stories` зафіксовано 2/3; стороннє падіння у `inspect pipeline scenario` — `Strict mismatch: show vs progress`.)
- [x] **Фаза 4 (`strategy --verbose`):** `StrategyListModel --verbose` (та проброс із `StrategyApp`) показує джерело (`.agent/strategy.json` vs `defaults`) та коротку інструкцію зміни/розширення (`add`, `remove`, `edit`, поля файлу `.agent/strategy.json`).

---

## Приклади використання після реалізації
```bash
# Список моделей із @nan0web/cnai
llimo models --filter "hetzner/*" --format compact > models.txt
llimo models --filter "openai/gpt-luna*" --format compact --no-header >> models.txt

# Каскад AGENTS.md із @nan0web/cnai
llimo agents apps/llimo.v3/AGENTS.md --cascade

# Чистий stdout + кольоровий --verbose у stderr
llimo --verbose task.md > response.md
```
