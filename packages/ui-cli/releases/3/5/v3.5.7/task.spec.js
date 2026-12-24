import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ProgressBar } from '../../../../src/ui/impl/progress.js'
import { Spinner } from '../../../../src/ui/impl/spinner.js'
import { ProgressBarModel } from '../../../../src/domain/prompt/ProgressBarModel.js'
import IntentDispatcher from '../../../../src/ui/core/IntentDispatcher.js'
import CLiInputAdapter from '../../../../src/ui/core/InputAdapter.js'
import { progress } from '@nan0web/ui'

/**
 * Capture process.stderr.write and optionally mock process.stderr.isTTY.
 * @param {boolean} isTTY
 * @param {() => Promise<void>} fn
 * @returns {Promise<string>}
 */
async function captureStderr(isTTY, fn) {
	const chunks = []
	const origWrite = process.stderr.write.bind(process.stderr)
	const origDescriptor = Object.getOwnPropertyDescriptor(process.stderr, 'isTTY')
	process.stderr.write = (chunk) => {
		chunks.push(String(chunk))
		return true
	}
	Object.defineProperty(process.stderr, 'isTTY', {
		value: isTTY,
		configurable: true,
	})
	try {
		await fn()
	} finally {
		process.stderr.write = origWrite
		if (origDescriptor) {
			Object.defineProperty(process.stderr, 'isTTY', origDescriptor)
		} else {
			delete process.stderr.isTTY
		}
	}
	return chunks.join('')
}

describe('Release v3.5.7: ProgressBar Transient/Clear Mode', () => {
	it('ProgressBar, Spinner, and ProgressBarModel support clear/transient options with false default', () => {
		const pDefault = new ProgressBar({ total: 10 })
		assert.equal(pDefault.clear, false)

		const pClear = new ProgressBar({ total: 10, clear: true })
		assert.equal(pClear.clear, true)

		const pTransient = new ProgressBar({ total: 10, transient: true })
		assert.equal(pTransient.clear, true)

		const sDefault = new Spinner({ message: 'Loading' })
		assert.equal(sDefault.clear, false)

		const sClear = new Spinner({ message: 'Loading', clear: true })
		assert.equal(sClear.clear, true)

		const sTransient = new Spinner({ message: 'Loading', transient: true })
		assert.equal(sTransient.clear, true)

		const modelDefault = new ProgressBarModel({})
		assert.equal(modelDefault.clear, false)

		const modelAlias = new ProgressBarModel({ transient: true })
		assert.equal(modelAlias.clear, true)
	})

	it('clears progress bar on completion in TTY when clear: true is set', async () => {
		const adapter = new CLiInputAdapter()
		const dispatcher = new IntentDispatcher(adapter)

		const stderr = await captureStderr(true, async () => {
			await dispatcher.progressIntent(progress('Loading menu...', 0, { total: 10, clear: true }))
			await dispatcher.progressIntent(progress('Loading menu...', 10, { total: 10 }))
		})

		assert.doesNotMatch(stderr, /✔/, 'Completed transient progress must not leave checkmark line')
		assert.equal(adapter.activeProgresses.size, 0, 'Active progresses map must be empty')
	})

	it('clears spinner on stop and clearActiveProgress in TTY when transient: true is set', async () => {
		const adapter = new CLiInputAdapter()
		const dispatcher = new IntentDispatcher(adapter)

		const stderrStop = await captureStderr(true, async () => {
			await dispatcher.progressIntent(progress('Fetching...', 0, { type: 'spinner', transient: true }))
			await dispatcher.progressIntent(progress('Fetching...', 0, { stop: true }))
		})

		assert.doesNotMatch(stderrStop, /✔/, 'Stopped transient spinner must not leave checkmark line')
		assert.equal(adapter.activeProgresses.size, 0)

		const stderrClearAll = await captureStderr(true, async () => {
			await dispatcher.progressIntent(progress('Scanning...', 0, { type: 'spinner', clear: true }))
			dispatcher.clearActiveProgress()
		})

		assert.doesNotMatch(stderrClearAll, /✔/, 'clearActiveProgress must not print final line for clear: true')
		assert.equal(adapter.activeProgresses.size, 0)
	})

	it('still prints error line on stop: error even if clear: true was set', async () => {
		const adapter = new CLiInputAdapter()
		const dispatcher = new IntentDispatcher(adapter)

		const stderr = await captureStderr(true, async () => {
			await dispatcher.progressIntent(progress('Saving...', 0, { type: 'spinner', clear: true }))
			await dispatcher.progressIntent(progress('Failed!', 0, { stop: 'error' }))
		})

		assert.match(stderr, /✖ Failed!/, 'Error stop must still report error message')
		assert.equal(adapter.activeProgresses.size, 0)
	})

	it('does not print checkmark in non-TTY when clear: true or transient: true is set', async () => {
		const adapter = new CLiInputAdapter()
		const dispatcher = new IntentDispatcher(adapter)

		const stderr = await captureStderr(false, async () => {
			await dispatcher.progressIntent(progress('Hidden task', 0, { stop: true, clear: true }))
			await dispatcher.progressIntent(progress('Hidden transient', 0, { stop: true, transient: true }))
			await dispatcher.progressIntent(progress('Visible task', 0, { stop: true }))
		})

		assert.doesNotMatch(stderr, /Hidden task/, 'clear: true must suppress non-TTY stop output')
		assert.doesNotMatch(stderr, /Hidden transient/, 'transient: true must suppress non-TTY stop output')
		assert.match(stderr, /✔ Visible task/, 'Normal progress must still log stop output in non-TTY')
	})

	it('renders single-character Braille spinner in indeterminate mode instead of bouncing bar', () => {
		const p = new ProgressBar({ title: 'Loading available models...' })
		const output = p.renderToString()
		assert.match(output, /[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/, 'Indeterminate ProgressBar must render a Braille spinner character')
		assert.doesNotMatch(output, /\[.*<=>.*\]/, 'Indeterminate ProgressBar must not render bouncing [ <=> ] bar')
	})
})
