import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { CleanBrainCommand } from './CleanBrainCommand.js'

describe('CleanBrainCommand (ModelAsApp)', () => {
	it('defines static schema, alias and UI', () => {
		assert.equal(CleanBrainCommand.alias, 'clean:brain')
		assert.ok(CleanBrainCommand.UI, 'defines static UI dictionary')
		assert.ok(CleanBrainCommand.days, 'defines days parameter')
		assert.ok(CleanBrainCommand.dryRun, 'defines dryRun parameter')
		assert.ok(CleanBrainCommand.targetDir, 'defines targetDir parameter')
	})

	it('scans and reports sessions through In-Memory DB', async () => {
		const now = Date.now()
		const oldTime = new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString()
		const newTime = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString()

		const db = new DB({
			predefined: [
				['.gemini/brain/session-old/log.txt', 'old log content'],
				['.gemini/brain/session-new/log.txt', 'recent log content'],
			],
		})
		await db.connect()

		const cmd = new CleanBrainCommand(
			{
				days: 7,
				dryRun: true,
				targetDir: '.gemini/brain',
			},
			{ db, t: (k, params) => Object.entries(params || {}).reduce((s, [p, v]) => s.replace(`{${p}}`, v), k) }
		)

		const intents = []
		for await (const intent of cmd.run()) {
			intents.push(intent)
		}

		assert.ok(intents.length >= 2, 'Yields progress and results')
	})
})
