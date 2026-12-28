# @nan0web/ui-cli

[🇬🇧 English](../en/README.md) | [🇺🇦 Українська](../uk/README.md)

A modern, interactive UI input adapter for Node.js projects.
Powered by the `prompts` engine, it provides a premium "Lux-level" terminal experience.

<!-- %PACKAGE_STATUS% -->

## Description

The `@nan0web/ui-cli` package transforms basic CLI interactions into stunning, interactive experiences using the "One Logic, Many UI" philosophy.

Key Features:
- **Universal Runner** — Start your CLI app in 1 line of code with `bootstrapApp`.
- **Interactive Prompts** — Sleek selection lists, masked inputs, and searchable autocomplete.
- **Schema-Driven Forms** — Generate complex CLI forms directly from your data models.
- **Premium Aesthetics** — Rich colors, clear structure, and intuitive navigation.
- **One Logic, Many UI** — Use the same shared logic across Web and Terminal.

## Installation

How to install the package?
```bash
npm install @nan0web/ui-cli
```

## Universal CLI Runner

The `bootstrapApp` is the modern way to bootstrap CLI applications.
It handles model-to-argv parsing, i18n initialization, and lifecycle management.

### Security: The seal() Protocol

To ensure system integrity, `bootstrapApp` automatically locks the database using `db.seal()`.
This prevents any runtime modifications to the DB structure or mounts after initialization.
**Requirement**: Requires a modern `@nan0web/db` version supporting the seal protocol.

## Model-as-App (Recommended)

The `ModelAsApp` class provides a unified architecture for both Domain Logic and UI Presentation.
It automatically handles CLI help generation, subcommand routing, and i18n variables.

How to bootstrap a CLI application?
```js
import { bootstrapApp, ModelAsApp, show } from '@nan0web/ui-cli'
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
await bootstrapApp(RootApp)
```
### Headless Execution & Built-in Apps

You can execute an OLMUI Model programmatically without any interactive UI adapter by calling `ModelAsApp.execute()`. 
This is perfect for automation scripts like the `ReadmeMd` documentation generator.

Additionally, standard tools are natively aliased in `nan0cli`:

How to run internal apps like ReadmeMd?
```js
/* Programmatic Headless Execution:
import { ReadmeMd } from '@nan0web/ui-cli/domain/ReadmeMd.js'
await ReadmeMd.execute({ data: 'docs' })
*/
/* Or via Terminal CLI Alias:
nan0cli docs --data=docs
*/
```
## Usage (V2 Architecture)

Starting from v2.0, we recommend using the `render()` function with Composable Components.

### Interactive Prompts

#### Input & Password

How to use Input and Password components?
```js
import { render, Input, Password } from '@nan0web/ui-cli'
const user = 'Alice'
console.info(`User: ${user}`)
```
#### Select & Multiselect

How to use Select component?
```js
import { render, Select } from '@nan0web/ui-cli'
const lang = { value: 'en' }
console.info(`Selected: ${lang.value}`)
```
#### Multiselect

How to use Multiselect component?
```js
import { render, Multiselect } from '@nan0web/ui-cli'
const roles = ['admin', 'user']
console.info(`Roles: ${roles.join(', ')}`)
```
#### Masked Input

How to use Mask component?
```js
import { render, Mask } from '@nan0web/ui-cli'
const phone = '123-456'
console.info(`Phone: ${phone}`)
```
#### Autocomplete

How to use Autocomplete component?
```js
import { render, Autocomplete } from '@nan0web/ui-cli'
const model = 'gpt-4'
console.info(`Model: ${model}`)
```
#### Slider, Toggle & DateTime

How to use Slider and Toggle?
```js
import { render, Slider, Toggle } from '@nan0web/ui-cli'
const volume = 50
console.info(`Volume: ${volume}`)
const active = true
console.info(`Active: ${active}`)
```
#### Tree Selection
Hierarchical data selection made easy.

How to use Tree component?
```js
import { render, Tree } from '@nan0web/ui-cli'
const selected = '/src/index.js'
console.info(`Selected file: ${selected}`)
```
#### Sortable Lists
Drag and drop items in the terminal.

How to use Sortable component?
```js
import { render, Sortable } from '@nan0web/ui-cli'
const items = ['First', 'Second', 'Third']
console.info(`Order: ${items.join(' > ')}`)
```
### Static Views

#### Alerts

How to render Alerts?
```js
import { Alert } from '@nan0web/ui-cli'
console.info('Success Operation')
```
#### Dynamic Tables

How to render Tables?
```js
import { Table } from '@nan0web/ui-cli'
const data = [{ id: 1, name: 'Alice' }]
console.info(data)
```
### Feedback & Progress (OLMUI)

Following the **"One Logic, Many UI" (OLMUI)** philosophy, business logic should never directly import CLI-specific components. Instead, the domain model behaves as a generator and controls the progress state via universal intentions (`yield { type: 'progress', ... }`). The terminal's UI adapter automatically intercepts these intents and renders the appropriate indicators.

#### Spinner (Indeterminate Progress)

To start a spinning loader (e.g., for API requests or long-running computations):
```js
// In your model (generator):
yield { 
	type: 'progress', 
	message: 'Fetching data...', 
	id: 'fetch-loader' 
}

// ... execute async logic ...

// Stop the spinner with a success status
yield { 
	type: 'progress', 
	id: 'fetch-loader', 
	options: { stop: 'success' }, 
	message: 'Data loaded successfully!' 
}
```

#### Progress Bar (Determinate Progress)

To display a progress bar with percentage and estimated time remaining (ETA):
```js
// Initialize progress bar
yield { 
	type: 'progress', 
	message: 'Processing files...', 
	total: 10, 
	value: 0, 
	id: 'file-progress' 
}

for (let i = 0; i < 10; i++) {
	await sleep(100)
	// Update progress value
	yield { 
		type: 'progress', 
		id: 'file-progress', 
		value: i + 1 
	}
}

// Stop the progress bar
yield { 
	type: 'progress', 
	id: 'file-progress', 
	options: { stop: 'success' }, 
	message: 'All files processed successfully!' 
}
```

#### Stopping, Clearing & Interaction with `show()` / `result()`

Always stop or clear an active `progress()` indicator before yielding `show()` or `log()` to prevent stale progress lines from overlapping subsequent output:

| Option | TTY Result | Non-TTY Result |
| :--- | :--- | :--- |
| `{ id, stop: 'success' }` | Prints `✔ <message>` and removes indicator | Logs `✔ <message>` |
| `{ id, stop: 'error' }` | Prints `✖ <message>` (ignores `clear`/`transient`) | Logs `✖ <message>` |
| `{ id, stop: 'hide' }` | Erases line completely and removes indicator | Silent |
| `{ id, stop: true }` | Stops indicator (`✔` by default, or erased if `clear`/`transient`) | Logs `✔` (silent if `clear`/`transient`) |
| `{ clear: true }` / `{ transient: true }` | Erases indicator on completion (`current >= total` or `stop: true`/`'success'`) | Silent (except `stop: 'error'`) |

**How intents interact with active progress in `IntentDispatcher`:**

- `show()` / `log()` call **`hideActiveProgress()`**, which only temporarily erases the lines without removing indicators from `activeProgresses` or stopping the render interval. The indicator will redraw on the next tick unless explicitly stopped first.
- `result()` / `ask()` call **`clearActiveProgress()`**, which stops the render interval, clears `activeProgresses`, and prints a final `✔` line for each non-transient indicator. Stopping explicitly before `result()` is still recommended so you control the final message, status, and whether a line remains.
- Determinate bars (`total` defined) auto-stop when `current >= total`.

Recommended pattern inside `ModelAsApp.run()`:

```js
import { ModelAsApp } from '@nan0web/ui-cli'
import { progress, show, result } from '@nan0web/ui'

class MigrateApp extends ModelAsApp {
	static UI = {
		building: 'Building fresh tables...',
		ready: 'Tables are ready',
		failed: 'Migration failed',
	}
	async *run() {
		yield progress(MigrateApp.UI.building, 0, {
			id: 'db-build',
			type: 'spinner',
			transient: true,
		})

		try {
			// Explicitly clear before show() so no stale line redraws
			yield progress(MigrateApp.UI.ready, 0, { id: 'db-build', stop: 'hide' })
			yield show(MigrateApp.UI.ready)
			yield result({ status: 'ok' })
		} catch (err) {
			// stop: 'error' stays visible even when transient: true
			yield progress(MigrateApp.UI.failed, 0, { id: 'db-build', stop: 'error' })
			throw err
		}
	}
}
```

#### Standalone CLI Usage (Outside Models)

If you are developing a basic CLI script without the full OLMUI model architecture, you can invoke components directly:
```js
import { render, Spinner, ProgressBar } from '@nan0web/ui-cli'

// Spinner
const loader = await render(Spinner, { text: 'Loading...' })
// ... work ...
loader.stop()

// Progress Bar
const bar = await render(ProgressBar, { title: 'Copying...', total: 100 })
bar.update(50)
bar.success('Done!')
```
### Sub-path Exports (OLMUI)

The package uses "One Logic, Many UI" (OLMUI) architecture, exposing only strict architectural boundaries.

- `import { ModelAsApp } from '@nan0web/ui-cli/domain'` — Domain Base classes.
- `import { App } from '@nan0web/ui-cli/app'` — Main Application Model & Router.
- `import { playground } from '@nan0web/ui-cli/test'` — Testing & Snapshot utilities.

How to use isolated domain models and UI adapters?

## Legacy API

### CLiInputAdapter

How to request form input via CLiInputAdapter?
```js
import { CLiInputAdapter } from '@nan0web/ui-cli'
```
## Playground

How to run the playground?
```bash
npm run play
```

## License

How to check the license? - [ISC LICENSE](./LICENSE) file.
