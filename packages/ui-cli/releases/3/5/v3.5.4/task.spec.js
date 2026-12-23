import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import IntentDispatcher from '../../../../src/ui/core/IntentDispatcher.js'

describe('Release v3.5.4: progress stderr & stop=hide', () => {
	it('does not write hidden stopped progress to console.info in non-TTY mode', async () => {
		const logs = []
		const adapter = {
			t: (k) => k,
			getRemainingAnswers: () => [],
			console: {
				info: (m) => logs.push(m),
				error: (m) => logs.push(m),
			},
		}
		const dispatcher = new IntentDispatcher(/** @type {any} */ (adapter))
		await dispatcher.progressIntent({ message: 'Packing...', options: { stop: 'hide' } })
		assert.deepEqual(logs, [])
	})
})
