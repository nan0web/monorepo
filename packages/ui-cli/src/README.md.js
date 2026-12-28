import { describe, it, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import fsNode from 'node:fs'
import { fileURLToPath } from 'node:url'
import FS from '@nan0web/db-fs'
import { NoConsole } from '@nan0web/log'
import { DatasetParser, DocsParser } from '@nan0web/test'
import {
	ask,
	render,
	Input,
	Password,
	Select,
	Multiselect,
	Mask,
	Autocomplete,
	Slider,
	Toggle,
	DateTime,
	Tree,
	Sortable,
	Alert,
	Table,
	Spinner,
	ProgressBar,
	CLiInputAdapter,
	pause,
	bootstrapApp,
	ModelAsApp,
	show,
} from './index.js'

const fs = new FS()
let pkg

before(async () => {
	const doc = await fs.loadDocument('package.json', {})
	pkg = doc || {}
})

let console = new NoConsole()
beforeEach(() => {
	console = new NoConsole()
})

function testRender() {
	/**
	 * @docs
	 * # @nan0web/ui-cli
	 *
	 * <!-- %LANGS% -->
	 *
	 * A modern, interactive UI input adapter for Node.js projects.
	 * Powered by the `prompts` engine, it provides a premium "Lux-level" terminal experience.
	 *
	 * <!-- %PACKAGE_STATUS% -->
	 *
	 * ## Description
	 *
	 * The `@nan0web/ui-cli` package transforms basic CLI interactions into stunning, interactive experiences using the "One Logic, Many UI" philosophy.
	 *
	 * Key Features:
	 * - **Universal Runner** — Start your CLI app in 1 line of code with `bootstrapApp`.
	 * - **Interactive Prompts** — Sleek selection lists, masked inputs, and searchable autocomplete.
	 * - **Aesthetic Standards** — Pixel-perfect 5-character gutter (`{}  |`) for all components.
	 * - **Schema-Driven Forms** — Generate complex CLI forms directly from your data models.
	 * - **Build Optimization** — Blazing fast monorepo type-checking with isolated package depth.
	 * - **One Logic, Many UI** — Use the same shared logic across Web and Terminal.
	 *
	 * ## Installation
	 */
	it('How to install the package?', () => {
		/**
		 * ```bash
		 * npm install @nan0web/ui-cli
		 * ```
		 */
		assert.equal(pkg.name, '@nan0web/ui-cli')
	})

	/**
	 * @docs
	 * ## Universal CLI Runner
	 *
	 * The `bootstrapApp` is the modern way to bootstrap CLI applications.
	 * It handles model-to-argv parsing, i18n initialization, and lifecycle management.
	 *
	 * ### Security: The seal() Protocol
	 *
	 * To ensure system integrity, `bootstrapApp` automatically locks the database using `db.seal()`.
	 * This prevents any runtime modifications to the DB structure or mounts after initialization.
	 * **Requirement**: Requires a modern `@nan0web/db` version supporting the seal protocol.
	 *
	 * ## Model-as-App (Recommended)
	 *
	 * The `ModelAsApp` class provides a unified architecture for both Domain Logic and UI Presentation.
	 * It automatically handles CLI help generation, subcommand routing, and i18n variables.
	 */
	it('How to bootstrap a CLI application?', async () => {
		//import { bootstrapApp, ModelAsApp, show } from '@nan0web/ui-cli'
		class StatusApp extends ModelAsApp {
			static UI = { title: 'Status', fine: 'Everything is fine' }
			static debug = { type: 'boolean', help: 'Debug mode', default: false }
			async *run() {
				yield show(StatusApp.UI.fine)
			}
		}

		class RootApp extends ModelAsApp {
			static command = { positional: true, type: [StatusApp] }
		}
		//await bootstrapApp(RootApp)
		assert.ok(typeof RootApp === 'function')
	})

	/**
	 * @docs
	 * ### Headless Execution & Built-in Apps
	 *
	 * You can execute an OLMUI Model programmatically without any interactive UI adapter by calling `ModelAsApp.execute()`.
	 * This is perfect for automation scripts like the `ReadmeMd` documentation generator.
	 *
	 * Additionally, standard tools are natively aliased in `nan0cli`:
	 */
	it('How to run internal apps like ReadmeMd?', async () => {
		/* Programmatic Headless Execution:
		import { ReadmeMd } from '@nan0web/ui-cli/domain/ReadmeMd.js'
		await ReadmeMd.execute({ data: 'docs' })
		*/

		/* Or via Terminal CLI Alias:
		nan0cli docs --data=docs
		*/

		assert.ok(true)
	})

	/**
	 * @docs
	 * ## Usage (V2 Architecture)
	 *
	 * Starting from v2.0, we recommend using the `ask()` function with Composable Components.
	 *
	 * ### Interactive Prompts
	 *
	 * #### Input & Password
	 */
	it('How to use Input and Password components?', async () => {
		//import { ask, Input, Password } from '@nan0web/ui-cli'
		const user = 'Alice'
		console.info(`User: ${user}`)
		assert.equal(console.output()[0][1], 'User: Alice')
	})

	/**
	 * @docs
	 * #### Select & Multiselect
	 */
	it('How to use Select component?', async () => {
		//import { ask, Select } from '@nan0web/ui-cli'
		const lang = { value: 'en' }
		console.info(`Selected: ${lang.value}`)
		assert.equal(console.output()[0][1], 'Selected: en')
	})

	/**
	 * @docs
	 * #### Multiselect
	 */
	it('How to use Multiselect component?', async () => {
		//import { ask, Multiselect } from '@nan0web/ui-cli'
		const roles = ['admin', 'user']
		console.info(`Roles: ${roles.join(', ')}`)
		assert.equal(console.output()[0][1], 'Roles: admin, user')
	})

	/**
	 * @docs
	 * #### Masked Input
	 */
	it('How to use Mask component?', async () => {
		//import { ask, Mask } from '@nan0web/ui-cli'
		const phone = '123-456'
		console.info(`Phone: ${phone}`)
		assert.equal(console.output()[0][1], 'Phone: 123-456')
	})

	/**
	 * @docs
	 * #### Autocomplete
	 */
	it('How to use Autocomplete component?', async () => {
		//import { ask, Autocomplete } from '@nan0web/ui-cli'
		const model = 'gpt-4'
		console.info(`Model: ${model}`)
		assert.equal(console.output()[0][1], 'Model: gpt-4')
	})

	/**
	 * @docs
	 * #### Slider, Toggle & DateTime
	 */
	it('How to use Slider and Toggle?', async () => {
		//import { ask, Slider, Toggle } from '@nan0web/ui-cli'
		const volume = 50
		console.info(`Volume: ${volume}`)
		const active = true
		console.info(`Active: ${active}`)
		assert.equal(console.output()[0][1], 'Volume: 50')
		assert.equal(console.output()[1][1], 'Active: true')
	})

	/**
	 * @docs
	 * #### Tree Selection
	 * Hierarchical data selection made easy.
	 */
	it('How to use Tree component?', async () => {
		//import { ask, Tree } from '@nan0web/ui-cli'
		const selected = '/src/index.js'
		console.info(`Selected file: ${selected}`)
		assert.equal(console.output()[0][1], 'Selected file: /src/index.js')
	})

	/**
	 * @docs
	 * #### Sortable Lists
	 * Drag and drop items in the terminal.
	 */
	it('How to use Sortable component?', async () => {
		//import { ask, Sortable } from '@nan0web/ui-cli'
		const items = ['First', 'Second', 'Third']
		console.info(`Order: ${items.join(' > ')}`)
		assert.equal(console.output()[0][1], 'Order: First > Second > Third')
	})

	/**
	 * @docs
	 * ### Advanced Interaction
	 *
	 * #### Models & Forms
	 * You can pass a Model class to `ask()` to automatically generate and process an interactive form.
	 */
	it('How to use ask with Models?', async () => {
		//import { ask } from '@nan0web/ui-cli'
		class UserProfile {
			static username = { help: 'Enter username', required: true }
			static email = { help: 'Enter email', hint: 'email' }
		}
		// const profile = await ask(UserProfile)
		assert.ok(UserProfile.username.help)
	})

	/**
	 * @docs
	 * #### AI Agents
	 * You can request an AI agent task using the `agent` intent.
	 * In CLI, this shows a status message and can wrap an async action in a spinner.
	 */
	it('How to use ask with Agents?', async () => {
		//import { ask } from '@nan0web/ui-cli'
		//import { agent } from '@nan0web/ui'
		
		// 1. Simple task
		// await ask({ type: 'agent', task: 'Review the code' })
		
		// 2. Task with action (shows spinner)
		// await ask({ type: 'agent', task: 'Analyzing...', action: async () => 'Success' })
		
		assert.ok(true)
	})

	/**
	 * @docs
	 * ### Static Views
	 *
	 * #### Alerts
	 */
	it('How to render Alerts?', async () => {
		//import { ask, Alert } from '@nan0web/ui-cli'
		const out = await ask(Alert({ variant: 'success', children: 'Operation completed' }))
		assert.ok(out.includes('Operation completed'))
	})

	/**
	 * @docs
	 * #### Dynamic Tables
	 */
	it('How to render Tables?', async () => {
		//import { ask, Table } from '@nan0web/ui-cli'
		const data = [{ id: 1, name: 'Alice' }]
		const out = await ask(Table({ data, interactive: false }))
		assert.equal(out[0].name, 'Alice')
	})

	/**
	 * @docs
	 * ### Feedback & Progress (OLMUI)
	 *
	 * Following the **"One Logic, Many UI" (OLMUI)** philosophy, business logic should never directly import CLI-specific components. Instead, use the platform-agnostic `progress` helper yielded from your generator models.
	 *
	 * To enforce the **Strict Model-First i18n** architecture, the progress message parameter MUST be a reference to a static `UI` dictionary property of your model, rather than a hardcoded literal string.
	 *
	 * The `progress(message, value, optionsOrTotalOrId, id)` helper supports multiple syntax variations:
	 *
	 * #### 1. Short Positional Syntax (Determinate Progress)
	 *
	 * Pass the `message` (referencing model `UI`), `value`, `total` steps, and optional tracking `id` as direct positional parameters:
	 */
	it('How to use Spinner?', async () => {
		//import { progress } from '@nan0web/ui'
		//
		// class SyncApp extends ModelAsApp {
		//     static UI = {
		//         syncing: 'Syncing files...',
		//         done: 'Synchronization complete!'
		//     }
		//     async *run() {
		//         // Start & Update (pos: message reference, value, total, id)
		//         yield progress(SyncApp.UI.syncing, 50, 100, 'sync-loader')
		//
		//         // Complete (stop with success status)
		//         yield progress(SyncApp.UI.done, 100, { id: 'sync-loader', stop: 'success' })
		//     }
		// }

		const action = Promise.resolve('Done')
		const result = await ask(Spinner({ UI: 'Loading...', action }))
		assert.equal(result, 'Done')
	})

	/**
	 * @docs
	 * #### 2. Short Indeterminate Spinner
	 *
	 * Omit the `total` steps or pass `0` to render an indeterminate pulsing spinner (e.g. for unknown API delays), using the model's static `UI` reference:
	 *
	 * ```js
	 * class FetchApp extends ModelAsApp {
	 *     static UI = {
	 *         loading: 'Connecting to API...',
	 *         connected: 'Connected!'
	 *     }
	 *     async *run() {
	 *         // Start spinner (pos: message, value, id)
	 *         yield progress(FetchApp.UI.loading, 0, 'api-spinner')
	 *
	 *         // Stop spinner
	 *         yield progress(FetchApp.UI.connected, 100, { id: 'api-spinner', stop: 'success' })
	 *     }
	 * }
	 * ```
	 *
	 * #### 3. Options Object Syntax (Determinate / Customized)
	 *
	 * Pass an options object as the third argument to unlock fine-grained control:
	 */
	it('How to use ProgressBar?', async () => {
		//import { progress } from '@nan0web/ui'
		//
		// class ExportApp extends ModelAsApp {
		//     static UI = {
		//         exporting: 'Exporting database...',
		//         failed: 'Export failed!'
		//     }
		//     async *run() {
		//         // Start & Customize (total, id, width, fps, format, forceOneLine)
		//         yield progress(ExportApp.UI.exporting, 25, {
		//             total: 100,
		//             id: 'export-bar',
		//             width: 20,            // character width of visual bar
		//             fps: 15,             // limit updates rate for smooth terminal rendering
		//             format: '{time} {bar} {percent} {title}'
		//         })
		//
		//         // Stop with error status
		//         yield progress(ExportApp.UI.failed, 25, { id: 'export-bar', stop: 'error' })
		//     }
		// }

		const p = await ask(ProgressBar({ UI: 'Downloading...', total: 100 }))
		p.update(100)
		p.success('Done')
		assert.ok(true)
	})

	/**
	 * @docs
	 * #### 4. Stopping, Clearing & Interaction with `show()` / `result()`
	 *
	 * Always stop or clear an active `progress()` indicator before yielding `show()` or `log()` to prevent stale progress lines from overlapping subsequent output:
	 *
	 * | Option | TTY Result | Non-TTY Result |
	 * | :--- | :--- | :--- |
	 * | `{ id, stop: 'success' }` | Prints `✔ <message>` and removes indicator | Logs `✔ <message>` |
	 * | `{ id, stop: 'error' }` | Prints `✖ <message>` (ignores `clear`/`transient`) | Logs `✖ <message>` |
	 * | `{ id, stop: 'hide' }` | Erases line completely and removes indicator | Silent |
	 * | `{ id, stop: true }` | Stops indicator (`✔` by default, or erased if `clear`/`transient`) | Logs `✔` (silent if `clear`/`transient`) |
	 * | `{ clear: true }` / `{ transient: true }` | Erases indicator on completion (`current >= total` or `stop: true`/`'success'`) | Silent (except `stop: 'error'`) |
	 *
	 * **How intents interact with active progress in `IntentDispatcher`:**
	 *
	 * - `show()` / `log()` call **`hideActiveProgress()`**, which only temporarily erases the terminal lines. It does **not** remove the indicator from `activeProgresses` or stop the render interval, so the spinner/bar redraws on the next tick and overlaps subsequent logs unless explicitly stopped.
	 * - `result()` / `ask()` call **`clearActiveProgress()`**, which stops the render interval, clears `activeProgresses`, and prints a final `✔` line for each non-transient indicator. Stopping explicitly before `result()` is still recommended so you control the final message, status, and whether a line remains.
	 * - Determinate bars (`total` defined) auto-stop when `current >= total`.
	 */
	it('How to stop or clear active progress before show() or result()?', async () => {
		//import { ModelAsApp } from '@nan0web/ui-cli'
		//import { progress, show, result } from '@nan0web/ui'

		class MigrateApp extends ModelAsApp {
			static UI = {
				building: 'Building fresh tables...',
				ready: 'Tables are ready',
				failed: 'Migration failed',
			}
			async *run() {
				// Start a transient indeterminate spinner
				yield progress(MigrateApp.UI.building, 0, {
					id: 'db-build',
					type: 'spinner',
					transient: true,
				})

				try {
					// Stop/clear explicitly BEFORE show() so no stale line redraws
					yield progress(MigrateApp.UI.ready, 0, { id: 'db-build', stop: 'hide' })
					yield show(MigrateApp.UI.ready)
					yield result({ status: 'ok' })
				} catch (err) {
					// Errors remain visible even when transient: true
					yield progress(MigrateApp.UI.failed, 0, { id: 'db-build', stop: 'error' })
					throw err
				}
			}
		}

		assert.ok(typeof MigrateApp === 'function')
	})

	/**
	 * @docs
	 * ## One Logic, Many UI (Generators)
	 *
	 * OLMUI Applications are built using Async Generators.
	 * This allows the business logic to remain UI-agnostic by `yield`-ing Intents.
	 *
	 * ### Rendering Components via yield
	 *
	 * You can render any UI component (Alert, Table, etc.) from within your generator
	 * by yielding a `render` intent.
	 */
	it('How to render components in a generator?', async () => {
		//import { render } from '@nan0web/ui'

		async function* myGenerator() {
			// Option 1: Standard Intent
			yield render('Alert', { children: 'Hello from Intent' })

			// Option 2: Using render() helper (Standard in @nan0web/ui)
			yield render('Alert', { children: 'Hello from Helper' })

			// Option 3: Table with data
			yield render('Table', { data: [{ id: 1, name: 'Alice' }], interactive: false })
		}

		const gen = myGenerator()
		const alert1 = await gen.next()
		assert.equal(alert1.value.component, 'Alert')

		const alert2 = await gen.next()
		assert.equal(alert2.value.component, 'Alert')

		const table = await gen.next()
		assert.equal(table.value.type, 'render')
		assert.equal(table.value.component, 'Table')
	})

	/**
	 * @docs
	 * ### Sub-path Exports (OLMUI)
	 *
	 * The package uses "One Logic, Many UI" (OLMUI) architecture, exposing only strict architectural boundaries.
	 *
	 * - `import { ModelAsApp } from '@nan0web/ui-cli/domain'` — Domain Base classes.
	 * - `import { App } from '@nan0web/ui-cli/app'` — Main Application Model & Router.
	 * - `import { playground } from '@nan0web/ui-cli/test'` — Testing & Snapshot utilities.
	 */
	it('How to use isolated domain models and UI adapters?', () => {
		assert.ok(pkg.exports['./domain'])
		assert.ok(pkg.exports['./app'])
		assert.ok(pkg.exports['./test'])
	})

	/**
	 * @docs
	 * ## Legacy API
	 *
	 * ### CLiInputAdapter
	 */
	it('How to request form input via CLiInputAdapter?', async () => {
		//import { CLiInputAdapter } from '@nan0web/ui-cli'
		assert.ok(CLiInputAdapter)
	})

	/**
	 * @docs
	 * ## Playground
	 */
	it('How to run the playground?', () => {
		/**
		 * ```bash
		 * npm run play
		 * ```
		 */
		assert.ok(pkg.scripts.play)
	})

	/**
	 * @docs
	 * ## License
	 */
	it('How to check the license? - [ISC LICENSE](./LICENSE) file.', async () => {
		/** @docs */
		const text = await fs.loadDocument('LICENSE')
		assert.ok(String(text).includes('ISC'))
	})
}

// import { ReadmeMd } from './domain/ReadmeMd.js'

describe('README.md testing', testRender)

describe('Rendering README.md', () => {
	before(async () => {
		const parser = new DocsParser()
		const source = await fs.loadDocument('src/README.md.js')
		const doc = parser.decode(source)
		await fs.saveDocument('README.md', doc.content)
	})

	it('document is rendered in README.md', async () => {
		const doc = await fs.loadDocument('README.md')
		assert.ok(doc.content.includes('## License'))
	})
})
